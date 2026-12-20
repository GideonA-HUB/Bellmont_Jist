import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Globe2, Search } from "lucide-react";
import { DEFAULT_LANGUAGE, LANGUAGES, findLanguage } from "../../i18n/languages";
import { getLanguage, setLanguage, waitUntilTranslated } from "../../i18n/translate";

type Props = {
  /** "solid" for light backgrounds, "glass" for dark or photo backgrounds. */
  tone?: "solid" | "glass";
  /** Which edge of the button the menu lines up with. */
  align?: "left" | "right";
  className?: string;
};

export default function LanguageSwitcher({ tone = "solid", align = "right", className = "" }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [current, setCurrent] = useState(getLanguage);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const panelId = useId();
  const active = findLanguage(current);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent | TouchEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer);
    document.addEventListener("keydown", onKey);
    const focus = window.setTimeout(() => search.current?.focus(), 30);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
      document.removeEventListener("keydown", onKey);
      window.clearTimeout(focus);
    };
  }, [open]);

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return LANGUAGES;
    return LANGUAGES.filter(
      (item) => item.name.toLowerCase().includes(term) || item.native.toLowerCase().includes(term) || item.code.toLowerCase() === term,
    );
  }, [query]);

  async function choose(code: string) {
    if (busy) return;
    if (code === current) {
      setOpen(false);
      return;
    }
    setError("");
    setBusy(true);
    try {
      await setLanguage(code);
      setCurrent(code);
      if (code !== DEFAULT_LANGUAGE) {
        const done = await waitUntilTranslated();
        if (!done) setError("The page is still translating. It will update in a moment.");
        else setOpen(false);
      }
    } catch {
      setError("The translation service could not be reached. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`lang-switch ${tone} ${align} ${className}`} ref={root} translate="no">
      <button
        className="lang-trigger"
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Language: ${active.name}. Change language`}
        onClick={() => setOpen((value) => !value)}
      >
        <Globe2 size={17} aria-hidden="true" />
        <span className="lang-trigger-label">{active.badge}</span>
        <ChevronDown size={14} aria-hidden="true" className={open ? "flip" : ""} />
      </button>
      {open ? (
        <div className="lang-panel" id={panelId} role="dialog" aria-label="Choose your language">
          <div className="lang-panel-head">
            <strong>Choose your language</strong>
            <span>The whole website will be translated.</span>
          </div>
          <label className="lang-search">
            <Search size={16} aria-hidden="true" />
            <input
              ref={search}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search languages"
              aria-label="Search languages"
              autoComplete="off"
            />
          </label>
          <ul className="lang-list">
            {results.map((item) => (
              <li key={item.code}>
                <button
                  type="button"
                  className={`lang-option ${item.code === current ? "selected" : ""}`}
                  aria-pressed={item.code === current}
                  disabled={busy}
                  onClick={() => void choose(item.code)}
                >
                  <span className="lang-badge">{item.badge}</span>
                  <span className="lang-names">
                    <strong>{item.native}</strong>
                    <small>{item.name}</small>
                  </span>
                  {item.code === current ? <Check size={16} aria-hidden="true" /> : null}
                </button>
              </li>
            ))}
            {results.length === 0 ? <li className="lang-empty">No language matches “{query}”.</li> : null}
          </ul>
          {busy ? <p className="lang-status" role="status">Translating the page…</p> : null}
          {error ? <p className="lang-status error" role="alert">{error}</p> : null}
          <p className="lang-credit">Translations are provided by Google Translate and may not be exact.</p>
        </div>
      ) : null}
    </div>
  );
}
