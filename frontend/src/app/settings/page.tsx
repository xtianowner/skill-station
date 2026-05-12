"use client";

// Phase 2 skin: i18n + minimalism + inline language switcher mirror.

import { useEffect, useState } from "react";
import { AlertTriangle, Languages } from "lucide-react";

import { api, type Runtime } from "@/lib/api";
import { useLocale, type Locale } from "@/lib/i18n";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/error-banner";

function LocaleRow() {
  const { locale, setLocale, t } = useLocale();
  const opts: { value: Locale; label: string }[] = [
    { value: "zh", label: "中文" },
    { value: "en", label: "English" },
  ];
  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Languages className="h-4 w-4 text-muted-foreground" />
          {t.settings.language}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-muted-foreground leading-relaxed">
          {t.settings.languageHint}
        </p>
        <div className="flex items-center gap-2.5">
          {opts.map((o) => (
            <Button
              key={o.value}
              variant={locale === o.value ? "default" : "outline"}
              size="sm"
              onClick={() => setLocale(o.value)}
              className="cursor-pointer"
            >
              {o.label}
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function SettingsPage() {
  const { t } = useLocale();
  const [rt, setRt] = useState<Runtime | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .runtime()
      .then(setRt)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold tracking-tight">
        {t.settings.heading}
      </h1>
      {error && <ErrorBanner error={error} />}

      <Card className="shadow-xs">
        <CardHeader>
          <CardTitle className="text-sm font-semibold">
            {t.settings.runtime}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-x-5 gap-y-2.5 text-xs min-w-0">
            <dt className="text-muted-foreground">{t.settings.vaultPath}</dt>
            <dd>
              <code className="font-mono break-all">
                {rt?.vault_path ?? "—"}
              </code>
            </dd>
            <dt className="text-muted-foreground">{t.settings.vaultExists}</dt>
            <dd>
              {rt
                ? rt.vault_exists
                  ? t.common.yes
                  : t.common.no
                : "—"}
            </dd>
            <dt className="text-muted-foreground">{t.settings.version}</dt>
            <dd className="tabular-nums">{rt?.version ?? "—"}</dd>
          </dl>
        </CardContent>
      </Card>

      <LocaleRow />

      <Alert className="border-amber-200 bg-amber-50/60">
        <AlertTriangle className="h-4 w-4 text-amber-600" />
        <AlertTitle className="text-sm font-medium text-amber-900">
          {t.settings.knownIssue}
        </AlertTitle>
        <AlertDescription className="mt-1 text-amber-800/80 space-y-2">
          <p className="text-xs leading-relaxed">{t.settings.knownIssueBody}</p>
          <p className="text-xs">
            <span>{t.settings.reference}: </span>
            <a
              href="https://github.com/anthropics/claude-code/issues/14836"
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-amber-900"
            >
              anthropics/claude-code#14836
            </a>
          </p>
        </AlertDescription>
      </Alert>
    </div>
  );
}
