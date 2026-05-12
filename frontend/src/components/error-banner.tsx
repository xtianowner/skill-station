"use client";

// Phase 2: visually tightened error banner. Same semantics as Phase 1.
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import { useLocale } from "@/lib/i18n";

export function ErrorBanner({ error }: { error: string }) {
  const { t } = useLocale();
  return (
    <Alert variant="destructive" className="my-4">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle className="text-sm font-medium">
        {t.common.errorTitle}
      </AlertTitle>
      <AlertDescription className="mt-1 text-xs break-all">
        {error}
      </AlertDescription>
    </Alert>
  );
}
