"use client";

import { createContext, useCallback, useContext, useEffect, useMemo } from "react";
import { getMessage, type MessageKey, type TranslationValues } from "@/i18n/messages";
import type { Locale } from "@/i18n/types";

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey | string, values?: TranslationValues) => string;
}

export const I18nContext = createContext<I18nContextValue | null>(null);

interface I18nProviderProps {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  children: React.ReactNode;
}

export function I18nProvider({ locale, setLocale, children }: I18nProviderProps) {
  useEffect(() => {
    document.documentElement.lang = locale;
    localStorage.setItem("claudecode_webui_locale", locale);
  }, [locale]);

  const t = useCallback(
    (key: MessageKey | string, values?: TranslationValues) =>
      getMessage(locale, key, values),
    [locale]
  );

  const value = useMemo(
    () => ({
      locale,
      setLocale,
      t,
    }),
    [locale, setLocale, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within an I18nProvider");
  }
  return ctx;
}
