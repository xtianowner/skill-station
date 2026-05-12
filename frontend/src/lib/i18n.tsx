"use client";

// Phase 2: lightweight self-built i18n.
// Why not next-intl: project rule prefers lightweight self-built.
// Scope: UI shell text only. API data (skill name/description/path/backend error) is NOT translated.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { zh, type Messages } from "@/messages/zh";
import { en } from "@/messages/en";

export type Locale = "zh" | "en";

const DICTS: Record<Locale, Messages> = { zh, en };

const STORAGE_KEY = "skill-station.locale";
const DEFAULT_LOCALE: Locale = "zh";

type Ctx = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: Messages;
};

const LocaleContext = createContext<Ctx | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  // First paint must be deterministic (no localStorage on server). We start with default
  // then sync from localStorage in useEffect to avoid hydration mismatch.
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === "zh" || stored === "en") {
        setLocaleState(stored);
      }
    } catch {
      // ignore storage access errors (private mode etc.)
    }
  }, []);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try {
      window.localStorage.setItem(STORAGE_KEY, l);
    } catch {
      // ignore
    }
    try {
      document.documentElement.lang = l === "zh" ? "zh-CN" : "en";
    } catch {
      // ignore
    }
  }, []);

  // Keep <html lang> in sync on hydration too.
  useEffect(() => {
    try {
      document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
    } catch {
      // ignore
    }
  }, [locale]);

  const value = useMemo<Ctx>(
    () => ({ locale, setLocale, t: DICTS[locale] }),
    [locale, setLocale]
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale(): Ctx {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error("useLocale must be used within <LocaleProvider>");
  }
  return ctx;
}
