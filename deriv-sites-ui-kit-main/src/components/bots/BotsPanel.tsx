import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bot, Eye, EyeOff, Loader2, RefreshCw, Save, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  deleteSiteXmlBot,
  syncSiteBotsManifestFromXmlBots,
  uploadSiteXmlBot,
  upsertSiteBotsManifest,
  type SiteBotsManifestInput,
  type SiteRuntimeConfigAdmin,
} from "@/lib/site-runtime-config";

/**
 * The Bots screen.
 *
 * There used to be three separate ideas of "which bots does this site have":
 * the `xml_bots` uploads, the `site_bots_manifest` rows the runtime reads, and a
 * handful of feature flags that showed or hid whole tabs. The operator had to
 * know which one was authoritative.
 *
 * Here they are one list. Each row is a bot the trader can see; the switch is
 * whether it reaches them, the name is what they read, and the order is where it
 * sits. Saving writes the manifest -- the only thing the runtime actually reads.
 * Uploading a file appends to both the library and the manifest in one step, and
 * deleting removes the row from both.
 */

type ManifestDraft = SiteBotsManifestInput;

const fromConfig = (config: SiteRuntimeConfigAdmin): ManifestDraft =>
  config.botsManifest.map(bot => ({
    id: bot.id,
    bot_id: bot.bot_id || "",
    display_name: bot.display_name,
    description: bot.description || "",
    file_path: bot.file_path || "",
    thumbnail_url: bot.thumbnail_url || "",
    category: bot.category || "",
    display_order: bot.display_order,
    is_active: bot.is_active,
  }));

