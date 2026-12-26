'use client';

import { createContext, useContext, type ReactNode } from 'react';

import type { Language } from '@/content/types';

const LocaleContext = createContext<Language>('en');

export function LocaleProvider({ locale, children }: { locale: Language; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useRouteLocale(): Language {
  return useContext(LocaleContext);
}
