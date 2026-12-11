import { createClient } from "npm:@supabase/supabase-js@2";

/**
 * Admin surface for the TradePulse content backend.
 *
 * Why this exists rather than calling `dsites-backend` from the browser:
 *
 * That backend has **no authentication**. `GET /api/bot-ideas` is open, and so
 * are the write routes. It also has `SUPABASE_SERVICE_ROLE_KEY` behind it, which
 * bypasses every RLS policy. Calling it directly from the panel would mean either
 * shipping a shared secret in the browser bundle, or accepting that anyone who
 * finds the URL can delete content.
 *
 * So: the browser authenticates to Supabase as it already does, this function
 * proves the caller is a platform admin, and only then does it reach the backend.
 * The service-role key never leaves the server side.
 *
 * Routes proxied (all on dsites-backend):
 *   GET    /api/bot-ideas              list
 *   GET    /api/bot-ideas/:id/xml      fetch attached XML
 *   POST   /api/bot-ideas/:id/bot-xml  attach XML + set developed_by
 *   DELETE /api/bot-ideas/:id/bot-xml  detach XML
 *   DELETE /api/bot-ideas/:id          delete the idea
 *
 * Deliberately NOT proxied: POST /api/bot-ideas and PUT /api/bot-ideas/:id. Both
 * are scoped to `submitted_by` — they are the *trader's* own-edit routes, and a
 * `submitted_by` that matches nobody silently returns 404. An admin passes no
 * such identity, so those two cannot serve admin edits. Admin edit/delete goes
 * to Supabase directly below, which is the same table the backend writes to.
 */

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (payload: unknown, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

const supabaseAdmin = () => {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("Supabase service configuration is missing");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
};

const backendBase = () => {
  const raw = Deno.env.get("TRADEPULSE_BACKEND_URL")?.trim() || "https://dsites-backend.vercel.app";
  return raw.replace(/\/+$/, "");
};

/** Collapse a backend response into something the panel can show. */
const readBackend = async (response: Response) => {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { error: text.slice(0, 500) };
  }
};

