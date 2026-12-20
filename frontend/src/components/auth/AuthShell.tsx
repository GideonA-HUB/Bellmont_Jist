import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import BrandLogo from "../common/BrandLogo";
import LanguageSwitcher from "../common/LanguageSwitcher";

type AuthShellProps = {
  image: string;
  alt: string;
  eyebrow: string;
  title: string;
  copy: string;
  children: ReactNode;
};

export default function AuthShell({ image, alt, eyebrow, title, copy, children }: AuthShellProps) {
  return (
    <div className="auth-shell">
      <aside className="auth-art">
        <img className="auth-photo" src={image} alt={alt} />
        <div className="auth-art-overlay" />
        <Link className="auth-art-brand" to="/" aria-label="Bellmont Trust Bank homepage">
          <BrandLogo variant="light" />
        </Link>
        <div className="auth-art-copy">
          <p className="eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p>{copy}</p>
        </div>
      </aside>
      <section className="auth-panel">
        <div className="auth-toolbar">
          <Link className="btn btn-ghost auth-home" to="/">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
            Homepage
          </Link>
          <div className="auth-toolbar-end">
            <LanguageSwitcher />
            <Link className="auth-help" to="/contact">Need help?</Link>
          </div>
        </div>
        <div className="auth-form-card">{children}</div>
      </section>
    </div>
  );
}
