import { DEFAULT_LANGUAGE, LANGUAGES, isSupported } from "./languages";

/**
 * Whole-site translation using Google's free Website Translator.
 *
 * The widget script is only loaded after a visitor picks a language other than
 * English, so English visitors never contact a third-party service. The widget
 * itself is hidden; our own switcher drives it.
 */

const STORAGE_KEY = "btb_language";
const COOKIE_NAME = "googtrans";
const HOST_ID = "google_translate_element";
const SCRIPT_URL = "https://translate.google.com/translate_a/element.js";
const CALLBACK = "__btbTranslateReady";

type GoogleTranslateApi = {
  translate: {
    TranslateElement: new (
      options: { pageLanguage: string; includedLanguages: string; autoDisplay: boolean; layout?: unknown },
      elementId: string,
    ) => unknown;
  };
};

type TranslateWindow = Window & {
  google?: GoogleTranslateApi;
  [CALLBACK]?: () => void;
};

let widgetPromise: Promise<void> | null = null;

function cookieDomains() {
  const host = window.location.hostname;
  const domains = [""];
  if (host && host !== "localhost" && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    domains.push(`; domain=${host}`, `; domain=.${host}`);
  }
  return domains;
}

function writeCookie(code: string) {
  for (const domain of cookieDomains()) {
    document.cookie = `${COOKIE_NAME}=/${DEFAULT_LANGUAGE}/${code}; path=/${domain}`;
  }
}

function clearCookie() {
  for (const domain of cookieDomains()) {
    document.cookie = `${COOKIE_NAME}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
  }
}

function readCookie(): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${COOKIE_NAME}=([^;]*)`));
  if (!match) return null;
  const parts = decodeURIComponent(match[1]).split("/");
  const code = parts[parts.length - 1];
  return isSupported(code) && code !== DEFAULT_LANGUAGE ? code : null;
}

function storedLanguage(): string | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return isSupported(value) && value !== DEFAULT_LANGUAGE ? value : null;
  } catch {
    return null;
  }
}

function remember(code: string) {
  try {
    if (code === DEFAULT_LANGUAGE) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, code);
  } catch {
    /* storage unavailable: the cookie still carries the choice */
  }
}

/** The language the visitor has chosen, English by default. */
export function getLanguage(): string {
  return readCookie() ?? storedLanguage() ?? DEFAULT_LANGUAGE;
}

function waitFor<T>(find: () => T | null | undefined, timeout: number): Promise<T | null> {
  return new Promise((resolve) => {
    const start = Date.now();
    const tick = () => {
      const value = find();
      if (value) resolve(value);
      else if (Date.now() - start >= timeout) resolve(null);
      else window.setTimeout(tick, 100);
    };
    tick();
  });
}

function findCombo() {
  return document.querySelector<HTMLSelectElement>("select.goog-te-combo");
}

function loadWidget(): Promise<void> {
  if (widgetPromise) return widgetPromise;
  widgetPromise = new Promise<void>((resolve, reject) => {
    const target = window as TranslateWindow;
    let host = document.getElementById(HOST_ID);
    if (!host) {
      host = document.createElement("div");
      host.id = HOST_ID;
      host.setAttribute("aria-hidden", "true");
      document.body.appendChild(host);
    }
    target[CALLBACK] = () => {
      const api = target.google?.translate;
      if (!api) {
        reject(new Error("Translator unavailable"));
        return;
      }
      new api.TranslateElement(
        {
          pageLanguage: DEFAULT_LANGUAGE,
          includedLanguages: LANGUAGES.filter((item) => item.code !== DEFAULT_LANGUAGE).map((item) => item.code).join(","),
          autoDisplay: false,
        },
        HOST_ID,
      );
      void waitFor(findCombo, 10000).then((combo) => (combo ? resolve() : reject(new Error("Translator did not start"))));
    };
    const script = document.createElement("script");
    script.src = `${SCRIPT_URL}?cb=${CALLBACK}`;
    script.async = true;
    script.onerror = () => reject(new Error("Translator could not be loaded"));
    document.head.appendChild(script);
  }).catch((error) => {
    widgetPromise = null;
    throw error;
  });
  return widgetPromise;
}

/** Wait until the page reports that translation has been applied. */
export function waitUntilTranslated(timeout = 12000) {
  return waitFor(() => document.documentElement.className.includes("translated-") || null, timeout).then(Boolean);
}

/** Restore the visitor's saved language on load. */
export function initTranslation() {
  const code = readCookie() ?? storedLanguage();
  if (!code) return;
  writeCookie(code);
  void loadWidget().catch(() => undefined);
}

/**
 * Switch the whole site to the chosen language.
 * Choosing English restores the original page with a clean reload.
 */
export async function setLanguage(code: string) {
  if (!isSupported(code)) return;
  const wasTranslated = getLanguage() !== DEFAULT_LANGUAGE || document.documentElement.className.includes("translated-");
  remember(code);

  if (code === DEFAULT_LANGUAGE) {
    clearCookie();
    if (wasTranslated) window.location.reload();
    return;
  }

  writeCookie(code);
  await loadWidget();
  const combo = findCombo();
  if (!combo) {
    window.location.reload();
    return;
  }
  combo.value = code;
  combo.dispatchEvent(new Event("change"));
}