const callBackend = async (path: string, init: RequestInit = {}) => {
  const secret = Deno.env.get("PLATFORM_ADMIN_SECRET")?.trim();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string> | undefined),
  };
  // Only sent when configured. The backend currently ignores this header; it is
  // here so that adding `requireAdmin` there is a one-line change and not a
  // coordinated redeploy of two systems.
  if (secret) headers["x-platform-admin-secret"] = secret;

  const response = await fetch(`${backendBase()}${path}`, { ...init, headers });
  const body = await readBackend(response);
  return { response, body };
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("authorization") || "";
    if (!authHeader.toLowerCase().startsWith("bearer ")) {
      return json({ error: "Authentication required" }, 401);
    }

    const admin = supabaseAdmin();
    const { data: authData, error: authError } = await admin.auth.getUser(
      authHeader.replace(/^Bearer\s+/i, ""),
    );
    if (authError || !authData.user) return json({ error: "Invalid or expired session" }, 401);

    const { data: isAdmin } = await admin.rpc("is_platform_admin", { _user_id: authData.user.id });
    if (!isAdmin) return json({ error: "Platform admin permission is required" }, 403);

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = String(body.action || "");

    // ---------------------------------------------------------------------
    // list — read straight from Supabase.
    //
    // Equivalent to GET /api/bot-ideas today, but one round trip instead of
    // two, and it does not depend on the backend being awake. The XML body is
    // excluded: it is the largest column by far and the list does not show it.
    // ---------------------------------------------------------------------
    if (action === "list") {
      const { data, error } = await admin
        .from("bot_ideas")
        .select(
          "id, bot_name, strategy_description, submitted_by, submitted_at, total_runs, profits, losses, profit_amount, loss_amount, bot_xml_filename, developed_by, updated_at",
        )
        .order("submitted_at", { ascending: false });
      if (error) return json({ error: error.message }, 400);
      return json({ ideas: data || [] });
    }

    if (action === "get_xml") {
      const id = Number(body.id);
      if (!Number.isFinite(id)) return json({ error: "A numeric idea id is required" }, 400);

      // Backend first: it is the owner of this table and the place the trader
      // app reads from, so its answer is the one that matters.
      const { response, body: payload } = await callBackend(`/api/bot-ideas/${id}/xml`);
      if (response.ok) return json(payload);
      if (response.status !== 404) {
        return json({ error: (payload as { error?: string })?.error || "Could not read the XML" }, 502);
      }

      const { data, error } = await admin.from("bot_ideas").select("bot_xml").eq("id", id).maybeSingle();
      if (error) return json({ error: error.message }, 400);
      if (!data?.bot_xml) return json({ error: "No XML attached to this idea" }, 404);
      return json({ bot_xml: data.bot_xml });
    }

    // ---------------------------------------------------------------------
    // attach_xml — POST /api/bot-ideas/:id/bot-xml
    //
    // This is the one route that turns an idea into something a trader can run,
    // and it is not submitted_by-scoped, so it works for an admin as-is.
    // ---------------------------------------------------------------------
    if (action === "attach_xml") {
      const id = Number(body.id);
      const botXml = typeof body.bot_xml === "string" ? body.bot_xml : "";
      if (!Number.isFinite(id)) return json({ error: "A numeric idea id is required" }, 400);
      if (!botXml.trim()) return json({ error: "The XML file is empty" }, 400);

      const { data: idea, error: ideaError } = await admin
        .from("bot_ideas")
        .select("submitted_by")
        .eq("id", id)
        .maybeSingle();
      if (ideaError) return json({ error: ideaError.message }, 400);
      if (!idea) return json({ error: "Bot idea not found" }, 404);

      const { response, body: payload } = await callBackend(`/api/bot-ideas/${id}/bot-xml`, {
        method: "POST",
        // `submitted_by` here is not an identity check on this route; the backend
        // stores it as `developed_by`, the operator who attached the XML. The
        // admin's own email is the honest value for that column.
        body: JSON.stringify({
          submitted_by: authData.user.email || authData.user.id,
          bot_xml: botXml,
          bot_xml_filename: typeof body.bot_xml_filename === "string" ? body.bot_xml_filename : "bot.xml",
        }),
      });
      if (!response.ok) {
        return json({ error: (payload as { error?: string })?.error || "Could not attach the XML" }, 502);
      }
      return json({ idea: payload });
    }

    if (action === "detach_xml") {
      const id = Number(body.id);
      if (!Number.isFinite(id)) return json({ error: "A numeric idea id is required" }, 400);

      const { response, body: payload } = await callBackend(`/api/bot-ideas/${id}/bot-xml`, {
        method: "DELETE",
      });
      if (!response.ok) {
        return json({ error: (payload as { error?: string })?.error || "Could not detach the XML" }, 502);
      }
      return json({ idea: payload });
    }

    // ---------------------------------------------------------------------
    // edit / delete — Supabase directly.
    //
    // PUT and DELETE on the backend both filter on `submitted_by`, which an admin
    // does not satisfy, so they would answer 404 for every row. Writing the same
    // table here achieves what the panel needs without inventing a second
    // identity to impersonate.
    // ---------------------------------------------------------------------
    if (action === "edit") {
      const id = Number(body.id);
      const botName = typeof body.bot_name === "string" ? body.bot_name.trim() : "";
      const description = typeof body.strategy_description === "string" ? body.strategy_description.trim() : "";
      if (!Number.isFinite(id)) return json({ error: "A numeric idea id is required" }, 400);
      if (!botName) return json({ error: "A bot name is required" }, 400);
      // Mirrors the backend's POST validation so an admin cannot save something a
      // trader could not have submitted.
      if (description.length < 120) {
        return json({ error: "The strategy description must be at least 120 characters" }, 400);
      }

      const { data, error } = await admin
        .from("bot_ideas")
        .update({ bot_name: botName, strategy_description: description, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select("id, bot_name, strategy_description, updated_at")
        .maybeSingle();
      if (error) return json({ error: error.message }, 400);
      if (!data) return json({ error: "Bot idea not found" }, 404);
      return json({ idea: data });
    }

    if (action === "delete") {
      const id = Number(body.id);
      if (!Number.isFinite(id)) return json({ error: "A numeric idea id is required" }, 400);

      const { error } = await admin.from("bot_ideas").delete().eq("id", id);
      if (error) return json({ error: error.message }, 400);
      return json({ deleted: id });
    }

    return json({ error: `Unknown action: ${action || "(none)"}` }, 400);
  } catch (error) {
    console.error("[manage-tradepulse-content]", error);
    return json({ error: error instanceof Error ? error.message : "Unexpected error" }, 500);
  }
});
