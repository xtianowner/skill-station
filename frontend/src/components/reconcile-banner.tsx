"use client";

// Stage 1 reconcile banner: read-only scan status on home page.
// Three states:
//   1. error/empty vault -> hidden
//   2. needs_attention == 0 -> soft emerald "all stable"
//   3. needs_attention > 0  -> soft sky banner with category chips

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";

import { api, type ReconcilePlan } from "@/lib/api";
import { useLocale } from "@/lib/i18n";

export function ReconcileBanner() {
  const { t } = useLocale();
  const [plan, setPlan] = useState<ReconcilePlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    api
      .reconcileScan()
      .then((p) => {
        if (alive) setPlan(p);
      })
      .catch((e) => {
        if (alive) setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  if (loading) return null;

  if (error) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50/60 px-4 py-2.5 text-xs text-amber-800 flex items-center gap-2">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
        <span className="break-all">
          {t.reconcile.scanFailed}:{" "}
          <code className="font-mono">{error}</code>
        </span>
      </div>
    );
  }

  if (!plan || plan.total === 0) return null;

  if (plan.needs_attention === 0) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 px-4 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>{t.reconcile.allStable(plan.total)}</span>
      </div>
    );
  }

  const g = plan.groups;
  const chips: { label: string; count: number }[] = [
    { label: t.reconcile.toAdopt, count: g.to_adopt },
    { label: t.reconcile.toImport, count: g.to_import },
    { label: t.reconcile.conflicts, count: g.conflicts },
    { label: t.reconcile.pendingDelivery, count: g.pending_delivery },
    { label: t.reconcile.drifts, count: g.drifts },
    { label: t.reconcile.zombieManifest, count: g.zombie_manifest },
    { label: t.reconcile.orphanManifest, count: g.orphan_manifest },
    { label: t.reconcile.extraClient, count: g.extra_client },
    { label: t.reconcile.doubleSource, count: g.double_source },
  ].filter((c) => c.count > 0);

  return (
    <div className="rounded-lg border border-sky-200 bg-sky-50/40 px-4 py-3">
      <div className="flex items-start gap-3">
        <AlertCircle className="h-4 w-4 shrink-0 text-sky-700 mt-0.5" />
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-baseline gap-x-2 gap-y-1 flex-wrap">
            <h3 className="text-sm font-medium text-sky-900">
              {t.reconcile.bannerTitleAttention}
            </h3>
            <span className="text-xs text-sky-800/80">
              {t.reconcile.needsAttention(plan.needs_attention)}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <span
                key={c.label}
                className="inline-flex items-center gap-1.5 rounded-md bg-white/70 border border-sky-200/70 px-2.5 py-1 text-xs text-sky-900"
              >
                <span>{c.label}</span>
                <span className="tabular-nums font-medium">{c.count}</span>
              </span>
            ))}
          </div>
          <p className="text-xs text-sky-800/70 leading-relaxed">
            {t.reconcile.detailsTodo}
          </p>
        </div>
      </div>
    </div>
  );
}
