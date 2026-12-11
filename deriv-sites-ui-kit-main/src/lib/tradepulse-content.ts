import { supabase } from "@/integrations/supabase/client";

/**
 * TradePulse content, via the admin edge function.
 *
 * The panel never talks to `dsites-backend` directly: that service has no
 * authentication and a service-role database behind it. `manage-tradepulse-content`
 * checks the caller is a platform admin and does the talking. See that function's
 * header for why the write routes are split between the backend and Supabase.
 */

export type BotIdea = {
  id: number;
  bot_name: string;
  strategy_description: string;
  submitted_by: string | null;
  submitted_at: string | null;
  total_runs: number | null;
  profits: number | null;
  losses: number | null;
  profit_amount: number | string | null;
  loss_amount: number | string | null;
  bot_xml_filename: string | null;
  developed_by: string | null;
  updated_at: string | null;
};

const invoke = async <T>(body: Record<string, unknown>): Promise<T> => {
  const { data, error } = await supabase.functions.invoke("manage-tradepulse-content", { body });

  if (error) {
    let message = error.message || "Request failed";
    const ctx = "context" in error ? (error as { context?: unknown }).context : null;
    if (ctx instanceof Response) {
      const parsed = await ctx.json().catch(() => null);
      if (typeof parsed?.error === "string") message = parsed.error;
      else if (parsed?.error?.message) message = parsed.error.message;
    }
    throw new Error(message);
  }

  if (data?.error) {
    throw new Error(typeof data.error === "string" ? data.error : "Request failed");
  }

  return data as T;
};

export const listBotIdeas = async (): Promise<BotIdea[]> => {
  const data = await invoke<{ ideas: BotIdea[] }>({ action: "list" });
  return data.ideas || [];
};

export const getBotIdeaXml = async (id: number): Promise<string> => {
  const data = await invoke<{ bot_xml: string }>({ action: "get_xml", id });
  return data.bot_xml;
};

export const attachBotIdeaXml = async (
  id: number,
  botXml: string,
  filename: string,
): Promise<void> => {
  await invoke({ action: "attach_xml", id, bot_xml: botXml, bot_xml_filename: filename });
};

export const detachBotIdeaXml = async (id: number): Promise<void> => {
  await invoke({ action: "detach_xml", id });
};

export const editBotIdea = async (
  id: number,
  botName: string,
  description: string,
): Promise<void> => {
  await invoke({ action: "edit", id, bot_name: botName, strategy_description: description });
};

export const deleteBotIdea = async (id: number): Promise<void> => {
  await invoke({ action: "delete", id });
};

/** Same star rule the trader app shows, so the panel and the site agree. */
export const botIdeaStars = (profits: number | null, losses: number | null): number => {
  const total = (profits || 0) + (losses || 0);
  if (total < 3) return 0;
  const rate = (profits || 0) / total;
  if (rate >= 0.8) return 5;
  if (rate >= 0.6) return 4;
  if (rate >= 0.4) return 3;
  if (rate >= 0.2) return 2;
  return 1;
};
