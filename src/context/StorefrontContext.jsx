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
import {
  DEFAULT_BRAND_NAME,
  DEFAULT_BRAND_NAME_COMPACT,
  DEFAULT_LOGO_URL,
  sanitizeBranding,
  replaceBrandText,
} from "@/lib/branding";

const StorefrontContext = createContext(null);

const THEME_STORAGE_KEY = "hbs_theme";
const LANG_STORAGE_KEY = "hbs_lang";
const CURRENCY_STORAGE_KEY = "hbs_currency";

export function StorefrontProvider({ children, initialContent = null }) {
  const [cmsHeader, setCmsHeader] = useState(() =>
    sanitizeBranding(initialContent?.header)
  );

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
        setCmsHeader(sanitizeBranding(initialContent.header));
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
          setCmsHeader(sanitizeBranding(data.header));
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

  // Always prefer CMS-configured logos over hardcoded fallback paths so Admin logo edits apply site-wide
  const activeLogoUrl = useCallback(
    (fallbackLightLogo = "") => {
      const hasCustomLight = cmsHeader.logoUrl && cmsHeader.logoUrl !== DEFAULT_LOGO_URL;
      const lightUrl = hasCustomLight
        ? cmsHeader.logoUrl
        : fallbackLightLogo || cmsHeader.logoUrl || DEFAULT_LOGO_URL;
      if (isDark && cmsHeader.darkLogoUrl) {
        return cmsHeader.darkLogoUrl;
      }
      return lightUrl;
    },
    [isDark, cmsHeader.logoUrl, cmsHeader.darkLogoUrl]
  );

  const replaceBrand = useCallback(
    (text) => replaceBrandText(text, cmsHeader),
    [cmsHeader]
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
      brandName: cmsHeader.brandFullName || DEFAULT_BRAND_NAME,
      brandNameCompact: cmsHeader.brandCompactName || DEFAULT_BRAND_NAME_COMPACT,
      replaceBrand,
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
      replaceBrand,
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
    cmsHeader: sanitizeBranding(null),
    brandName: DEFAULT_BRAND_NAME,
    brandNameCompact: DEFAULT_BRAND_NAME_COMPACT,
    replaceBrand: (txt) => txt || "",
    activeLogoUrl: (fallback) => fallback || DEFAULT_LOGO_URL,
  };
}
