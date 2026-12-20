import { useEffect, useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import BrandLogo from "../components/common/BrandLogo";
import LanguageSwitcher from "../components/common/LanguageSwitcher";
import { useAssets } from "../stores/assets";

const links = [
  ["/", "Home"],
  ["/about", "About Us"],
  ["/personal", "Personal Banking"],
  ["/business", "Business Banking"],
  ["/services", "Services"],
  ["/security", "Security"],
  ["/contact", "Contact Us"],
];

export default function PublicLayout() {
  const [open, setOpen] = useState(false);
  const load = useAssets((state) => state.load);
  const assets = useAssets((state) => state.assets);

  useEffect(() => {
    void load();
    const favicon = assets.favicon?.url;
    if (favicon) {
      let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
      link.href = favicon;
    }
  }, [load, assets.favicon?.url]);

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="nav-inner">
          <Link to="/" aria-label="Bellmont Trust Bank home">
            <BrandLogo />
          </Link>
          <nav className={`nav-links ${open ? "open" : ""}`} aria-label="Primary">
            {links.map(([to, label]) => (
              <NavLink key={to} to={to} onClick={() => setOpen(false)} end={to === "/"}>
                {label}
              </NavLink>
            ))}
            <Link className="btn btn-ghost" to="/login" onClick={() => setOpen(false)}>Login</Link>
            <Link className="btn btn-primary" to="/register" onClick={() => setOpen(false)}>Open an Account</Link>
          </nav>
          <div className="nav-tools">
            <LanguageSwitcher />
            <button className="menu-toggle" aria-expanded={open} aria-label="Open menu" onClick={() => setOpen((value) => !value)}>
              ☰
            </button>
          </div>
        </div>
      </header>
      <main id="main">
        <Outlet />
      </main>
      <footer className="footer">
        <div className="footer-inner footer-grid">
          <div>
            <BrandLogo variant="light" />
            <p>Banking that moves with you. This platform currently operates as a secure sandbox.</p>
          </div>
          <div>
            <strong>Banking</strong>
            <p><Link to="/personal">Personal</Link></p>
            <p><Link to="/business">Business</Link></p>
            <p><Link to="/services">Services</Link></p>
          </div>
          <div>
            <strong>Company</strong>
            <p><Link to="/about">About</Link></p>
            <p><Link to="/security">Security</Link></p>
            <p><Link to="/contact">Contact</Link></p>
          </div>
          <div>
            <strong>Access</strong>
            <p><Link to="/login">Online banking</Link></p>
            <p><Link to="/register">Open an account</Link></p>
          </div>
        </div>
        <div className="footer-inner" style={{ marginTop: 24 }}>
          <small>© {new Date().getFullYear()} Bellmont Trust Bank. Sandbox environment. Not a live deposit-taking service.</small>
        </div>
      </footer>
    </>
  );
}
