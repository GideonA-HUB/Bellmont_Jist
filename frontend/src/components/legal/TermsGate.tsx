import { useEffect, useState } from "react";
import api, { apiMessage } from "../../api/client";
import {
  SITE_TERMS_DOMAIN,
  SITE_TERMS_PREVIEW,
  SITE_TERMS_SECTIONS,
  SITE_TERMS_STORAGE_KEY,
  SITE_TERMS_VERSION,
} from "../../content/siteTerms";
import { useAuth } from "../../stores/auth";
import LanguageSwitcher from "../common/LanguageSwitcher";

function locallyAccepted() {
  return localStorage.getItem(SITE_TERMS_STORAGE_KEY) === SITE_TERMS_VERSION;
}

export default function TermsGate() {
  const user = useAuth((state) => state.user);
  const setUser = useAuth((state) => state.setUser);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [localOk, setLocalOk] = useState(locallyAccepted);
  const needsAccountAccept = Boolean(user && !user.site_terms_accepted);
  const open = !localOk || needsAccountAccept;

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open) return null;

  async function accept() {
    setBusy(true);
    setError("");
    try {
      localStorage.setItem(SITE_TERMS_STORAGE_KEY, SITE_TERMS_VERSION);
      setLocalOk(true);
      if (user) {
        const response = await api.post("/api/v1/auth/accept-terms/", { version: SITE_TERMS_VERSION });
        setUser(response.data.user);
      }
    } catch (err) {
      setError(apiMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="terms-overlay" role="dialog" aria-modal="true" aria-labelledby="terms-title">
      <div className="terms-lang">
        <LanguageSwitcher />
      </div>
      <div className="terms-card">
        <p className="eyebrow">Bellmont Trust Bank · {SITE_TERMS_DOMAIN}</p>
        <h1 id="terms-title">Terms and Conditions</h1>
        <p className="muted">Please read these terms before using the website and online banking.</p>
        <div className={`terms-body ${expanded ? "expanded" : ""}`}>
          <p>{SITE_TERMS_PREVIEW}</p>
          {expanded
            ? SITE_TERMS_SECTIONS.map((section) => (
                <section key={section.title}>
                  <h2>{section.title}</h2>
                  <p>{section.body}</p>
                </section>
              ))
            : null}
        </div>
        <button className="btn btn-ghost" type="button" onClick={() => setExpanded((value) => !value)}>
          {expanded ? "See less" : "See more"}
        </button>
        {needsAccountAccept ? <p className="notice">Online banking stays locked until you accept these terms.</p> : null}
        {error ? <p className="error">{error}</p> : null}
        <div className="terms-actions">
          <button className="btn btn-primary" type="button" disabled={busy} onClick={() => void accept()}>
            {busy ? "Saving acceptance…" : "Accept and proceed"}
          </button>
        </div>
      </div>
    </div>
  );
}
