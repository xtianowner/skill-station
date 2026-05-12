"use client";

// Phase 2 skin: i18n + minimalism styling.
// Business logic (load + onToggle + sections) is identical to Phase 1.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  PackageOpen,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";

import {
  api,
  type Runtime,
  type SkillsResp,
  type SkillSummary,
} from "@/lib/api";
import { useLocale } from "@/lib/i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ErrorBanner } from "@/components/error-banner";
import { EmptyState } from "@/components/empty-state";
import { PageLoading } from "@/components/page-loading";
import { ReconcileBanner } from "@/components/reconcile-banner";

function truncate(s: string | null, n = 80): string {
  if (!s) return "";
  return s.length > n ? s.slice(0, n) + "…" : s;
}

function SkillRow({
  skill,
  onToggle,
  errorsLabel,
}: {
  skill: SkillSummary;
  onToggle: (s: SkillSummary, next: boolean) => void;
  errorsLabel: string;
}) {
  const v = skill.validation;
  return (
    <TableRow className="hover:bg-secondary/40 transition-colors duration-150">
      <TableCell className="align-top">
        <Link
          href={`/skill/${encodeURIComponent(skill.name)}`}
          className="font-medium text-foreground hover:text-primary transition-colors duration-150"
        >
          {skill.name}
        </Link>
      </TableCell>
      <TableCell className="text-sm text-muted-foreground align-top whitespace-normal min-w-[12rem] max-w-md">
        {truncate(skill.description)}
      </TableCell>
      <TableCell className="align-top">
        {v.valid ? (
          <span className="inline-flex items-center gap-1 text-emerald-600">
            <CheckCircle2 className="h-4 w-4" aria-label="valid" />
          </span>
        ) : (
          <span
            className="inline-flex items-center gap-1.5 text-red-600"
            title={v.errors.join("; ")}
          >
            <AlertCircle className="h-4 w-4" />
            <span className="text-xs tabular-nums">
              {v.errors.length} {errorsLabel}
            </span>
          </span>
        )}
      </TableCell>
      <TableCell className="align-top">
        <Switch
          checked={skill.enabled}
          onCheckedChange={(next) => onToggle(skill, next)}
          className="cursor-pointer"
        />
      </TableCell>
    </TableRow>
  );
}

function SkillSection({
  title,
  skills,
  onToggle,
}: {
  title: string;
  skills: SkillSummary[];
  onToggle: (s: SkillSummary, next: boolean) => void;
}) {
  const { t } = useLocale();
  return (
    <section>
      <div className="mb-4 flex items-baseline gap-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </h2>
        <span className="text-xs tabular-nums text-muted-foreground">
          {skills.length}
        </span>
      </div>
      {skills.length === 0 ? (
        <p className="text-sm text-muted-foreground border border-dashed border-border rounded-md px-5 py-4">
          {t.common.empty}
        </p>
      ) : (
        <div className="rounded-lg border border-border bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary/60 hover:bg-secondary/60">
                <TableHead className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {t.home.colName}
                </TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {t.home.colDescription}
                </TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {t.home.colValidation}
                </TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wider text-muted-foreground w-24">
                  {t.home.colEnabled}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {skills.map((s) => (
                <SkillRow
                  key={s.path}
                  skill={s}
                  onToggle={onToggle}
                  errorsLabel={t.common.errors}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

export default function HomePage() {
  const { t } = useLocale();
  const [runtime, setRuntime] = useState<Runtime | null>(null);
  const [data, setData] = useState<SkillsResp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rt, sk] = await Promise.all([api.runtime(), api.skills()]);
      setRuntime(rt);
      setData(sk);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onToggle = useCallback(
    async (s: SkillSummary, next: boolean) => {
      if (next) {
        toast.info(t.home.toastOpenForClients(s.name));
        window.location.href = `/skill/${encodeURIComponent(s.name)}`;
        return;
      }
      try {
        await api.disable(s.name, { clients: null });
        toast.success(t.home.toastDisabled(s.name));
        void load();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : String(e));
      }
    },
    [load, t]
  );

  const totalSkills = data ? data.own.length + data.community.length : 0;
  const vaultMissing = data && !data.vault_exists;

  return (
    <div className="space-y-10">
      <header className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold tracking-tight">
            {t.home.heading}
          </h1>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void load()}
            className="cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
            {t.common.refresh}
          </Button>
        </div>
        {runtime && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex flex-wrap items-baseline gap-x-1.5 min-w-0 max-w-full">
              <span className="shrink-0">{t.home.vaultLabel}:</span>
              <code className="font-mono text-foreground/80 break-all">
                {runtime.vault_path}
              </code>
            </span>
            {runtime.vault_exists ? (
              <Badge
                variant="outline"
                className="border-emerald-200 bg-emerald-50 text-emerald-700"
              >
                {t.home.vaultInitialized}
              </Badge>
            ) : (
              <Badge variant="destructive">{t.home.vaultNotInitialized}</Badge>
            )}
            <span className="tabular-nums">
              {t.home.versionLabel}: {runtime.version}
            </span>
          </div>
        )}
      </header>

      {error && <ErrorBanner error={error} />}
      <ReconcileBanner />
      {loading && !data && <PageLoading />}

      {data && vaultMissing && (
        <EmptyState
          icon={AlertTriangle}
          title={t.home.vaultMissingTitle}
          body={t.home.vaultMissingBody}
        />
      )}

      {data && !vaultMissing && totalSkills === 0 && (
        <EmptyState
          icon={PackageOpen}
          title={t.common.empty}
          body={t.home.emptySkills}
        />
      )}

      {data && totalSkills > 0 && (
        <>
          <SkillSection
            title={t.home.sectionOwn}
            skills={data.own}
            onToggle={onToggle}
          />
          <SkillSection
            title={t.home.sectionCommunity}
            skills={data.community}
            onToggle={onToggle}
          />
          {Object.keys(data.duplicates).length > 0 && (
            <section className="rounded-lg border border-amber-200 bg-amber-50/60 px-5 py-4">
              <h3 className="text-sm font-medium text-amber-900 mb-1.5">
                {t.home.duplicates}
              </h3>
              <p className="text-xs text-amber-800/80 mb-3 leading-relaxed">
                {t.home.duplicatesHint}
              </p>
              <ul className="text-xs text-amber-900 space-y-1">
                {Object.entries(data.duplicates).map(([name, sources]) => (
                  <li key={name}>
                    <code className="font-mono">{name}</code>: {sources.join(", ")}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
