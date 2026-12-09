import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

/**
 * The site this panel administers.
 *
 * This build is the admin panel for one product -- TradersPulse -- so almost
 * every screen wants the same single site and nobody should have to pick it from
 * a list first. Screens call usePrimarySite() and get an id, or an honest reason
 * why there isn't one.
 *
 * Resolution order, most explicit first:
 *
 *   1. VITE_PRIMARY_SITE_ID, if set. A deployment can pin the site outright, which
 *      is how a second TradersPulse site would be pointed at its own admin later
 *      without a code change.
 *   2. The site whose internal_name matches VITE_PRIMARY_SITE_SLUG, so an
 *      environment can name the site without knowing its uuid.
 *   3. The caller's most recently created site that is not deleted -- the old
 *      behaviour, kept as the fallback so this works before either env var is set.
 *
 * Deliberately NOT "the newest TradersPulse site": template identity lives on
 * sites.active_template_id, which is nullable and reads as deriv-bot for older
 * rows, so filtering on it would silently find nothing on a site created before
 * that column existed.
 */

export type PrimarySite = {
  id: string;
  name: string;
  status: string;
  configuration_status: string;
  active_template_id: string | null;
  active_template_version: string | null;
  deriv_mode: string;
  requested_markup_rate: number;
};

const PRIMARY_SITE_COLUMNS =
  "id, name, status, configuration_status, active_template_id, active_template_version, deriv_mode, requested_markup_rate";

const env = (name: string): string | undefined => {
  const value = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.[name];
  return value && value.trim() ? value.trim() : undefined;
};

async function resolvePrimarySite(hasUser: boolean): Promise<PrimarySite | null> {
  if (!hasUser) return null;

  const pinnedId = env("VITE_PRIMARY_SITE_ID");
  if (pinnedId) {
    const { data, error } = await supabase
      .from("sites")
      .select(PRIMARY_SITE_COLUMNS)
      .eq("id", pinnedId)
      .maybeSingle();
    if (error) throw error;
    return (data as PrimarySite | null) ?? null;
  }

  const slug = env("VITE_PRIMARY_SITE_SLUG");
  if (slug) {
    const { data, error } = await supabase
      .from("sites")
      .select(PRIMARY_SITE_COLUMNS)
      .eq("internal_name", slug)
      .neq("status", "deleted")
      .maybeSingle();
    if (error) throw error;
    return (data as PrimarySite | null) ?? null;
  }

  const { data, error } = await supabase
    .from("sites")
    .select(PRIMARY_SITE_COLUMNS)
    .neq("status", "deleted")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data as PrimarySite | null) ?? null;
}

/**
 * The primary site, plus the three states a caller has to handle: still loading,
 * failed, and genuinely absent. An empty panel is a much worse outcome than an
 * empty-state message, so the distinction is part of the contract.
 */
export function usePrimarySite() {
  const { user } = useAuth();

  const query = useQuery({
    queryKey: ["primary-site", user?.id],
    queryFn: () => resolvePrimarySite(!!user),
    enabled: !!user,
    // A site is created once and then edited; it does not need refetching on
    // every focus the way a ledger does.
    staleTime: 60_000,
  });

  return {
    site: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error as Error | null,
    refetch: query.refetch,
  };
}
