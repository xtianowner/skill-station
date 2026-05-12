"use client";

// Phase 2 skin: i18n + minimalism for clients overview.
// Business logic identical to Phase 1.

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  RefreshCw,
  AlertTriangle,
  Users,
} from "lucide-react";

import { api, type ClientStatus } from "@/lib/api";
import { useLocale } from "@/lib/i18n";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ErrorBanner } from "@/components/error-banner";
import { EmptyState } from "@/components/empty-state";
import { PageLoading } from "@/components/page-loading";

function SymlinkAlerts({ c }: { c: ClientStatus }) {
  const { t } = useLocale();
  const pairs = c.skill_dirs.map((d, i) => ({
    dir: d,
    canonical: c.skill_dirs_canonical[i] ?? d,
  }));
  const mismatches = pairs.filter((p) => p.dir !== p.canonical);
  if (mismatches.length === 0) return null;
  return (
    <Alert className="mt-4 border-amber-200 bg-amber-50/60">
      <AlertTriangle className="h-4 w-4 text-amber-600" />
      <AlertTitle className="text-sm font-medium text-amber-900">
        {t.clients.symlinkTitle}
      </AlertTitle>
      <AlertDescription className="mt-1 text-amber-800/80">
        <div className="text-xs leading-relaxed">{t.clients.symlinkBody}</div>
        <ul className="text-xs font-mono mt-3 space-y-1">
          {mismatches.map((m, i) => (
            <li key={i} className="break-all">
              <span>{m.dir}</span>
              <span className="text-amber-600/70"> → </span>
              <span>{m.canonical}</span>
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}

function ClientCard({ c }: { c: ClientStatus }) {
  const { t } = useLocale();
  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <span>{c.name}</span>
          {c.installed ? (
            <Badge
              variant="outline"
              className="border-emerald-200 bg-emerald-50 text-emerald-700 text-[10px] uppercase tracking-wider"
            >
              <CheckCircle2 className="h-3 w-3 mr-1" /> {t.common.installed}
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="text-muted-foreground text-[10px] uppercase tracking-wider"
            >
              <XCircle className="h-3 w-3 mr-1" /> {t.common.notInstalled}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="text-sm space-y-3">
        {/* Responsive: stack label/value on narrow widths so long paths never
            squeeze the label column; restore two-column grid at >=sm. */}
        <div className="grid grid-cols-1 sm:grid-cols-[130px_1fr] gap-x-5 gap-y-2.5 text-xs min-w-0">
          <div className="text-muted-foreground">{t.clients.cliLabel}</div>
          <div>
            {c.cli_installed ? (
              <code className="font-mono text-xs break-all">
                {c.cli_path ?? t.common.unknown}
              </code>
            ) : (
              <span className="text-muted-foreground">{t.clients.cliNotFound}</span>
            )}
          </div>

          <div className="text-muted-foreground">{t.clients.appInstalledLabel}</div>
          <div>
            {c.app_installed ? (
              <span>{t.common.yes}</span>
            ) : (
              <span className="text-muted-foreground">{t.common.no}</span>
            )}
          </div>

          <div className="text-muted-foreground self-start pt-0.5">
            {t.clients.skillDirs}
          </div>
          <ul className="font-mono text-xs space-y-1">
            {c.skill_dirs.map((d, i) => (
              <li key={i} className="break-all">
                {d}
              </li>
            ))}
          </ul>

          <div className="text-muted-foreground self-start pt-0.5">
            {t.clients.skillDirsCanonical}
          </div>
          <ul className="font-mono text-xs text-muted-foreground space-y-1">
            {c.skill_dirs_canonical.map((d, i) => (
              <li key={i} className="break-all">
                {d}
              </li>
            ))}
          </ul>
        </div>

        <SymlinkAlerts c={c} />

        {c.notes && (
          <div className="text-xs text-muted-foreground pt-4 border-t border-border mt-4">
            {t.clients.notesLabel}: {c.notes}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function ClientsPage() {
  const { t } = useLocale();
  const [data, setData] = useState<ClientStatus[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const cs = await api.clients();
      setData(cs);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-8">
      <header className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t.clients.heading}
        </h1>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void load()}
          className="cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> {t.common.refresh}
        </Button>
      </header>

      {error && <ErrorBanner error={error} />}
      {loading && !data && <PageLoading />}

      {data && data.length === 0 && (
        <EmptyState icon={Users} title={t.clients.empty} />
      )}

      {data && data.length > 0 && (
        <div className="space-y-5">
          {data.map((c) => (
            <ClientCard key={c.name} c={c} />
          ))}
        </div>
      )}
    </div>
  );
}
