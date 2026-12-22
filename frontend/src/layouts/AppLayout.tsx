import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { ArrowRight, Bell, ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import api from "../api/client";
import BrandLogo from "../components/common/BrandLogo";
import LanguageSwitcher from "../components/common/LanguageSwitcher";
import { useClock } from "../hooks/useClock";
import { useAuth } from "../stores/auth";
import { useAssets } from "../stores/assets";
import { formatMoney, setActiveTimeZone } from "../utils/format";

const groups = [
  {
    title: "MAIN MENU",
    items: [
      ["/app", "Dashboard"],
      ["/app/transactions", "Transactions"],
      ["/app/cards", "Cards"],
    ],
  },
  {
    title: "TRANSFERS",
    items: [
      ["/app/transfers/local", "Local Transfer"],
      ["/app/transfers/international", "International Wire"],
      ["/app/transfers/history", "Transfer History"],
    ],
  },
  {
    title: "SERVICES",
    items: [
      ["/app/deposits", "Deposit"],
      ["/app/loans", "Loan Request"],
      ["/app/loans/history", "Loan History"],
    ],
  },
  {
    title: "ACCOUNT",
    items: [
      ["/app/settings", "Settings"],
      ["/app/security", "Security"],
      ["/app/support", "Support Tickets"],
      ["/app/notifications", "Notifications"],
    ],
  },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const clock = useClock(user?.timezone || undefined);
  // Every date shown in the portal follows the same zone as this clock.
  setActiveTimeZone(clock.timeZone);
  const navigate = useNavigate();
  const loadAssets = useAssets((state) => state.load);
  const [open, setOpen] = useState(false);
  const [balance, setBalance] = useState("0.00");
  const [currency, setCurrency] = useState("USD");
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    void loadAssets();
    if (!user?.site_terms_accepted) return;
    async function load() {
      const [summary, notes] = await Promise.all([
        api.get("/api/v1/accounts/summary/"),
        api.get("/api/v1/notifications/", { params: { unread: true } }),
      ]);
      setBalance(summary.data.available_balance);
      setCurrency(summary.data.currency);
      setUnread(notes.data.unread_count || 0);
    }
    void load().catch(() => undefined);
  }, [loadAssets, user?.site_terms_accepted]);

  const initials = `${user?.first_name?.[0] || ""}${user?.last_name?.[0] || ""}`.toUpperCase();

  return (
    <div className="app-shell">
      <button className={`drawer-backdrop ${open ? "show" : ""}`} aria-label="Close menu" onClick={() => setOpen(false)} />
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <Link className="sidebar-brand" to="/" aria-label="Bellmont Trust Bank homepage" onClick={() => setOpen(false)}>
          <BrandLogo variant="light" />
        </Link>
        <div className="profile-card">
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            {user?.profile_image ? <img className="avatar" src={user.profile_image} alt="" /> : <div className="avatar">{initials}</div>}
            <div>
              <strong>{user?.first_name} {user?.last_name}</strong>
              <div style={{ color: "#9fc0d6", fontSize: "0.82rem" }}>{user?.customer_number}</div>
              <div style={{ color: "#9fc0d6", fontSize: "0.78rem" }}>KYC: {user?.kyc_status}</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <NavLink className="btn btn-light" to="/app/settings">Profile</NavLink>
            <button
              className="btn btn-ghost"
              style={{ color: "white", borderColor: "rgba(255,255,255,0.2)" }}
              onClick={async () => {
                await logout();
                navigate("/login");
              }}
            >
              Logout
            </button>
          </div>
        </div>
        {groups.map((group) => (
          <div className="side-group" key={group.title}>
            <p>{group.title}</p>
            {group.items.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === "/app"} className={({ isActive }) => `side-link ${isActive ? "active" : ""}`} onClick={() => setOpen(false)}>
                {label}
              </NavLink>
            ))}
          </div>
        ))}
      </aside>
      <div>
        <header className="topbar">
          <button className="btn btn-ghost mobile-only topbar-menu" onClick={() => setOpen(true)} aria-label="Open navigation">Menu</button>
          <div className="topbar-date">
            <strong translate="no">{clock.dateLabel}</strong>
            <div className="muted" translate="no">{clock.timeLabel} · {clock.timeZone}</div>
          </div>
          <div className="topbar-actions">
            <LanguageSwitcher />
            <NavLink to="/app" className="btn btn-ghost topbar-balance" translate="no">{formatMoney(balance, currency)}</NavLink>
            <NavLink to="/app/notifications" className="topbar-bell" aria-label="Notifications">
              <Bell size={18} />
              {unread ? <span>{unread}</span> : null}
            </NavLink>
            <NavLink to="/app/settings" className="avatar" aria-label="Profile">{initials}</NavLink>
          </div>
        </header>
        <div className="content">
          {!user?.site_terms_accepted ? (
            <div className="card empty">
              <h2>Online banking is locked</h2>
              <p>Accept the website terms for bellmonttrustbank.com to continue.</p>
            </div>
          ) : (
          <>
          {user?.kyc_status !== "verified" ? (
            <KycBanner status={user?.kyc_status || "unverified"} />
          ) : null}
          <Outlet />
          </>
          )}
        </div>
      </div>
    </div>
  );
}

function KycBanner({ status }: { status: string }) {
  const pending = status === "pending";
  const rejected = status === "rejected";
  const Icon = pending ? ShieldQuestion : rejected ? ShieldAlert : ShieldCheck;
  const title = pending ? "Identity review in progress" : rejected ? "Identity documents need attention" : "Verify your identity";
  const copy = pending
    ? "Your documents are with compliance. Transfers and loans stay locked until the review is approved."
    : rejected
      ? "The last submission was not approved. Upload a clear identity record so compliance can review it again."
      : "Complete the detailed KYC form so compliance can review your documents and unlock transfers and loans.";
  return (
    <section className={`kyc-banner ${status}`}>
      <div className="kyc-banner-icon"><Icon size={22} /></div>
      <div className="kyc-banner-copy">
        <p className="kyc-banner-kicker">Identity verification</p>
        <div className="kyc-banner-title">
          <strong>{title}</strong>
          <span className={`status ${status}`}>{status.replaceAll("_", " ")}</span>
        </div>
        <p>{copy}</p>
      </div>
      <NavLink className="btn btn-primary" to="/app/settings#kyc">
        {pending ? "View KYC" : "Complete KYC"}
        <ArrowRight size={16} />
      </NavLink>
    </section>
  );
}
