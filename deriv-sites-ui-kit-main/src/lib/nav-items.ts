import {
  Bot,
  Code,
  DollarSign,
  Globe,
  Headphones,
  LayoutGrid,
  Lightbulb,
  Link2,
  Palette,
  Rocket,
  Settings,
  Sparkles,
  Wallet,
} from "lucide-react";

/**
 * The one navigation list.
 *
 * Sidebar and MobileNav previously each declared their own copy of this, which
 * is how the two drifted before, and neither listed the per-site editors at all --
 * so Branding and Bots were only reachable by going Sites -> a site -> a tab.
 * Rendering both from this file removes the chance of them disagreeing again.
 */

export interface NavItem {
  icon: React.ElementType;
  label: string;
  /** Absolute route. Site editors carry a tab, appended as ?tab= by the caller. */
  path: string;
  /** Which runtime-config tab this route opens, if any. */
  configTab?: string;
  /** Shown only in the expanded desktop sidebar. */
  primary?: boolean;
}

/**
 * The panel is for one site, so the site's own editors lead, and the platform
 * surfaces that only make sense with several sites (Domains, API Platforms) drop
 * below a divider. They are not removed: a second site still needs them.
 */
export const NAV_ITEMS: NavItem[] = [
  { icon: LayoutGrid, label: "Overview", path: "/", primary: true },
  { icon: Palette, label: "Branding", path: "/branding", configTab: "branding", primary: true },
  { icon: Bot, label: "Bots", path: "/bots", configTab: "bots", primary: true },
  { icon: Sparkles, label: "Tabs & Pages", path: "/tabs", configTab: "features", primary: true },
  { icon: Rocket, label: "Deploy", path: "/deployments", primary: true },
  { icon: Lightbulb, label: "Bot ideas", path: "/tradepulse-content", primary: true },
  { icon: DollarSign, label: "Commissions", path: "/commissions", primary: true },
  { icon: Wallet, label: "Payouts", path: "/payouts", primary: true },
  { icon: Settings, label: "Settings", path: "/settings", primary: true },

  // Everything below needs more than one site to be worth visiting daily.
  { icon: Globe, label: "Sites", path: "/sites" },
  { icon: Link2, label: "Domains", path: "/domains" },
  { icon: Code, label: "API Platforms", path: "/api-platforms" },
  { icon: Headphones, label: "Support", path: "/support" },
];

/** Route builder for a per-site editor, e.g. siteConfigPath(siteId, "branding"). */
export const siteConfigPath = (siteId: string, tab?: string): string =>
  `/sites/${siteId}/config${tab ? `?tab=${tab}` : ""}`;

/** Where a nav item points once the primary site is known. */
export const resolveNavPath = (item: NavItem, siteId: string | null): string => {
  if (!item.configTab) return item.path;
  // With no site resolved yet, fall back to the site list rather than a route
  // that would 404 or render an empty editor.
  return siteId ? siteConfigPath(siteId, item.configTab) : "/sites";
};
