import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Code,
  Loader2,
  Pencil,
  RefreshCw,
  Save,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  attachBotIdeaXml,
  botIdeaStars,
  deleteBotIdea,
  detachBotIdeaXml,
  editBotIdea,
  getBotIdeaXml,
  listBotIdeas,
  type BotIdea,
} from "@/lib/tradepulse-content";

/**
 * Bot Ideas -- the "remove bot / add bot" screen for content traders submit.
 *
 * An idea is a proposal: a name and a strategy description. It only becomes
 * something a trader can run once an XML file is attached, which is what sets
 * `bot_xml_filename` and `developed_by`. So the approving action on this screen
 * is the XML, and "has XML" is the same thing as "is runnable".
 *
 * The star rating is not stored: it is derived from profits/losses with the same
 * rule the trader app uses, so both surfaces agree.
 */

const formatMoney = (value: number | string | null) => {
  const n = Number(value || 0);
  const sign = n < 0 ? "-" : "";
  return `${sign}$${Math.abs(n).toFixed(2)}`;
};

const formatDate = (iso: string | null) => {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return iso;
  }
};

const Stars = ({ profits, losses }: { profits: number | null; losses: number | null }) => {
  const stars = botIdeaStars(profits, losses);
  if (stars === 0) {
    return <span className="text-[11px] text-muted-foreground">Not rated yet</span>;
  }
  return (
    <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
      <span className="flex">
        {Array.from({ length: 5 }, (_, i) => (
          <Star
            key={i}
            className={`w-3 h-3 ${i < stars ? "fill-amber-400 text-amber-400" : "text-white/20"}`}
          />
        ))}
      </span>
      {stars}/5
    </span>
  );
};

