import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import api from "../api/client";
import BrandLogo from "../components/common/BrandLogo";
import { useClock } from "../hooks/useClock";
import { useAuth } from "../stores/auth";
import { useAssets } from "../stores/assets";
import { formatMoney } from "../utils/format";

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
  const navigate = useNavigate();
  const loadAssets = useAssets((state) => state.load);
  const [open, setOpen] = useState(false);
  const [balance, setBalance] = useState("0.00");
  const [currency, setCurrency] = useState("USD");
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    void loadAssets();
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
  }, [loadAssets]);

  const initials = `${user?.first_name?.[0] || ""}${user?.last_name?.[0] || ""}`.toUpperCase();

  return (
    <div className="app-shell">
      <button className={`drawer-backdrop ${open ? "show" : ""}`} aria-label="Close menu" onClick={() => setOpen(false)} />
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <BrandLogo variant="light" />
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
          <button className="btn btn-ghost mobile-only" onClick={() => setOpen(true)} aria-label="Open navigation">Menu</button>
          <div>
            <strong>{clock.dateLabel}</strong>
            <div className="muted">{clock.timeLabel} · {clock.timeZone}</div>
          </div>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <NavLink to="/app" className="btn btn-ghost">{formatMoney(balance, currency)}</NavLink>
            <NavLink to="/app/notifications" aria-label="Notifications">🔔 {unread || ""}</NavLink>
            <NavLink to="/app/settings" className="avatar" aria-label="Profile">{initials}</NavLink>
          </div>
        </header>
        <div className="content">
          {!user?.email_verified ? <div className="notice">Verify your email before moving money. Check your inbox or resend verification from Settings.</div> : null}
          {user?.kyc_status !== "verified" ? <div className="notice">Identity verification is {user?.kyc_status}. Transfers and loans stay locked until compliance approves your documents.</div> : null}
          <Outlet />
        </div>
      </div>
    </div>
  );
}
