"use client";

// Phase 2 skin: i18n + minimal styling + copy button.
// Still raw JSON pretty print (no tree). Lightweight P2 polish only.

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Copy, Check, FileJson } from "lucide-react";
import { toast } from "sonner";

import { api } from "@/lib/api";
import { useLocale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/error-banner";
import { EmptyState } from "@/components/empty-state";
import { PageLoading } from "@/components/page-loading";

function isObjectEmpty(v: unknown): boolean {
  return (
    !!v &&
    typeof v === "object" &&
    !Array.isArray(v) &&
    Object.keys(v as Record<string, unknown>).length === 0
  );
}

export default function ManifestPage() {
  const { t } = useLocale();
  const [data, setData] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const m = await api.manifest();
      setData(m);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onCopy = useCallback(async () => {
    if (data == null) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setCopied(true);
      toast.success(t.manifest.copied);
      window.setTimeout(() => setCopied(false), 1500);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }, [data, t]);

  const empty = data != null && isObjectEmpty(data);

  return (
    <div className="space-y-8">
      <header className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t.manifest.heading}
        </h1>
        <div className="flex items-center gap-2.5">
          {data != null && !empty && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void onCopy()}
              className="cursor-pointer"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 mr-1.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5 mr-1.5" />
              )}
              {copied ? t.manifest.copied : t.manifest.copy}
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => void load()}
            className="cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> {t.common.refresh}
          </Button>
        </div>
      </header>

      {error && <ErrorBanner error={error} />}
      {loading && data == null && <PageLoading />}

      {data != null && empty && (
        <EmptyState
          icon={FileJson}
          title={t.manifest.emptyTitle}
          body={t.manifest.emptyBody}
        />
      )}

      {data != null && !empty && (
        <pre className="font-mono text-xs bg-secondary/60 border border-border px-5 py-4 rounded-lg overflow-auto leading-relaxed">
          {JSON.stringify(data, null, 2)}
        </pre>
      )}
    </div>
  );
}
