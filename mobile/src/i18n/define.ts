export type Lang = 'en' | 'zu' | 'fr';

export const LANGS: readonly Lang[] = ['en', 'zu', 'fr'] as const;

/** Short code shown on the toggle, and the language's own name for itself. */
export const LANG_LABELS: Record<Lang, { short: string; native: string }> = {
  en: { short: 'EN', native: 'English' },
  zu: { short: 'ZU', native: 'isiZulu' },
  fr: { short: 'FR', native: 'Français' },
};

/**
 * Declares one block of translations. TypeScript forces the Zulu and French
 * blocks to contain exactly the same keys as English, so nothing is forgotten.
 */
export function defineLocale<T extends Record<string, string>>(l: {
  en: T;
  zu: { [K in keyof T]: string };
  fr: { [K in keyof T]: string };
}) {
  return l;
}
