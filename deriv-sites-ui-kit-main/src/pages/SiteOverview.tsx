import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bot,
  DollarSign,
  ExternalLink,
  Globe,
  LayoutGrid,
  Palette,
  Rocket,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { usePrimarySite } from "@/hooks/usePrimarySite";
import { useSiteSnapshot } from "@/hooks/useSiteSnapshot";
import { siteConfigPath } from "@/lib/nav-items";

/**
 * The landing screen for the one site this panel administers.
 *
 * Replaces the site list as `/`. A list whose only row is "TradersPulse" tells
 * an operator nothing; this says what the site is, whether it is reachable, and
 * what a trader would see -- then links straight into the editors for it.
 */

const money = (value: number) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(value);

const SiteOverview = () => {
  const { site, isLoading: siteLoading, error: siteError } = usePrimarySite();
  const { data: snapshot, isLoading: snapshotLoading } = useSiteSnapshot(site?.id ?? null);

  if (siteLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (siteError) {
    return (
      <Card className="border-destructive/30">
        <CardHeader>
          <CardTitle className="text-lg">Could not load the site</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">{siteError.message}</p>
        </CardContent>
      </Card>
    );
  }

  // An empty panel is worse than a clear message: say what is missing rather
  // than rendering zeros that look like a real, configured, empty site.
  if (!site) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">No site yet</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            This panel administers one site and none exists for your account yet. Create it once, then
            every screen here edits that site.
          </p>
          <Button asChild>
            <Link to="/sites">Go to Sites</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const hostname = snapshot?.hostnames?.[0];
  const isLive = site.status === "active" && !!hostname;

  return (
    <div className="space-y-6">
      {/* Identity */}
      <Card className="overflow-hidden">
        <CardContent className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="flex items-center gap-4">
              {snapshot?.logoUrl ? (
                <img
                  src={snapshot.logoUrl}
                  alt=""
                  className="w-14 h-14 rounded-xl object-contain bg-white/5 p-1.5"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl gradient-purple flex items-center justify-center">
                  <LayoutGrid className="w-6 h-6 text-foreground" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-semibold">{snapshot?.brandName || site.name}</h1>
                  <Badge variant={isLive ? "default" : "secondary"}>{site.status}</Badge>
                </div>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {site.active_template_id || "deriv-bot"} · v{site.active_template_version || "1.0.0"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {hostname ? (
                <Button variant="outline" asChild>
                  <a href={`https://${hostname}`} target="_blank" rel="noreferrer">
                    Visit site <ExternalLink className="w-4 h-4 ml-1.5" />
                  </a>
                </Button>
              ) : (
                <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5" /> No domain connected
                </span>
              )}
            </div>
          </div>

          {!isLive && (
            <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              {site.status !== "active"
                ? "This site is not active, so the public config endpoint will not serve it yet."
                : "This site is active but has no connected domain, so nobody can reach it."}
            </div>
          )}
        </CardContent>
      </Card>

      {/* What a trader sees */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          icon={LayoutGrid}
          label="Tabs on"
          value={snapshotLoading ? "—" : `${snapshot?.enabledPages ?? 0}`}
          hint={snapshot ? `of ${snapshot.totalPages} registered` : undefined}
        />
        <Stat
          icon={Sparkles}
          label="TradersPulse tabs on"
          value={snapshotLoading ? "—" : `${snapshot?.enabledTabs ?? 0}`}
          hint="of the 9 preset tabs"
        />
        <Stat
          icon={Bot}
          label="Bots published"
          value={snapshotLoading ? "—" : `${snapshot?.enabledBots ?? 0}`}
          hint="in the site manifest"
        />
        <Stat
          icon={DollarSign}
          label="Unpaid to owner"
          value={snapshotLoading ? "—" : money(snapshot?.unpaidOwner ?? 0)}
          hint={snapshot ? `${money(snapshot.grossMarkup)} gross markup` : undefined}
        />
      </div>

      {/* The editors */}
      <div className="grid gap-4 md:grid-cols-3">
        <ActionCard
          icon={Palette}
          title="Looks"
          description="Name, logo, favicon and colours. What a trader sees before they trade."
          to={siteConfigPath(site.id, "branding")}
        />
        <ActionCard
          icon={Bot}
          title="Bots"
          description="Which bots appear, and which of the nine preset tabs are switched on."
          to={siteConfigPath(site.id, "bots")}
        />
        <ActionCard
          icon={Rocket}
          title="Deploy"
          description={
            snapshot?.lastDeployment
              ? `Last deploy: ${snapshot.lastDeployment.state}`
              : "Nothing deployed from this panel yet."
          }
          to="/deployments"
        />
      </div>
    </div>
  );
};

const Stat = ({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  hint?: string;
}) => (
  <Card>
    <CardContent className="p-4">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="w-4 h-4" />
        <span className="text-xs uppercase tracking-wide">{label}</span>
      </div>
      <p className="text-2xl font-semibold mt-2">{value}</p>
      {hint && <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>}
    </CardContent>
  </Card>
);

const ActionCard = ({
  icon: Icon,
  title,
  description,
  to,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  to: string;
}) => (
  <Card className="group hover:border-primary/40 transition-colors">
    <Link to={to} className="block">
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div className="w-9 h-9 rounded-lg gradient-purple flex items-center justify-center">
            <Icon className="w-4 h-4 text-foreground" />
          </div>
          <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
        </div>
        <h3 className="font-medium mt-3">{title}</h3>
        <p className="text-sm text-muted-foreground mt-1">{description}</p>
      </CardContent>
    </Link>
  </Card>
);

export default SiteOverview;
