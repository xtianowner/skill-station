"use client";

// First-launch onboarding wizard. Phase A:
// - 5 steps (indexes 0..4): Welcome / Vault / Clients / Scan / Done.
// - i18n keys are step0/step1/step2/step3/step5* — step4* is RESERVED for
//   Phase B's Conflict Resolution screen which will be inserted between
//   Scan and Done. Until Phase B ships, index 4 renders <StepDone>.
// - Each step can be skipped individually; the wizard as a whole cannot.
// - Step 3 (Scan) is read-only — Stage B will wire mutation buttons later.
// - localStorage caches state so hot-reload doesn't lose progress.

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Folder,
  Loader2,
  Sparkles,
  Users,
} from "lucide-react";

import {
  api,
  type ClientStatus,
  type ReconcilePlan,
  type VaultInitResp,
} from "@/lib/api";
import { useLocale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const TOTAL_STEPS = 5;
const DRAFT_KEY = "skill-station.onboarding.draft.v1";

type Draft = {
  step: number;
  skipped: string[];
  customPath: string;
  gitInit: boolean;
};

function loadDraft(): Draft {
  const defaults: Draft = {
    step: 0,
    skipped: [],
    customPath: "",
    gitInit: true,
  };
  if (typeof window === "undefined") return defaults;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return defaults;
    const parsed = { ...defaults, ...JSON.parse(raw) } as Draft;
    // sanitize: stale or corrupted fields fall back to defaults
    if (
      !Number.isInteger(parsed.step) ||
      parsed.step < 0 ||
      parsed.step >= TOTAL_STEPS
    ) {
      parsed.step = 0;
    }
    if (!Array.isArray(parsed.skipped)) parsed.skipped = [];
    if (typeof parsed.customPath !== "string") parsed.customPath = "";
    if (typeof parsed.gitInit !== "boolean") parsed.gitInit = true;
    return parsed;
  } catch {
    return defaults;
  }
}

function saveDraft(d: Partial<Draft>) {
  if (typeof window === "undefined") return;
  try {
    const cur = loadDraft();
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...cur, ...d }));
  } catch {
    /* ignore */
  }
}

function clearDraft() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(DRAFT_KEY);
}

