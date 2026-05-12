"use client";

// Phase 2 skin: i18n + minimalism styling, section rhythm via spacing not tabs.
// Business logic identical to Phase 1.

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
} from "lucide-react";
import { toast } from "sonner";

import {
  api,
  type ClientStatus,
  type Conflict,
  type SkillDetail,
} from "@/lib/api";
import { useLocale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ErrorBanner } from "@/components/error-banner";
import { PageLoading } from "@/components/page-loading";

type Params = { name: string };

function ValidationBlock({ skill }: { skill: SkillDetail }) {
  const { t } = useLocale();
  const v = skill.validation;
  return (
    <div className="text-sm">
      {v.valid ? (
        <span className="inline-flex items-center gap-1.5 text-emerald-600 text-xs font-medium">
          <CheckCircle2 className="h-3.5 w-3.5" /> {t.common.valid}
        </span>
      ) : (
        <Alert variant="destructive" className="mt-3">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle className="text-sm font-medium">
            {t.common.invalid}
          </AlertTitle>
          <AlertDescription className="mt-1">
            <ul className="list-disc pl-5 text-xs space-y-1">
              {v.errors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      {v.warnings.length > 0 && (
        <div className="mt-3 text-xs text-amber-700">
          {t.common.warnings}: {v.warnings.join("; ")}
        </div>
      )}
    </div>
  );
}

function FrontmatterTable({ fm }: { fm: Record<string, unknown> }) {
  const { t } = useLocale();
  const entries = Object.entries(fm);
  if (entries.length === 0) return null;
  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle className="text-sm font-semibold">
          {t.skill.frontmatter}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary/60 hover:bg-secondary/60">
                <TableHead className="w-28 sm:w-40 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {t.skill.keyCol}
                </TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {t.skill.valueCol}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map(([k, v]) => (
                <TableRow key={k}>
                  <TableCell className="font-mono text-xs align-top">
                    {k}
                  </TableCell>
                  <TableCell className="font-mono text-xs whitespace-pre-wrap break-all text-muted-foreground">
                    {typeof v === "string" ? v : JSON.stringify(v, null, 2)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

function DeliveryTable({
  lastDelivery,
}: {
  lastDelivery: SkillDetail["manifest_entry"] extends infer M
    ? M extends { last_delivery: infer L }
      ? L
      : never
    : never;
}) {
  const { t } = useLocale();
  const rows: {
    client: string;
    path: string;
    canonical: string;
    status: string;
    ts: string;
  }[] = [];
  for (const [client, recs] of Object.entries(
    lastDelivery as Record<
      string,
      {
        path: string;
        canonical_target: string;
        status: string;
        ts: string;
      }[]
    >
  )) {
    for (const r of recs) {
      rows.push({
        client,
        path: r.path,
        canonical: r.canonical_target,
        status: r.status,
        ts: r.ts,
      });
    }
  }
  if (rows.length === 0) return null;
  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle className="text-sm font-semibold">
          {t.skill.lastDelivery}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary/60 hover:bg-secondary/60">
                <TableHead className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {t.skill.deliveryClient}
                </TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {t.skill.deliveryPath}
                </TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {t.skill.deliveryCanonical}
                </TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {t.skill.deliveryStatus}
                </TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {t.skill.deliveryTs}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r, i) => (
                <TableRow key={i}>
                  <TableCell className="text-sm">{r.client}</TableCell>
                  <TableCell className="font-mono text-xs break-all text-muted-foreground">
                    {r.path}
                  </TableCell>
                  <TableCell className="font-mono text-xs break-all text-muted-foreground">
                    {r.canonical}
                  </TableCell>
                  <TableCell>
                    {r.status === "ok" ? (
                      <Badge
                        variant="outline"
                        className="border-emerald-200 bg-emerald-50 text-emerald-700"
                      >
                        {r.status}
                      </Badge>
                    ) : (
                      <Badge variant="destructive">{r.status}</Badge>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                    {r.ts}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

export default function SkillDetailPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { name } = use(params);
  const { t } = useLocale();

  const [skill, setSkill] = useState<SkillDetail | null>(null);
  const [clients, setClients] = useState<ClientStatus[]>([]);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [conflicts, setConflicts] = useState<Conflict[] | null>(null);
  const [pendingAction, setPendingAction] = useState<"enable" | "resync" | null>(
    null
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, cs] = await Promise.all([api.skill(name), api.clients()]);
      setSkill(s);
      setClients(cs);
      const init: Record<string, boolean> = {};
      const targets = s.manifest_entry?.target_clients ?? [];
      for (const c of cs) {
        if (c.installed) init[c.name] = targets.includes(c.name);
      }
      setSelected(init);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [name]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedClients = Object.entries(selected)
    .filter(([, v]) => v)
    .map(([k]) => k);

  const doEnable = useCallback(
    async (resolution?: "backup_and_overwrite" | "skip") => {
      if (selectedClients.length === 0) {
        toast.error(t.skill.pickAtLeastOne);
        return;
      }
      setBusy(true);
      try {
        const resp = await api.enable(name, {
          clients: selectedClients,
          conflict_resolution: resolution ?? null,
        });
        if (resp.conflicts && resp.conflicts.length > 0) {
          setConflicts(resp.conflicts);
          setPendingAction("enable");
          return;
        }
        if (!resp.ok) {
          toast.error(resp.error || t.skill.toastEnableFailed);
          return;
        }
        toast.success(t.skill.toastEnabled(name));
        setConflicts(null);
        setPendingAction(null);
        void load();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    },
    [name, selectedClients, load, t]
  );

  const doDisable = useCallback(async () => {
    setBusy(true);
    try {
      const resp = await api.disable(name, { clients: null });
      if (!resp.ok) {
        toast.error(resp.error || t.skill.toastDisableFailed);
        return;
      }
      toast.success(t.skill.toastDisabled(name));
      void load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [name, load, t]);

  const doResync = useCallback(
    async (resolution?: "backup_and_overwrite" | "skip") => {
      setBusy(true);
      try {
        const resp = await api.resync(name, {
          clients: skill?.manifest_entry?.target_clients ?? selectedClients,
          conflict_resolution: resolution ?? null,
        });
        if (resp.conflicts && resp.conflicts.length > 0) {
          setConflicts(resp.conflicts);
          setPendingAction("resync");
          return;
        }
        if (!resp.ok) {
          toast.error(resp.error || t.skill.toastResyncFailed);
          return;
        }
        toast.success(t.skill.toastResynced(name));
        setConflicts(null);
        setPendingAction(null);
        void load();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    },
    [name, skill, selectedClients, load, t]
  );

  const resolveConflict = useCallback(
    (resolution: "backup_and_overwrite" | "skip") => {
      if (pendingAction === "enable") void doEnable(resolution);
      else if (pendingAction === "resync") void doResync(resolution);
    },
    [pendingAction, doEnable, doResync]
  );

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors duration-150"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          {t.common.back}
        </Link>
      </div>

      {error && <ErrorBanner error={error} />}
      {loading && !skill && <PageLoading />}

      {skill && (
        <>
          <header className="space-y-4 pb-6 border-b border-border">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <h1 className="text-2xl font-semibold tracking-tight break-all">
                {skill.name}
              </h1>
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="text-[10px] uppercase tracking-wider">
                  {skill.source}
                </Badge>
                {skill.enabled && (
                  <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[10px] uppercase tracking-wider">
                    {t.common.enabled}
                  </Badge>
                )}
              </div>
            </div>
            {skill.description && (
              <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl">
                {skill.description}
              </p>
            )}
            <div className="text-xs text-muted-foreground">
              <span>{t.skill.pathLabel}: </span>
              <code className="font-mono text-foreground/70 break-all">
                {skill.path}
              </code>
            </div>
            <ValidationBlock skill={skill} />
          </header>

          <Card className="shadow-xs">
            <CardHeader>
              <CardTitle className="text-sm font-semibold">
                {t.skill.actions}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-3">
                  {t.skill.targetClients}
                </div>
                <div className="flex flex-col gap-2.5">
                  {clients.map((c) => (
                    <label
                      key={c.name}
                      className="flex items-center gap-2.5 text-sm cursor-pointer"
                    >
                      <Checkbox
                        checked={!!selected[c.name]}
                        disabled={!c.installed}
                        onCheckedChange={(v) =>
                          setSelected((s) => ({
                            ...s,
                            [c.name]: Boolean(v),
                          }))
                        }
                        className="cursor-pointer"
                      />
                      <span className={c.installed ? "" : "text-muted-foreground"}>
                        {c.name}
                        {!c.installed && (
                          <span className="text-muted-foreground ml-2 text-xs">
                            ({t.common.notInstalled})
                          </span>
                        )}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex gap-2.5 flex-wrap pt-1">
                <Button
                  disabled={busy}
                  onClick={() => void doEnable()}
                  className="cursor-pointer"
                >
                  {t.skill.enable}
                </Button>
                {skill.enabled && (
                  <>
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => void doResync()}
                      className="cursor-pointer"
                    >
                      {t.skill.resync}
                    </Button>
                    <Button
                      variant="destructive"
                      disabled={busy}
                      onClick={() => void doDisable()}
                      className="cursor-pointer"
                    >
                      {t.skill.disable}
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          <FrontmatterTable fm={skill.frontmatter} />

          {skill.manifest_entry && (
            <DeliveryTable
              lastDelivery={
                skill.manifest_entry.last_delivery as Record<
                  string,
                  {
                    path: string;
                    canonical_target: string;
                    status: string;
                    ts: string;
                  }[]
                >
              }
            />
          )}

          <Card className="shadow-xs">
            <CardHeader>
              <CardTitle className="text-sm font-semibold">
                {t.skill.skillBody}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <article className="prose prose-sm prose-slate max-w-none
                  prose-headings:font-semibold prose-headings:tracking-tight
                  prose-h1:text-xl prose-h2:text-lg prose-h3:text-base
                  prose-a:text-primary prose-a:no-underline hover:prose-a:underline
                  prose-code:font-mono prose-code:text-[0.85em]
                  prose-code:bg-secondary prose-code:text-foreground/80
                  prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded
                  prose-code:before:content-none prose-code:after:content-none
                  [&_pre]:bg-secondary [&_pre]:border [&_pre]:border-border
                  [&_pre]:rounded-md [&_pre]:p-4 [&_pre]:text-xs
                  [&_pre]:leading-relaxed
                  [&_pre_code]:bg-transparent [&_pre_code]:p-0">
                <ReactMarkdown>{skill.body}</ReactMarkdown>
              </article>
            </CardContent>
          </Card>
        </>
      )}

      <Dialog
        open={!!conflicts}
        onOpenChange={(open) => {
          if (!open) {
            setConflicts(null);
            setPendingAction(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.skill.conflictTitle}</DialogTitle>
            <DialogDescription>{t.skill.conflictBody}</DialogDescription>
          </DialogHeader>
          <div className="max-h-72 overflow-auto text-xs space-y-3 pr-1">
            {conflicts?.map((c, i) => (
              <div
                key={i}
                className="border border-border rounded-md px-3.5 py-3 bg-secondary/40 space-y-1.5"
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium text-foreground">
                    {c.client}
                  </span>
                  <Badge variant="outline" className="text-[10px]">
                    {c.existing_kind}
                  </Badge>
                </div>
                <div className="font-mono break-all text-foreground/80">
                  {c.target_path}
                </div>
                {c.canonical_target !== c.target_path && (
                  <div className="font-mono break-all text-muted-foreground">
                    → {c.canonical_target}
                  </div>
                )}
                <div className="text-muted-foreground">{c.summary}</div>
              </div>
            ))}
          </div>
          <DialogFooter className="gap-2.5">
            <Button
              variant="outline"
              className="cursor-pointer"
              onClick={() => {
                setConflicts(null);
                setPendingAction(null);
              }}
            >
              {t.common.cancel}
            </Button>
            <Button
              variant="secondary"
              className="cursor-pointer"
              onClick={() => resolveConflict("skip")}
            >
              {t.common.skip}
            </Button>
            <Button
              className="cursor-pointer"
              onClick={() => resolveConflict("backup_and_overwrite")}
            >
              {t.skill.conflictBackup}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
