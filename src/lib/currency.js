// src/lib/currency.js

export const SUPPORTED_CURRENCIES = [
  { code: "USD", symbol: "$", label: "USD", name: "US Dollar" },
  { code: "EUR", symbol: "€", label: "EUR", name: "Euro" },
  { code: "GBP", symbol: "£", label: "GBP", name: "British Pound" },
  { code: "AED", symbol: "AED ", label: "AED", name: "UAE Dirham" },
];

export const CURRENCY_CODES = SUPPORTED_CURRENCIES.map((c) => c.code);

export const DEFAULT_CURRENCY_RATES = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  AED: 3.67,
};

export const LANGUAGE_CODES = ["en", "fr", "ar", "es", "de"];

export const DEFAULT_PREFERENCES = {
  defaultTheme: "light", // "light" | "dark" | "system"
  allowDarkMode: true,
  defaultLanguage: "en",
  enabledLanguages: ["en", "fr", "ar", "es", "de"],
  allowLanguageSwitch: true,
  defaultCurrency: "USD",
  enabledCurrencies: ["USD", "EUR", "GBP", "AED"],
  allowCurrencySwitch: true,
  currencyRates: { ...DEFAULT_CURRENCY_RATES },
};

export function sanitizeCurrency(code, fallback = "USD") {
  const upper = String(code || "").trim().toUpperCase();
  if (CURRENCY_CODES.includes(upper)) return upper;
  return CURRENCY_CODES.includes(fallback) ? fallback : "USD";
}

export function sanitizeLanguage(code, fallback = "en") {
  const lower = String(code || "").trim().toLowerCase();
  if (LANGUAGE_CODES.includes(lower)) return lower;
  return LANGUAGE_CODES.includes(fallback) ? fallback : "en";
}

export function sanitizePreferences(raw) {
  const src = raw && typeof raw === "object" ? raw : {};

  const defaultTheme = ["light", "dark", "system"].includes(src.defaultTheme)
    ? src.defaultTheme
    : DEFAULT_PREFERENCES.defaultTheme;

  const allowDarkMode =
    typeof src.allowDarkMode === "boolean"
      ? src.allowDarkMode
      : DEFAULT_PREFERENCES.allowDarkMode;

  const rawLangs = Array.isArray(src.enabledLanguages)
    ? src.enabledLanguages.map((l) => String(l || "").toLowerCase()).filter((l) => LANGUAGE_CODES.includes(l))
    : DEFAULT_PREFERENCES.enabledLanguages;
  const enabledLanguages = Array.from(new Set(rawLangs.length ? rawLangs : ["en"]));

  let defaultLanguage = sanitizeLanguage(src.defaultLanguage, "en");
  if (!enabledLanguages.includes(defaultLanguage)) {
    enabledLanguages.unshift(defaultLanguage);
  }

  const allowLanguageSwitch =
    typeof src.allowLanguageSwitch === "boolean"
      ? src.allowLanguageSwitch
      : DEFAULT_PREFERENCES.allowLanguageSwitch;

  const rawCurrencies = Array.isArray(src.enabledCurrencies)
    ? src.enabledCurrencies.map((c) => String(c || "").toUpperCase()).filter((c) => CURRENCY_CODES.includes(c))
    : DEFAULT_PREFERENCES.enabledCurrencies;
  const enabledCurrencies = Array.from(new Set(rawCurrencies.length ? rawCurrencies : ["USD"]));

  let defaultCurrency = sanitizeCurrency(src.defaultCurrency, "USD");
  if (!enabledCurrencies.includes(defaultCurrency)) {
    enabledCurrencies.unshift(defaultCurrency);
  }

  const allowCurrencySwitch =
    typeof src.allowCurrencySwitch === "boolean"
      ? src.allowCurrencySwitch
      : DEFAULT_PREFERENCES.allowCurrencySwitch;

  const rawRates = src.currencyRates && typeof src.currencyRates === "object" ? src.currencyRates : {};
  const currencyRates = { USD: 1 };
  for (const code of CURRENCY_CODES) {
    if (code === "USD") {
      currencyRates.USD = 1;
      continue;
    }
    const parsed = Number(rawRates[code]);
    currencyRates[code] =
      Number.isFinite(parsed) && parsed > 0 && parsed < 10000
        ? Math.round(parsed * 10000) / 10000
        : DEFAULT_CURRENCY_RATES[code];
  }

  return {
    defaultTheme,
    allowDarkMode,
    defaultLanguage,
    enabledLanguages,
    allowLanguageSwitch,
    defaultCurrency,
    enabledCurrencies,
    allowCurrencySwitch,
    currencyRates,
  };
}

export function getCurrencyMeta(code) {
  const safe = sanitizeCurrency(code);
  return SUPPORTED_CURRENCIES.find((c) => c.code === safe) || SUPPORTED_CURRENCIES[0];
}

export function parsePriceNumber(input) {
  if (typeof input === "number") {
    return Number.isFinite(input) && input >= 0 ? input : 0;
  }
  const str = String(input || "").replace(/[^0-9.]/g, "");
  const val = Number.parseFloat(str);
  return Number.isFinite(val) && val >= 0 ? val : 0;
}

export function getCurrencyRate(currency = "USD", rates = DEFAULT_CURRENCY_RATES) {
  const code = sanitizeCurrency(currency);
  if (code === "USD") return 1;
  const candidate = Number(rates?.[code]);
  if (Number.isFinite(candidate) && candidate > 0) return candidate;
  return DEFAULT_CURRENCY_RATES[code] || 1;
}

export function convertUsdAmount(usdInput, currency = "USD", rates = DEFAULT_CURRENCY_RATES) {
  const base = parsePriceNumber(usdInput);
  const rate = getCurrencyRate(currency, rates);
  return Math.round(base * rate * 100) / 100;
}

export function formatCurrencyAmount(amount, currency = "USD", opts = {}) {
  const meta = getCurrencyMeta(currency);
  const num = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const rounded = Math.round(num * 100) / 100;
  const isWhole = Math.abs(rounded - Math.round(rounded)) < 0.005;
  const formattedNumber =
    opts.alwaysDecimals || !isWhole
      ? rounded.toFixed(2)
      : String(Math.round(rounded));

  if (meta.code === "AED") {
    return `AED ${formattedNumber}`;
  }
  return `${meta.symbol}${formattedNumber}`;
}

export function convertAndFormatUsd(usdInput, currency = "USD", rates = DEFAULT_CURRENCY_RATES, opts = {}) {
  const converted = convertUsdAmount(usdInput, currency, rates);
  return formatCurrencyAmount(converted, currency, opts);
}

export function convertWholesaleUsd(usdInput, currency = "USD", rates = DEFAULT_CURRENCY_RATES, opts = {}) {
  const base = parsePriceNumber(usdInput) * 0.5;
  const rate = getCurrencyRate(currency, rates);
  const converted = Math.round(base * rate * 100) / 100;
  return formatCurrencyAmount(converted, currency, opts);
}
