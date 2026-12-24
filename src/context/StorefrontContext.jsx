// src/context/StorefrontContext.jsx
"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  DEFAULT_PREFERENCES,
  sanitizePreferences,
  sanitizeCurrency,
  sanitizeLanguage,
  convertUsdAmount,
  convertAndFormatUsd,
  convertWholesaleUsd,
} from "@/lib/currency";
import { createTranslator, isRtlLanguage, translateLabel } from "@/lib/i18n";

const StorefrontContext = createContext(null);

const THEME_STORAGE_KEY = "hbs_theme";
const LANG_STORAGE_KEY = "hbs_lang";
const CURRENCY_STORAGE_KEY = "hbs_currency";

export function StorefrontProvider({ children, initialContent = null }) {
  const [cmsHeader, setCmsHeader] = useState(() => ({
    logoUrl: initialContent?.header?.logoUrl || "/logo.jpg",
    darkLogoUrl: initialContent?.header?.darkLogoUrl || "",
  }));

  const [preferences, setPreferences] = useState(() =>
    sanitizePreferences(initialContent?.preferences)
  );

  // Sync SSR initialContent updates cleanly
  useEffect(() => {
    if (!initialContent) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      if (initialContent.preferences) {
        setPreferences(sanitizePreferences(initialContent.preferences));
      }
      if (initialContent.header) {
        setCmsHeader({
          logoUrl: initialContent.header.logoUrl || "/logo.jpg",
          darkLogoUrl: initialContent.header.darkLogoUrl || "",
        });
      }
    });
    return () => {
      active = false;
    };
  }, [initialContent]);

  // Refresh public settings on client for secondary pages that lack SSR initialContent
  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    fetch("/api/public/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        if (data.preferences) {
          setPreferences(sanitizePreferences(data.preferences));
        }
        if (data.header) {
          setCmsHeader({
            logoUrl: data.header.logoUrl || "/logo.jpg",
            darkLogoUrl: data.header.darkLogoUrl || "",
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Theme state (hydrates safely from localStorage or admin default)
  const [theme, setThemeState] = useState(() => {
    const def = preferences.defaultTheme;
    return def === "dark" ? "dark" : "light";
  });

  const [language, setLanguageState] = useState(() =>
    sanitizeLanguage(preferences.defaultLanguage, "en")
  );

  const [currency, setCurrencyState] = useState(() =>
    sanitizeCurrency(preferences.defaultCurrency, "USD")
  );

  // Hydrate persisted user choices on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (preferences.allowDarkMode && (storedTheme === "dark" || storedTheme === "light")) {
          setThemeState(storedTheme);
        } else if (preferences.defaultTheme === "system") {
          const prefersDark =
            window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
          setThemeState(prefersDark ? "dark" : "light");
        } else {
          setThemeState(preferences.defaultTheme === "dark" ? "dark" : "light");
        }

        const storedLang = window.localStorage.getItem(LANG_STORAGE_KEY);
        if (
          preferences.allowLanguageSwitch &&
          storedLang &&
          preferences.enabledLanguages.includes(storedLang)
        ) {
          setLanguageState(storedLang);
        } else {
          setLanguageState(preferences.defaultLanguage);
        }

        const storedCurr = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
        if (
          preferences.allowCurrencySwitch &&
          storedCurr &&
          preferences.enabledCurrencies.includes(storedCurr.toUpperCase())
        ) {
          setCurrencyState(storedCurr.toUpperCase());
        } else {
          setCurrencyState(preferences.defaultCurrency);
        }
      } catch {
        // Ignore storage errors
      }
    });
    return () => {
      active = false;
    };
  }, [preferences]);

  const effectiveTheme = preferences.allowDarkMode
    ? theme
    : preferences.defaultTheme === "dark"
      ? "dark"
      : "light";

  const isDark = effectiveTheme === "dark";
  const isRtl = isRtlLanguage(language);

  // Keep <html> attributes synchronized
  useEffect(() => {
    if (typeof document === "undefined") return;
    const html = document.documentElement;
    html.setAttribute("data-theme", effectiveTheme);
    html.setAttribute("lang", language);
    html.setAttribute("dir", isRtl ? "rtl" : "ltr");
    html.style.colorScheme = effectiveTheme;
  }, [effectiveTheme, language, isRtl]);

  const setTheme = useCallback(
    (nextTheme) => {
      if (!preferences.allowDarkMode) return;
      const safe = nextTheme === "dark" ? "dark" : "light";
      setThemeState(safe);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, safe);
      } catch {}
    },
    [preferences.allowDarkMode]
  );

  const toggleTheme = useCallback(() => {
    setTheme(isDark ? "light" : "dark");
  }, [isDark, setTheme]);

  const setLanguage = useCallback(
    (nextLang) => {
      const safe = sanitizeLanguage(nextLang, preferences.defaultLanguage);
      if (!preferences.enabledLanguages.includes(safe)) return;
      setLanguageState(safe);
      try {
        window.localStorage.setItem(LANG_STORAGE_KEY, safe);
      } catch {}
    },
    [preferences.defaultLanguage, preferences.enabledLanguages]
  );

  const setCurrency = useCallback(
    (nextCurrency) => {
      const safe = sanitizeCurrency(nextCurrency, preferences.defaultCurrency);
      if (!preferences.enabledCurrencies.includes(safe)) return;
      setCurrencyState(safe);
      try {
        window.localStorage.setItem(CURRENCY_STORAGE_KEY, safe);
      } catch {}
    },
    [preferences.defaultCurrency, preferences.enabledCurrencies]
  );

  const t = useMemo(() => createTranslator(language), [language]);

  const tLabel = useCallback(
    (text) => translateLabel(text, language),
    [language]
  );

  const formatUsd = useCallback(
    (usdInput, opts = {}) =>
      convertAndFormatUsd(usdInput, currency, preferences.currencyRates, opts),
    [currency, preferences.currencyRates]
  );

  const formatWholesaleUsd = useCallback(
    (usdInput, opts = {}) =>
      convertWholesaleUsd(usdInput, currency, preferences.currencyRates, opts),
    [currency, preferences.currencyRates]
  );

  const convertUsd = useCallback(
    (usdInput) => convertUsdAmount(usdInput, currency, preferences.currencyRates),
    [currency, preferences.currencyRates]
  );

  const activeLogoUrl = useCallback(
    (fallbackLightLogo = "") => {
      const lightUrl = fallbackLightLogo || cmsHeader.logoUrl || "/logo.jpg";
      if (isDark && cmsHeader.darkLogoUrl) {
        return cmsHeader.darkLogoUrl;
      }
      return lightUrl;
    },
    [isDark, cmsHeader.logoUrl, cmsHeader.darkLogoUrl]
  );

  const value = useMemo(
    () => ({
      preferences,
      theme: effectiveTheme,
      isDark,
      setTheme,
      toggleTheme,
      language,
      setLanguage,
      isRtl,
      t,
      tLabel,
      currency,
      setCurrency,
      currencyRates: preferences.currencyRates,
      convertUsd,
      formatUsd,
      formatWholesaleUsd,
      cmsHeader,
      activeLogoUrl,
    }),
    [
      preferences,
      effectiveTheme,
      isDark,
      setTheme,
      toggleTheme,
      language,
      setLanguage,
      isRtl,
      t,
      tLabel,
      currency,
      setCurrency,
      convertUsd,
      formatUsd,
      formatWholesaleUsd,
      cmsHeader,
      activeLogoUrl,
    ]
  );

  return (
    <StorefrontContext.Provider value={value}>
      {children}
    </StorefrontContext.Provider>
  );
}

const FALLBACK_T = createTranslator("en");

export function useStorefront() {
  const ctx = useContext(StorefrontContext);
  if (ctx) return ctx;
  return {
    preferences: DEFAULT_PREFERENCES,
    theme: "light",
    isDark: false,
    setTheme: () => {},
    toggleTheme: () => {},
    language: "en",
    setLanguage: () => {},
    isRtl: false,
    t: FALLBACK_T,
    tLabel: (txt) => txt || "",
    currency: "USD",
    setCurrency: () => {},
    currencyRates: DEFAULT_PREFERENCES.currencyRates,
    convertUsd: (val) => convertUsdAmount(val, "USD"),
    formatUsd: (val, opts) => convertAndFormatUsd(val, "USD", DEFAULT_PREFERENCES.currencyRates, opts),
    formatWholesaleUsd: (val, opts) =>
      convertWholesaleUsd(val, "USD", DEFAULT_PREFERENCES.currencyRates, opts),
    cmsHeader: { logoUrl: "/logo.jpg", darkLogoUrl: "" },
    activeLogoUrl: (fallback) => fallback || "/logo.jpg",
  };
}