export function OnboardingWizard({ onClose }: { onClose: () => void }) {
  const { t } = useLocale();
  const initial = loadDraft();
  const [step, setStep] = useState(initial.step);
  const [skipped, setSkipped] = useState<string[]>(initial.skipped);
  const [customPath, setCustomPath] = useState(initial.customPath);
  const [gitInit, setGitInit] = useState(initial.gitInit);

  useEffect(() => {
    saveDraft({ step, skipped, customPath, gitInit });
  }, [step, skipped, customPath, gitInit]);

  const next = useCallback(() => setStep((s) => Math.min(s + 1, TOTAL_STEPS - 1)), []);
  const back = useCallback(() => setStep((s) => Math.max(s - 1, 0)), []);
  const skipCurrent = useCallback(
    (key: string) => {
      setSkipped((s) => (s.includes(key) ? s : [...s, key]));
      next();
    },
    [next]
  );

  const [finishing, setFinishing] = useState(false);
  const finish = useCallback(async () => {
    setFinishing(true);
    try {
      await api.onboardingComplete(skipped);
      clearDraft();
      onClose();
    } catch (e) {
      // surface failure so user can retry — do not close (next reload would
      // re-pop the wizard since onboarding.json was never written)
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setFinishing(false);
    }
  }, [skipped, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm px-4 py-6">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-b from-white to-slate-50/40 shadow-xl flex flex-col">
        <header className="px-6 py-4 border-b border-slate-200/70 bg-white/60">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="h-4 w-4 text-sky-600 shrink-0" />
              <span className="text-sm font-semibold text-slate-800 truncate">
                {t.app.title}
              </span>
              <span className="text-xs text-slate-500 ml-1 shrink-0">
                {t.onboarding.stepIndicator(step + 1, TOTAL_STEPS)}
              </span>
            </div>
            <StepDots cur={step} total={TOTAL_STEPS} />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-6 py-7 sm:px-8 sm:py-8 min-w-0">
          {step === 0 && <StepWelcome />}
          {step === 1 && (
            <StepVault
              customPath={customPath}
              setCustomPath={setCustomPath}
              gitInit={gitInit}
              setGitInit={setGitInit}
              onDone={next}
            />
          )}
          {step === 2 && <StepClients />}
          {step === 3 && <StepScan />}
          {step === 4 && <StepDone skipped={skipped} />}
        </main>

        <footer className="px-6 py-4 border-t border-slate-200/70 bg-white/60 flex items-center justify-between gap-3 flex-wrap">
          <Button
            variant="ghost"
            size="sm"
            onClick={back}
            disabled={step === 0}
            className="cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
            {t.onboarding.back}
          </Button>
          <div className="flex items-center gap-2.5">
            {step > 0 && step < 4 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => skipCurrent(`step-${step}`)}
                className="cursor-pointer"
              >
                {t.onboarding.skip}
              </Button>
            )}
            {step < 4 ? (
              <Button size="sm" onClick={next} className="cursor-pointer">
                {step === 0 ? t.onboarding.start : t.onboarding.next}
                <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={finish}
                disabled={finishing}
                className="cursor-pointer"
              >
                {finishing ? (
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5 mr-1.5" />
                )}
                {t.onboarding.openDashboard}
              </Button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}

function StepDots({ cur, total }: { cur: number; total: number }) {
  return (
    <div className="flex items-center gap-1.5 shrink-0">
      {Array.from({ length: total }).map((_, i) => (
        <span
          key={i}
          className={
            "h-1.5 w-6 rounded-full transition-colors " +
            (i < cur
              ? "bg-sky-600/80"
              : i === cur
              ? "bg-sky-500"
              : "bg-slate-200")
          }
        />
      ))}
    </div>
  );
}

function StepWelcome() {
  const { t } = useLocale();
  return (
    <div className="space-y-5">
      <h2 className="text-xl font-semibold tracking-tight text-slate-800">
        {t.onboarding.step0Title}
      </h2>
      <p className="text-sm text-slate-600 leading-relaxed">
        {t.onboarding.step0Body}
      </p>
      <ul className="space-y-2 text-sm text-slate-700">
        {t.onboarding.step0Bullets.map((b, i) => (
          <li
            key={i}
            className="flex items-start gap-2 rounded-md border border-slate-200/60 bg-white px-3.5 py-2.5"
          >
            <ChevronRight className="h-3.5 w-3.5 mt-0.5 shrink-0 text-sky-500" />
            <span className="leading-relaxed">{b}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StepVault({
  customPath,
  setCustomPath,
  gitInit,
  setGitInit,
  onDone,
}: {
  customPath: string;
  setCustomPath: (s: string) => void;
  gitInit: boolean;
  setGitInit: (b: boolean) => void;
  onDone: () => void;
}) {
  const { t } = useLocale();
  const [useCustom, setUseCustom] = useState(false);
  const [creating, setCreating] = useState(false);
  const [result, setResult] = useState<VaultInitResp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [defaultPath, setDefaultPath] = useState<string | null>(null);
  const [exists, setExists] = useState(false);
  const [isGitRepo, setIsGitRepo] = useState(false);

  useEffect(() => {
    api
      .preflight()
      .then((p) => {
        setDefaultPath(p.vault.path);
        setExists(p.vault.exists);
        setIsGitRepo(p.vault.is_git_repo);
      })
      .catch(() => {
        /* ignore */
      });
  }, []);

  const onCreate = async () => {
    setError(null);
    setCreating(true);
    try {
      const req = useCustom
        ? { path: customPath.trim(), git_init: gitInit }
        : { git_init: gitInit };
      const r = await api.vaultInit(req);
      setResult(r);
      setTimeout(onDone, 600);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <h2 className="text-xl font-semibold tracking-tight text-slate-800">
          {t.onboarding.step1Title}
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          {t.onboarding.step1Body}
        </p>
      </header>

      <Card className="shadow-xs">
        <CardContent className="space-y-4">
          <div className="flex items-start gap-3">
            <Folder className="h-4 w-4 mt-0.5 text-sky-600 shrink-0" />
            <div className="flex-1 space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setUseCustom(false)}
                  className={
                    "text-sm font-medium " +
                    (!useCustom ? "text-slate-800" : "text-slate-400 hover:text-slate-600")
                  }
                >
                  {t.onboarding.vaultUseDefault}
                </button>
                <span className="text-xs text-slate-300">/</span>
                <button
                  type="button"
                  onClick={() => setUseCustom(true)}
                  className={
                    "text-sm font-medium " +
                    (useCustom ? "text-slate-800" : "text-slate-400 hover:text-slate-600")
                  }
                >
                  {t.onboarding.vaultCustomLabel}
                </button>
              </div>
              {!useCustom ? (
                <code className="block font-mono text-xs text-slate-700 break-all">
                  {defaultPath ?? "—"}
                </code>
              ) : (
                <input
                  type="text"
                  value={customPath}
                  onChange={(e) => setCustomPath(e.target.value)}
                  placeholder={t.onboarding.vaultPathPlaceholder}
                  className="w-full font-mono text-xs rounded-md border border-slate-200 bg-white px-3 py-2 outline-none focus:border-sky-300 focus:ring-2 focus:ring-sky-100"
                />
              )}
              {!useCustom && exists && (
                <p className="text-xs text-emerald-700/90">
                  {t.onboarding.vaultExistsHint}
                  {isGitRepo && ` · ${t.onboarding.vaultGitExistsHint}`}
                </p>
              )}
            </div>
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer">
            <Checkbox
              checked={gitInit}
              onCheckedChange={(v) => setGitInit(Boolean(v))}
              className="mt-0.5"
            />
            <span className="flex-1 space-y-1">
              <span className="block text-sm text-slate-800">
                {t.onboarding.vaultGitInit}
              </span>
              <span className="block text-xs text-slate-500 leading-relaxed">
                {t.onboarding.vaultGitInitHint}
              </span>
            </span>
          </label>

          {error && (
            <Alert className="border-rose-200 bg-rose-50/60">
              <AlertCircle className="h-4 w-4 text-rose-600" />
              <AlertTitle className="text-sm font-medium text-rose-900">
                {t.onboarding.vaultInvalid}
              </AlertTitle>
              <AlertDescription className="mt-1 text-xs text-rose-800 break-all">
                {error}
              </AlertDescription>
            </Alert>
          )}

          {result && (
            <Alert className="border-emerald-200 bg-emerald-50/60">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <AlertTitle className="text-sm font-medium text-emerald-900">
                {t.onboarding.vaultCreated(result.created.length)}
              </AlertTitle>
              <AlertDescription className="mt-1 text-xs text-emerald-800 break-all">
                <code className="font-mono">{result.vault_path}</code>
                {result.git_initialized && " · git ✓"}
              </AlertDescription>
            </Alert>
          )}

          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={onCreate}
              disabled={creating || (useCustom && !customPath.trim())}
              className="cursor-pointer"
            >
              {creating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  {t.onboarding.vaultCreating}
                </>
              ) : (
                t.onboarding.vaultCreateBtn
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StepClients() {
  const { t } = useLocale();
  const [clients, setClients] = useState<ClientStatus[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .clients()
      .then(setClients)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  if (error) {
    return (
      <Alert className="border-rose-200 bg-rose-50/60">
        <AlertCircle className="h-4 w-4 text-rose-600" />
        <AlertDescription className="text-xs text-rose-800 break-all">
          {error}
        </AlertDescription>
      </Alert>
    );
  }
  if (!clients) {
    return <p className="text-sm text-slate-500">{t.common.loading}</p>;
  }

  const installed = clients.filter((c) => c.installed);
  const notInstalled = clients.filter((c) => !c.installed);

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <h2 className="text-xl font-semibold tracking-tight text-slate-800">
          {t.onboarding.step2Title}
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          {t.onboarding.step2Body}
        </p>
      </header>

      {installed.length === 0 && (
        <Alert className="border-amber-200 bg-amber-50/60">
          <Users className="h-4 w-4 text-amber-600" />
          <AlertTitle className="text-sm font-medium text-amber-900">
            {t.onboarding.clientNoneTitle}
          </AlertTitle>
          <AlertDescription className="mt-1 text-xs text-amber-800 leading-relaxed">
            {t.onboarding.clientNoneBody}
          </AlertDescription>
        </Alert>
      )}

      {installed.map((c) => (
        <ClientRow key={c.name} c={c} />
      ))}

      {notInstalled.length > 0 && (
        <div className="rounded-md border border-slate-200/60 bg-white px-4 py-3 space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            {t.common.notInstalled}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {notInstalled.map((c) => (
              <Badge
                key={c.name}
                variant="outline"
                className="text-xs text-slate-500 border-slate-200"
              >
                {c.name}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ClientRow({ c }: { c: ClientStatus }) {
  const { t } = useLocale();
  const symlinkDirs = c.skill_dirs.filter(
    (d, i) => c.skill_dirs_canonical[i] !== d
  );
  return (
    <div className="rounded-md border border-slate-200/60 bg-white px-4 py-3 space-y-2">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          <span className="text-sm font-medium text-slate-800">{c.name}</span>
          {c.cli_path && (
            <code className="text-xs font-mono text-slate-500 truncate max-w-xs">
              {c.cli_path}
            </code>
          )}
        </div>
      </div>
      <div className="space-y-1 text-xs">
        {c.skill_dirs.length === 0 ? (
          <p className="text-amber-700 leading-relaxed">
            {t.onboarding.clientNoSkillDir}
          </p>
        ) : (
          c.skill_dirs.map((d, i) => (
            <div key={d} className="space-y-0.5 min-w-0">
              <code className="block font-mono text-slate-600 break-all">
                {d}
              </code>
              {c.skill_dirs_canonical[i] !== d && (
                <p className="text-amber-700 break-all">
                  ↳ {t.onboarding.symlinkNotice}{" "}
                  <code className="font-mono">{c.skill_dirs_canonical[i]}</code>
                </p>
              )}
            </div>
          ))
        )}
        {symlinkDirs.length === 0 && c.notes && (
          <p className="text-slate-500 leading-relaxed">{c.notes}</p>
        )}
      </div>
    </div>
  );
}

function StepScan() {
  const { t } = useLocale();
  const [plan, setPlan] = useState<ReconcilePlan | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .reconcileScan()
      .then(setPlan)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <h2 className="text-xl font-semibold tracking-tight text-slate-800">
          {t.onboarding.step3Title}
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          {t.onboarding.step3Body}
        </p>
      </header>

      {!plan && !error && (
        <p className="text-sm text-slate-500">{t.onboarding.scanLoading}</p>
      )}

      {error && (
        <Alert className="border-rose-200 bg-rose-50/60">
          <AlertCircle className="h-4 w-4 text-rose-600" />
          <AlertTitle className="text-sm font-medium text-rose-900">
            {t.onboarding.scanFailed}
          </AlertTitle>
          <AlertDescription className="mt-1 text-xs text-rose-800 break-all">
            {error}
          </AlertDescription>
        </Alert>
      )}

      {plan && plan.total === 0 && (
        <Alert className="border-emerald-200 bg-emerald-50/60">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <AlertDescription className="text-xs text-emerald-800 leading-relaxed">
            {t.onboarding.scanAllStable(0)}
          </AlertDescription>
        </Alert>
      )}

      {plan && plan.total > 0 && plan.needs_attention === 0 && (
        <Alert className="border-emerald-200 bg-emerald-50/60">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <AlertDescription className="text-xs text-emerald-800 leading-relaxed">
            {t.onboarding.scanAllStable(plan.total)}
          </AlertDescription>
        </Alert>
      )}

      {plan && plan.needs_attention > 0 && (
        <div className="space-y-3">
          <ScanGroup label={t.reconcile.toAdopt} count={plan.groups.to_adopt} />
          <ScanGroup label={t.reconcile.toImport} count={plan.groups.to_import} />
          <ScanGroup label={t.reconcile.conflicts} count={plan.groups.conflicts} />
          <ScanGroup
            label={t.reconcile.pendingDelivery}
            count={plan.groups.pending_delivery}
          />
          <ScanGroup label={t.reconcile.drifts} count={plan.groups.drifts} />
          <ScanGroup
            label={t.reconcile.zombieManifest}
            count={plan.groups.zombie_manifest}
          />
          <ScanGroup
            label={t.reconcile.orphanManifest}
            count={plan.groups.orphan_manifest}
          />
          <ScanGroup
            label={t.reconcile.extraClient}
            count={plan.groups.extra_client}
          />
          <ScanGroup
            label={t.reconcile.doubleSource}
            count={plan.groups.double_source}
          />
          <Alert className="border-sky-200 bg-sky-50/40">
            <AlertCircle className="h-4 w-4 text-sky-600" />
            <AlertDescription className="text-xs text-sky-800 leading-relaxed">
              {t.onboarding.scanStageBNotice}
            </AlertDescription>
          </Alert>
        </div>
      )}
    </div>
  );
}

function ScanGroup({ label, count }: { label: string; count: number }) {
  if (count === 0) return null;
  return (
    <div className="flex items-center justify-between rounded-md border border-slate-200/60 bg-white px-4 py-2.5">
      <span className="text-sm text-slate-700">{label}</span>
      <span className="text-sm tabular-nums font-medium text-slate-800">
        {count}
      </span>
    </div>
  );
}

function StepDone({ skipped }: { skipped: string[] }) {
  const { t } = useLocale();
  const tips = [
    t.onboarding.tipReloadClient,
    t.onboarding.tipOpenCodeShare,
    t.onboarding.tipDisableSafe,
    t.onboarding.tipResync,
  ];
  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <h2 className="text-xl font-semibold tracking-tight text-slate-800">
          {t.onboarding.step5Title}
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          {t.onboarding.step5Body}
        </p>
      </header>

      {skipped.length > 0 && (
        <Alert className="border-amber-200 bg-amber-50/60">
          <AlertCircle className="h-4 w-4 text-amber-600" />
          <AlertDescription className="text-xs text-amber-800 leading-relaxed">
            {t.onboarding.skippedSummary(skipped)}
          </AlertDescription>
        </Alert>
      )}

      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {t.onboarding.tipsHeading}
        </h3>
        <ul className="space-y-2 text-sm text-slate-700">
          {tips.map((tip, i) => (
            <li
              key={i}
              className="flex items-start gap-2 rounded-md border border-slate-200/60 bg-white px-3.5 py-2.5"
            >
              <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0 text-emerald-600" />
              <span className="leading-relaxed">{tip}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
