import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Bot, Palette, Save, Sparkles } from "lucide-react";
import { ImageUploadButton } from "./ImageUpload";

/**
 * The "looks" editor.
 *
 * Same fields and the same save path as before -- nothing about what persists
 * changed. What changed is that you can now pick a colour instead of typing a hex
 * code you had to know, upload a logo instead of hosting it elsewhere first, and
 * see the result before you save it.
 *
 * The preview is a deliberate approximation of the trader runtime's header and
 * tab bar, using the same variables the runtime applies. It is here to answer
 * "did I paste the right hex" quickly, not to be pixel-accurate.
 */

export type BrandingForm = {
  site_name?: string | null;
  logo_url?: string | null;
  favicon_url?: string | null;
  primary_color?: string | null;
  secondary_color?: string | null;
  accent_color?: string | null;
  header_bg_color?: string | null;
  header_text_color?: string | null;
  dark_mode_default?: boolean | null;
};

const DEFAULTS = {
  primaryColor: "#00c2ff",
  secondaryColor: "#7c3aed",
  accentColor: "#f97316",
  headerBg: "#0b1220",
  headerText: "#ffffff",
};

/** A hex input paired with the browser's colour picker, kept in sync. */
const ColorField = ({
  label,
  value,
  fallback,
  onChange,
}: {
  label: string;
  value: string;
  fallback: string;
  onChange: (value: string) => void;
}) => {
  // <input type="color"> only accepts #rrggbb, so anything else (empty, a named
  // colour, an alpha hex) shows the fallback in the swatch while the text input
  // keeps the operator's actual value.
  const pickable = /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} picker`}
          value={pickable}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-10 shrink-0 cursor-pointer rounded-md border border-white/15 bg-transparent p-0.5"
        />
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={fallback}
          className="font-mono text-xs"
        />
      </div>
    </div>
  );
};

export const BrandingEditor = ({
  siteId,
  form,
  onChange,
  customCssVarsText,
  onCustomCssVarsChange,
  onSave,
  isSaving,
}: {
  siteId: string;
  form: BrandingForm;
  onChange: (patch: Partial<BrandingForm>) => void;
  customCssVarsText: string;
  onCustomCssVarsChange: (value: string) => void;
  onSave: () => void;
  isSaving?: boolean;
}) => {
  const primary = form.primary_color || DEFAULTS.primaryColor;
  const secondary = form.secondary_color || DEFAULTS.secondaryColor;
  const accent = form.accent_color || DEFAULTS.accentColor;
  const headerBg = form.header_bg_color || DEFAULTS.headerBg;
  const headerText = form.header_text_color || DEFAULTS.headerText;
  const brand = form.site_name || "Your site";
  const darkModeDefault = form.dark_mode_default ?? true;

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <Card className="bg-panel-bg border-white/10">
        <CardHeader>
          <CardTitle className="text-foreground text-lg flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            Branding &amp; theme
          </CardTitle>
          <CardDescription>
            These values feed the public runtime branding payload the trader app loads at boot.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Site name</label>
              <Input value={form.site_name ?? ""} onChange={(e) => onChange({ site_name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Favicon</label>
              <div className="flex gap-2">
                <Input
                  value={form.favicon_url ?? ""}
                  onChange={(e) => onChange({ favicon_url: e.target.value })}
                  placeholder="https://…"
                  className="text-xs"
                />
                <ImageUploadButton
                  siteId={siteId}
                  label="Upload"
                  onUploaded={(url) => onChange({ favicon_url: url })}
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Logo</label>
            <div className="flex gap-2">
              <Input
                value={form.logo_url ?? ""}
                onChange={(e) => onChange({ logo_url: e.target.value })}
                placeholder="https://… or upload"
                className="text-xs"
              />
              <ImageUploadButton siteId={siteId} label="Upload" onUploaded={(url) => onChange({ logo_url: url })} />
            </div>
          </div>

          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground mb-3">Colours</p>
            <div className="grid gap-4 md:grid-cols-2">
              <ColorField
                label="Primary"
                value={form.primary_color}
                fallback={DEFAULTS.primaryColor}
                onChange={(v) => onChange({ primary_color: v })}
              />
              <ColorField
                label="Secondary"
                value={form.secondary_color}
                fallback={DEFAULTS.secondaryColor}
                onChange={(v) => onChange({ secondary_color: v })}
              />
              <ColorField
                label="Accent"
                value={form.accent_color}
                fallback={DEFAULTS.accentColor}
                onChange={(v) => onChange({ accent_color: v })}
              />
              <ColorField
                label="Header background"
                value={form.header_bg_color}
                fallback={DEFAULTS.headerBg}
                onChange={(v) => onChange({ header_bg_color: v })}
              />
              <ColorField
                label="Header text"
                value={form.header_text_color}
                fallback={DEFAULTS.headerText}
                onChange={(v) => onChange({ header_text_color: v })}
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 p-4">
            <div>
              <p className="text-sm font-medium text-foreground">Dark mode default</p>
              <p className="text-xs text-muted-foreground">The appearance a first-time visitor gets.</p>
            </div>
            <Switch
              checked={darkModeDefault}
              onCheckedChange={(checked) => onChange({ dark_mode_default: checked })}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono text-muted-foreground">Custom CSS vars (JSON)</label>
            <textarea
              value={customCssVarsText}
              onChange={(e) => onCustomCssVarsChange(e.target.value)}
              className="min-h-[120px] w-full rounded-md border border-white/15 bg-white/5 p-3 font-mono text-xs text-foreground"
              spellCheck={false}
            />
            <p className="text-xs text-muted-foreground">
              Escape hatch for anything the fields above do not cover. Must be a JSON object.
            </p>
          </div>

          <div className="flex justify-end">
            <Button onClick={onSave} disabled={isSaving}>
              <Save className="w-4 h-4 mr-2" />
              {isSaving ? "Saving..." : "Save branding"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Preview */}
      <div className="space-y-2">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Preview</p>
        <div className="overflow-hidden rounded-xl border border-white/10">
          <div className="flex items-center gap-2 px-3 py-2.5" style={{ background: headerBg, color: headerText }}>
            {form.logo_url ? (
              <img src={form.logo_url} alt="" className="h-6 w-6 rounded object-contain" />
            ) : (
              <div className="h-6 w-6 rounded" style={{ background: primary }} />
            )}
            <span className="text-sm font-semibold truncate">{brand}</span>
            <span
              className="ml-auto rounded px-2 py-0.5 text-[10px] font-medium"
              style={{ background: primary, color: headerBg }}
            >
              Sign up
            </span>
          </div>
          <div className="flex gap-1 overflow-hidden border-b border-white/10 bg-black/30 px-2 py-1.5">
            {["Bot Builder", "Auto Trades", "Charts", "AI Bots"].map((tab, index) => (
              <span
                key={tab}
                className="whitespace-nowrap rounded px-2 py-1 text-[10px]"
                style={
                  index === 1
                    ? { background: `${primary}22`, color: primary, borderBottom: `2px solid ${primary}` }
                    : { color: headerText, opacity: 0.65 }
                }
              >
                {tab}
              </span>
            ))}
          </div>
          <div className="space-y-2 bg-black/40 p-3">
            <div className="flex gap-2">
              <span className="rounded px-2 py-1 text-[10px] font-medium" style={{ background: primary, color: headerBg }}>
                Buy
              </span>
              <span
                className="rounded border px-2 py-1 text-[10px]"
                style={{ borderColor: accent, color: accent }}
              >
                Sell
              </span>
              <span className="rounded px-2 py-1 text-[10px] font-medium" style={{ background: secondary, color: "#fff" }}>
                Run bot
              </span>
            </div>
            <div className="flex items-center gap-2 rounded bg-white/5 px-2 py-1.5">
              <Bot className="w-3.5 h-3.5" style={{ color: primary }} />
              <span className="text-[10px]" style={{ color: headerText, opacity: 0.75 }}>
                Digit differs · stake $1.00
              </span>
            </div>
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground flex items-start gap-1.5">
          <Palette className="w-3 h-3 mt-0.5 shrink-0" />
          Approximate. It uses the same variables the trader runtime applies, so it answers "is this the
          right colour" rather than showing the real layout.
        </p>
      </div>
    </div>
  );
};
