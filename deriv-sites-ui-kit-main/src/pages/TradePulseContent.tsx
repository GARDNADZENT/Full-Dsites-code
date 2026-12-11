import { Sparkles } from "lucide-react";
import { BotIdeasPanel } from "@/components/tradepulse/BotIdeasPanel";

/**
 * Bot ideas, as a top-level page.
 *
 * Kept out of the site config tabs on purpose: ideas are platform content, not
 * per-site configuration. `bot_ideas` has no `site_id` column, so a row is not
 * owned by a site and putting this behind a site would imply otherwise.
 */
const TradePulseContent = () => (
  <div className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6">
    <div>
      <div className="flex items-center gap-2">
        <Sparkles className="w-5 h-5 text-primary" />
        <h1 className="text-2xl font-semibold text-foreground">TradePulse content</h1>
      </div>
      <p className="text-sm text-muted-foreground mt-1">
        What traders submit, and what you approve. Attach an XML file to make an idea runnable.
      </p>
    </div>

    <BotIdeasPanel />
  </div>
);

export default TradePulseContent;
