import { enMessages, type MessageKey } from "./locales/en";
import { zhCNMessages } from "./locales/zh-CN";
import type { Locale } from "./types";

type TranslationValues = Record<string, string | number>;

const dictionaries = {
  en: enMessages,
  "zh-CN": zhCNMessages,
} as const;

function formatTemplate(
  template: string,
  values?: TranslationValues
): string {
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = values[key];
    return value === undefined ? match : String(value);
  });
}

export function getMessage(
  locale: Locale,
  key: MessageKey | string,
  values?: TranslationValues
): string {
  const localized = (dictionaries[locale] as Record<string, string>)[key];
  const fallback = (dictionaries.en as Record<string, string>)[key];
  return formatTemplate(localized ?? fallback ?? key, values);
}

export type { MessageKey, TranslationValues };
