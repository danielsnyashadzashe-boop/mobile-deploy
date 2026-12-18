import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Lang, LANGS } from './define';
import common from './locales/common';
import training from './locales/training';
import auth from './locales/auth';
import dashboard from './locales/dashboard';
import services from './locales/services';
import history from './locales/history';
import payouts from './locales/payouts';
import profile from './locales/profile';
import activity from './locales/activity';
import howToTip from './locales/howToTip';

export type { Lang } from './define';
export { LANGS, LANG_LABELS } from './define';

const blocks = [common, training, auth, dashboard, services, history, payouts, profile, activity, howToTip] as const;

type Merge<U> = (U extends unknown ? (k: U) => void : never) extends (k: infer I) => void ? I : never;
type EnOf<B> = B extends { en: infer E } ? E : never;
export type TKey = keyof Merge<EnOf<(typeof blocks)[number]>> & string;

const DICT: Record<Lang, Record<string, string>> = { en: {}, zu: {}, fr: {} };
for (const b of blocks) {
  for (const l of LANGS) Object.assign(DICT[l], (b as Record<Lang, Record<string, string>>)[l]);
}

export type Vars = Record<string, string | number>;

function fill(s: string, vars?: Vars) {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Translate outside React (e.g. in helpers). Prefer useT() inside components. */
let current: Lang = 'en';
export function translate(key: TKey, vars?: Vars, lang: Lang = current) {
  return fill(DICT[lang][key] ?? DICT.en[key] ?? key, vars);
}

const STORAGE_KEY = 'tippa.lang';

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (key: TKey, vars?: Vars) => string; ready: boolean };
const I18nContext = createContext<Ctx>({
  lang: 'en',
  setLang: () => {},
  t: (k, v) => translate(k, v, 'en'),
  ready: true,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then(v => {
        if (v && (LANGS as readonly string[]).includes(v)) {
          current = v as Lang;
          setLangState(v as Lang);
        }
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const setLang = useCallback((l: Lang) => {
    current = l;
    setLangState(l);
    AsyncStorage.setItem(STORAGE_KEY, l).catch(() => {});
  }, []);

  const value = useMemo<Ctx>(
    () => ({ lang, setLang, ready, t: (key, vars) => translate(key, vars, lang) }),
    [lang, setLang, ready],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}

/** The translate function for the current language. Re-renders when the language changes. */
export function useT() {
  return useContext(I18nContext).t;
}