const IdeaRow = ({
  idea,
  onChanged,
}: {
  idea: BotIdea;
  onChanged: () => Promise<unknown> | void;
}) => {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(idea.bot_name);
  const [description, setDescription] = useState(idea.strategy_description);
  const [xmlView, setXmlView] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const runnable = Boolean(idea.bot_xml_filename);

  const refresh = async () => {
    await onChanged();
  };

  const editMutation = useMutation({
    mutationFn: () => editBotIdea(idea.id, name, description),
    onSuccess: async () => {
      setEditing(false);
      toast.success("Saved.");
      await refresh();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not save"),
  });

  const attachMutation = useMutation({
    mutationFn: async (file: File) => {
      const text = await file.text();
      await attachBotIdeaXml(idea.id, text, file.name);
      return file.name;
    },
    onSuccess: async (filename) => {
      toast.success(`${filename} attached. Traders can run this idea now.`);
      await refresh();
      setXmlView(null);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not attach the file"),
  });

  const detachMutation = useMutation({
    mutationFn: () => detachBotIdeaXml(idea.id),
    onSuccess: async () => {
      toast.success("XML removed. The idea is a proposal again.");
      await refresh();
      setXmlView(null);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not remove the file"),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteBotIdea(idea.id),
    onSuccess: async () => {
      toast.success("Deleted.");
      await refresh();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not delete"),
  });

  const viewXml = async () => {
    if (xmlView !== null) {
      setXmlView(null);
      return;
    }
    try {
      setXmlView(await getBotIdeaXml(idea.id));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not read the XML");
    }
  };

  const dirty = name !== idea.bot_name || description !== idea.strategy_description;

  return (
    <Card className="bg-white/5 border-white/10 shadow-none">
      <CardContent className="p-4 space-y-3">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {editing ? (
                <Input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="h-8 max-w-xs text-sm"
                  placeholder="Bot name"
                />
              ) : (
                <p className="text-sm font-medium text-foreground">{idea.bot_name}</p>
              )}
              {runnable ? (
                <Badge className="bg-emerald-500/15 text-emerald-300 border-emerald-500/30 text-[10px]">
                  Runnable
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[10px] text-muted-foreground border-white/20">
                  Proposal only
                </Badge>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              Submitted by {idea.submitted_by || "unknown"} · {formatDate(idea.submitted_at)}
              {idea.developed_by ? ` · developed by ${idea.developed_by}` : ""}
            </p>
          </div>

          <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
            <Stars profits={idea.profits} losses={idea.losses} />
            <span>{idea.total_runs || 0} runs</span>
            <span className={Number(idea.profit_amount || 0) >= 0 ? "text-emerald-400" : "text-red-400"}>
              {formatMoney(idea.profit_amount)}
            </span>
          </div>
        </div>

        {editing ? (
          <div className="space-y-2">
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="min-h-[110px] w-full rounded-md border border-white/15 bg-white/5 p-3 text-xs text-foreground"
            />
            <div className="flex items-center justify-between gap-3">
              <p className={`text-[11px] ${description.trim().length < 120 ? "text-amber-400" : "text-muted-foreground"}`}>
                {description.trim().length}/120 characters minimum
              </p>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditing(false);
                    setName(idea.bot_name);
                    setDescription(idea.strategy_description);
                  }}
                >
                  <X className="w-3.5 h-3.5 mr-1.5" />
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={() => editMutation.mutate()}
                  disabled={editMutation.isPending || !dirty || description.trim().length < 120 || !name.trim()}
                >
                  <Save className="w-3.5 h-3.5 mr-1.5" />
                  {editMutation.isPending ? "Saving…" : "Save"}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <p className={`text-xs text-muted-foreground ${open ? "" : "line-clamp-2"}`}>
            {idea.strategy_description}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button variant="ghost" size="sm" onClick={() => setOpen((value) => !value)}>
            {open ? <ChevronUp className="w-3.5 h-3.5 mr-1.5" /> : <ChevronDown className="w-3.5 h-3.5 mr-1.5" />}
            {open ? "Less" : "More"}
          </Button>

          {!editing ? (
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
              <Pencil className="w-3.5 h-3.5 mr-1.5" />
              Edit
            </Button>
          ) : null}

          <input
            ref={fileInput}
            type="file"
            accept=".xml,text/xml,application/xml"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) attachMutation.mutate(file);
            }}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => fileInput.current?.click()}
            disabled={attachMutation.isPending}
          >
            {attachMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5 mr-1.5" />
            )}
            {runnable ? "Replace XML" : "Attach XML"}
          </Button>

          {runnable ? (
            <>
              <Button variant="ghost" size="sm" onClick={viewXml}>
                <Code className="w-3.5 h-3.5 mr-1.5" />
                {xmlView !== null ? "Hide XML" : "View XML"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => detachMutation.mutate()}
                disabled={detachMutation.isPending}
              >
                <X className="w-3.5 h-3.5 mr-1.5" />
                Remove XML
              </Button>
            </>
          ) : null}

          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-destructive"
            onClick={() => {
              if (window.confirm(`Delete "${idea.bot_name}"? This removes it for traders permanently.`)) {
                deleteMutation.mutate();
              }
            }}
            disabled={deleteMutation.isPending}
          >
            <Trash2 className="w-3.5 h-3.5 mr-1.5" />
            Delete
          </Button>
        </div>

        {open ? (
          <div className="grid gap-2 rounded-md border border-white/10 bg-black/20 p-3 text-[11px] text-muted-foreground sm:grid-cols-2">
            <span>Idea id: {idea.id}</span>
            <span>XML file: {idea.bot_xml_filename || "none attached"}</span>
            <span>Profits: {idea.profits || 0}</span>
            <span>Losses: {idea.losses || 0}</span>
            <span>Last updated: {formatDate(idea.updated_at)}</span>
            <span>Developed by: {idea.developed_by || "—"}</span>
          </div>
        ) : null}

        {xmlView !== null ? (
          <pre className="max-h-64 overflow-auto rounded-md border border-white/10 bg-black/40 p-3 text-[10px] text-emerald-200">
            {xmlView}
          </pre>
        ) : null}
      </CardContent>
    </Card>
  );
};

export const BotIdeasPanel = () => {
  const queryClient = useQueryClient();
  const [showRunnable, setShowRunnable] = useState(true);
  const [showProposals, setShowProposals] = useState(true);

  const query = useQuery({ queryKey: ["tradepulse-bot-ideas"], queryFn: listBotIdeas });

  const ideas = query.data || [];
  const runnable = useMemo(() => ideas.filter((idea) => Boolean(idea.bot_xml_filename)), [ideas]);
  const proposals = useMemo(() => ideas.filter((idea) => !idea.bot_xml_filename), [ideas]);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["tradepulse-bot-ideas"] });
  };

  if (query.isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground p-6">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading bot ideas…
      </div>
    );
  }

  if (query.error) {
    return (
      <Card className="bg-white/5 border-white/10 shadow-none">
        <CardContent className="p-6 space-y-3">
          <p className="text-sm text-foreground">Could not load bot ideas</p>
          <p className="text-xs text-muted-foreground">
            {query.error instanceof Error ? query.error.message : "Unknown error"}
          </p>
          <Button variant="outline" size="sm" onClick={() => query.refetch()}>
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
            Try again
          </Button>
          <p className="text-[11px] text-muted-foreground pt-2 border-t border-white/10">
            This panel reads through the <code className="text-foreground">manage-tradepulse-content</code> edge
            function. If it has not been deployed yet, deploy it first — see the note in the docs.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (ideas.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-white/15 p-10 text-center">
        <Bot className="w-8 h-8 mx-auto text-muted-foreground mb-3" />
        <p className="text-sm text-foreground">No bot ideas have been submitted</p>
        <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
          Traders send ideas through the Bot Ideas tab on your site. They appear here for you to review,
          edit, and attach an XML file once it is built.
        </p>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => query.refetch()}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          Refresh
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {runnable.length} runnable · {proposals.length} awaiting XML · {ideas.length} total
        </p>
        <Button variant="outline" size="sm" onClick={() => query.refetch()} disabled={query.isFetching}>
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${query.isFetching ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {proposals.length > 0 ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Awaiting XML — not runnable yet
            </p>
            <Switch checked={showProposals} onCheckedChange={setShowProposals} />
          </div>
          {showProposals
            ? proposals.map((idea) => <IdeaRow key={idea.id} idea={idea} onChanged={refresh} />)
            : null}
        </div>
      ) : null}

      {runnable.length > 0 ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Live — traders can run these</p>
            <Switch checked={showRunnable} onCheckedChange={setShowRunnable} />
          </div>
          {showRunnable
            ? runnable.map((idea) => <IdeaRow key={idea.id} idea={idea} onChanged={refresh} />)
            : null}
        </div>
      ) : null}

      <p className="text-[11px] text-muted-foreground flex items-start gap-1.5 pt-2">
        <Check className="w-3 h-3 mt-0.5 shrink-0" />
        Attaching XML writes `bot_xml_filename` and `developed_by`, which is what makes an idea runnable on
        the site. Editing and deleting go straight to Supabase; attaching goes through the TradePulse
        backend, which owns that route.
      </p>
    </div>
  );
};