export const BotsPanel = ({
  siteId,
  config,
  onChanged,
}: {
  siteId: string;
  config: SiteRuntimeConfigAdmin;
  /** Refresh the config query so the counts on the page follow along. */
  onChanged: () => Promise<unknown> | void;
}) => {
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const [rows, setRows] = useState<ManifestDraft>(() => fromConfig(config));
  const [editing, setEditing] = useState(false);

  /**
   * Re-seed the draft when the saved manifest changes underneath us.
   *
   * Without this the list keeps rendering its first snapshot: upload a bot or
   * delete one, the refetch lands, and the row you just removed is still on
   * screen. Comparing content rather than array identity means a refetch that
   * returns the same data does not throw away in-progress edits.
   */
  const configSignature = useMemo(
    () =>
      config.botsManifest
        .map(
          bot =>
            `${bot.id}:${bot.is_active}:${bot.display_name}:${bot.display_order}:${bot.category ?? ""}:${bot.file_path ?? ""}`,
        )
        .join("|"),
    [config.botsManifest],
  );
  const seededFrom = useRef(configSignature);

  useEffect(() => {
    if (editing) return;
    if (seededFrom.current === configSignature) return;
    seededFrom.current = configSignature;
    setRows(fromConfig(config));
  }, [configSignature, editing, config]);

  const dirtyCount = useMemo(
    () => rows.filter(row => !row.is_active).length,
    [rows],
  );

  const patch = (index: number, next: Partial<ManifestDraft[number]>) => {
    setRows(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], ...next };
      return copy;
    });
    setEditing(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => upsertSiteBotsManifest(siteId, rows),
    onSuccess: async () => {
      setEditing(false);
      toast.success("Bots saved. Publish to send them live.");
      await onChanged();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not save bots"),
  });

  const syncMutation = useMutation({
    mutationFn: () => syncSiteBotsManifestFromXmlBots(siteId),
    onSuccess: async () => {
      setEditing(false);
      toast.success("List rebuilt from the uploaded bots.");
      await onChanged();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not rebuild the list"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (index: number) => {
      const row = rows[index];
      const bot = config.xmlBots.find(b => b.file_path === row.file_path);
      if (bot) {
        await deleteSiteXmlBot(siteId, bot);
      } else {
        // A manifest row with no matching upload -- remove it from the manifest
        // alone rather than refusing to delete it.
        await upsertSiteBotsManifest(
          siteId,
          rows.filter((_, i) => i !== index),
        );
      }
      return index;
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not delete that bot"),
    onSuccess: async () => {
      toast.success("Bot deleted.");
      await onChanged();
      queryClient.invalidateQueries({ queryKey: ["site-runtime-config-admin", siteId] });
    },
  });

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        await uploadSiteXmlBot(siteId, file);
      }
      await syncMutation.mutateAsync();
      toast.success(files.length === 1 ? "Bot uploaded." : `${files.length} bots uploaded.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const hasBots = rows.length > 0;

  return (
    <Card className="bg-panel-bg border-white/10">
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-foreground text-lg flex items-center gap-2">
              <Bot className="w-5 h-5 text-primary" />
              Bots on this site
            </CardTitle>
            <CardDescription>
              {hasBots
                ? `${rows.length - dirtyCount} of ${rows.length} shown to traders.`
                : "No bots yet. Upload an XML file to add the first one."}
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInput}
              type="file"
              accept=".xml,text/xml,application/xml"
              multiple
              className="hidden"
              onChange={(event) => handleFiles(event.target.files)}
            />
            <Button variant="outline" onClick={() => fileInput.current?.click()} disabled={uploading}>
              {uploading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
              {uploading ? "Uploading…" : "Upload XML"}
            </Button>
            <Button
              variant="outline"
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending || uploading}
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${syncMutation.isPending ? "animate-spin" : ""}`} />
              Rebuild list
            </Button>
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending || !editing}>
              <Save className="w-4 h-4 mr-2" />
              {saveMutation.isPending ? "Saving…" : "Save bots"}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {!hasBots ? (
          <div className="rounded-lg border border-dashed border-white/15 p-8 text-center">
            <Bot className="w-8 h-8 mx-auto text-muted-foreground mb-3" />
            <p className="text-sm text-foreground">Nothing to show yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              Upload the XML files you want traders to run. They appear here straight away and go live on
              your next publish.
            </p>
          </div>
        ) : (
          rows.map((row, index) => (
            <div
              key={row.id || row.file_path || index}
              className="grid gap-3 rounded-lg border border-white/10 bg-white/5 p-3 md:grid-cols-[24px_minmax(0,1.4fr)_minmax(0,1fr)_96px_120px_40px] md:items-center"
            >
              <span className="text-xs text-muted-foreground font-mono hidden md:block">{index + 1}</span>

              <div className="space-y-1">
                <Input
                  value={row.display_name}
                  onChange={(event) => patch(index, { display_name: event.target.value })}
                  placeholder="Bot name"
                  className="h-8 text-sm"
                />
                <p className="text-[11px] text-muted-foreground truncate">{row.file_path || "No file attached"}</p>
              </div>

              <Input
                value={row.category || ""}
                onChange={(event) => patch(index, { category: event.target.value })}
                placeholder="Category (optional)"
                className="h-8 text-xs"
              />

              <Input
                type="number"
                value={row.display_order}
                onChange={(event) => patch(index, { display_order: Number(event.target.value) || 0 })}
                className="h-8 text-xs"
                aria-label="Display order"
              />

              <div className="flex items-center justify-between gap-2 rounded-md border border-white/10 px-3 py-1.5">
                {row.is_active ? (
                  <Eye className="w-3.5 h-3.5 text-primary" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 text-muted-foreground" />
                )}
                <span className="text-xs text-foreground">{row.is_active ? "Shown" : "Hidden"}</span>
                <Switch
                  checked={row.is_active ?? true}
                  onCheckedChange={(checked) => patch(index, { is_active: checked })}
                  aria-label={`Show ${row.display_name}`}
                />
              </div>

              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-destructive"
                onClick={() => {
                  if (window.confirm(`Delete ${row.display_name}? Traders will no longer see it.`)) {
                    deleteMutation.mutate(index);
                  }
                }}
                disabled={deleteMutation.isPending}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))
        )}

        {hasBots && editing ? (
          <p className="text-xs text-muted-foreground pt-2">
            Unsaved changes. Nothing reaches traders until you save and publish.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
};
