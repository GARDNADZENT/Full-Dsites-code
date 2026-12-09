import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Counts for the one site's overview.
 *
 * Deliberately narrow: this screen answers "what is this site, and what does it
 * look like on a trader's screen" rather than repeating the finance pages. The
 * money numbers come from the ledger, which has its own page, and only as a
 * single total here.
 */

export type SiteSnapshot = {
  hostnames: string[];
  enabledPages: number;
  totalPages: number;
  enabledTabs: number;
  enabledBots: number;
  brandName: string | null;
  primaryColor: string | null;
  logoUrl: string | null;
  hasDerivApp: boolean;
  grossMarkup: number;
  unpaidOwner: number;
  lastDeployment: { state: string; url: string | null; createdAt: string } | null;
};

const toNumber = (value: unknown): number => {
  const n = typeof value === "string" ? Number(value) : (value as number);
  return Number.isFinite(n) ? n : 0;
};

export function useSiteSnapshot(siteId: string | null) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["site-snapshot", siteId],
    enabled: !!user && !!siteId,
    queryFn: async (): Promise<SiteSnapshot> => {
      const id = siteId as string;

      const [domains, pages, features, settings, derivApp, manifest, ledger, deployments] =
        await Promise.all([
          supabase.from("site_domains").select("hostname, is_primary").eq("site_id", id),
          supabase.from("site_pages").select("page_key, enabled, sort_order").eq("site_id", id).order("sort_order"),
          supabase.from("site_features").select("*").eq("site_id", id).maybeSingle(),
          supabase.from("site_settings").select("brand_name, primary_color, logo_url").eq("site_id", id).maybeSingle(),
          supabase.from("site_deriv_apps").select("id").eq("site_id", id).maybeSingle(),
          supabase.from("site_bots_manifest").select("id").eq("site_id", id),
          // Totals only. The ledger SELECT is narrowed by RLS to org members, and
          // this screen must not be a second, weaker finance view.
          supabase
            .from("site_commission_ledger")
            .select("gross_markup_amount, owner_net_amount, payout_status, is_simulated")
            .eq("site_id", id),
          supabase
            .from("site_deployments")
            .select("status, netlify_deploy_url, created_at")
            .eq("site_id", id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
        ]);

      const firstError =
        domains.error || pages.error || features.error || settings.error ||
        derivApp.error || manifest.error || ledger.error || deployments.error;
      if (firstError) throw firstError;

      // The tab registry has 20 slots; "enabled tabs" means the ones this site
      // actually switched on, which is what a trader would count.
      const pageRows = pages.data ?? [];
      const ledgerRows = (ledger.data ?? []).filter(row => !row.is_simulated);

      return {
        hostnames: (domains.data ?? [])
          .sort((a, b) => Number(b.is_primary) - Number(a.is_primary))
          .map(row => row.hostname),
        enabledPages: pageRows.filter(row => row.enabled).length,
        totalPages: pageRows.length,
        enabledTabs: pageRows.filter(row => row.enabled && row.sort_order > 10).length,
        enabledBots: manifest.data?.length ?? 0,
        brandName: settings.data?.brand_name ?? null,
        primaryColor: settings.data?.primary_color ?? null,
        logoUrl: settings.data?.logo_url ?? null,
        hasDerivApp: !!derivApp.data,
        grossMarkup: ledgerRows.reduce((sum, row) => sum + toNumber(row.gross_markup_amount), 0),
        unpaidOwner: ledgerRows
          .filter(row => row.payout_status !== "paid")
          .reduce((sum, row) => sum + toNumber(row.owner_net_amount), 0),
        lastDeployment: deployments.data
          ? {
              state: deployments.data.status,
              url: deployments.data.netlify_deploy_url,
              createdAt: deployments.data.created_at,
            }
          : null,
      };
    },
  });
}
