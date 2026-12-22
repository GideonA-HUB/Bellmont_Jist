import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CreditCard,
  Eye,
  EyeOff,
  Gauge,
  Globe2,
  HandCoins,
  Landmark,
  LifeBuoy,
  ReceiptText,
  Send,
  Settings2,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import api from "../../api/client";
import { Skeleton } from "../../components/common/SnakeLoader";
import { EmptyState, StatusPill } from "../../components/portal/PortalBits";
import { useClock } from "../../hooks/useClock";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useAuth } from "../../stores/auth";
import { formatMoney, formatWhen } from "../../utils/format";

type Summary = {
  available_balance: string;
  ledger_balance: string;
  held_balance: string;
  monthly_income: string;
  monthly_outgoing: string;
  transaction_limit: string;
  pending_transactions: number;
  pending_amount: string;
  transaction_volume: string;
  completed_count: number;
  currency: string;
  account_number: string;
  status: string;
};

type Txn = {
  id: number;
  reference: string;
  type: string;
  description: string;
  amount: string;
  currency: string;
  direction: string;
  status: string;
  created_at: string;
};

const actions = [
  { to: "/app/transfers/local", title: "Send money", copy: "Local transfer with review and PIN", icon: Send, tone: "blue" },
  { to: "/app/deposits", title: "Deposit funds", copy: "Request and track a BTB deposit", icon: Landmark, tone: "green" },
  { to: "/app/cards", title: "Cards", copy: "Apply for or manage a card request", icon: CreditCard, tone: "navy" },
  { to: "/app/transactions", title: "Transactions", copy: "Search credits, debits, and receipts", icon: ReceiptText, tone: "sky" },
  { to: "/app/transfers/international", title: "International wire", copy: "Prepare a wire instruction", icon: Globe2, tone: "blue" },
  { to: "/app/loans", title: "Request a loan", copy: "Submit an application for review", icon: HandCoins, tone: "amber" },
  { to: "/app/settings", title: "Settings and KYC", copy: "Profile, uploads, and identity review", icon: Settings2, tone: "navy" },
  { to: "/app/support", title: "Contact support", copy: "Open or follow a ticket", icon: LifeBuoy, tone: "green" },
];

export default function DashboardPage() {
  usePageMeta("Dashboard", "Your Bellmont Trust Bank account overview.");
  const user = useAuth((state) => state.user);
  // Same zone as the top bar: the location chosen in Settings (falls back to the device zone).
  const clock = useClock(user?.timezone || undefined);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [transactions, setTransactions] = useState<Txn[]>([]);
  const [hidden, setHidden] = useState(true);
  const [loading, setLoading] = useState(true);
  const [fullName, setFullName] = useState("");
  const location = useLocation();

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [summaryRes, txnRes, profileRes] = await Promise.all([
          api.get("/api/v1/accounts/summary/", { params: { timezone: clock.timeZone } }),
          api.get("/api/v1/transactions/", { params: { page_size: 8 } }),
          api.get("/api/v1/customers/profile/"),
        ]);
        if (!active) return;
        setSummary(summaryRes.data);
        setTransactions(txnRes.data.results || []);
        setFullName([profileRes.data.first_name, profileRes.data.last_name].filter(Boolean).join(" "));
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [clock.timeZone, location.key]);

  const metrics = useMemo(() => {
    if (!summary) return [];
    return [
      { label: "Available balance", value: summary.available_balance, hint: "Ready to use", icon: Wallet, tone: "blue", hide: true, featured: true },
      { label: "Monthly income", value: summary.monthly_income, hint: "Incoming this month", icon: ArrowUpRight, tone: "green", hide: false, featured: false },
      { label: "Monthly outgoing", value: summary.monthly_outgoing, hint: "Outgoing this month", icon: ArrowDownRight, tone: "rose", hide: false, featured: false },
      { label: "Transaction limit", value: summary.transaction_limit, hint: "Per instruction", icon: Gauge, tone: "violet", hide: false, featured: false },
    ];
  }, [summary]);

  if (loading) {
    return (
      <div className="grid-4">
        <Skeleton height={132} />
        <Skeleton height={132} />
        <Skeleton height={132} />
        <Skeleton height={132} />
      </div>
    );
  }

  if (!summary) {
    return <div className="card empty"><h2>Account unavailable</h2><p>We could not load your account summary.</p></div>;
  }

  const initials = `${user?.first_name?.[0] || ""}${user?.last_name?.[0] || ""}`.toUpperCase();
  const stats = [
    { label: "Ledger balance", value: formatMoney(summary.ledger_balance, summary.currency, hidden), icon: Wallet, tone: "blue" },
    { label: "Held amount", value: formatMoney(summary.held_balance, summary.currency), icon: ShieldCheck, tone: "navy" },
    { label: "Transaction limit", value: formatMoney(summary.transaction_limit, summary.currency), icon: Gauge, tone: "violet" },
    { label: "Pending transactions", value: String(summary.pending_transactions), icon: ReceiptText, tone: "amber" },
    { label: "Pending amount", value: formatMoney(summary.pending_amount, summary.currency), icon: HandCoins, tone: "amber" },
    { label: "Transaction volume", value: formatMoney(summary.transaction_volume, summary.currency), icon: ArrowUpRight, tone: "green" },
  ];

  return (
    <div className="portal-stack">
      <div className="grid-4 metric-grid">
        {metrics.map((item) => {
          const Icon = item.icon;
          return (
            <article className={`card metric-card ${item.featured ? "featured" : ""}`} key={item.label}>
              <div className="metric-copy">
                <span className="muted">{item.label}</span>
                <strong translate="no">{formatMoney(item.value, summary.currency, item.hide && hidden)}</strong>
                <small>{item.hint}</small>
              </div>
              <span className={`metric-icon ${item.tone}`}><Icon size={18} /></span>
            </article>
          );
        })}
      </div>

      <section className="dash-hero">
        <div className="overview dash-balance">
          <div className="dash-balance-top">
            <div className="dash-identity">
              {user?.profile_image ? <img className="dash-avatar" src={user.profile_image} alt="" /> : <div className="dash-avatar">{initials}</div>}
              <div>
                <p>{clock.greeting}</p>
                <strong>{fullName || [user?.first_name, user?.last_name].filter(Boolean).join(" ")}</strong>
              </div>
            </div>
            <div className="dash-clock" translate="no">
              <strong>{clock.timeLabel}</strong>
              <span>{clock.dateLabel}</span>
            </div>
          </div>
          <p className="dash-balance-label">Available balance</p>
          <div className="balance-row">
            <strong translate="no">{formatMoney(summary.available_balance, summary.currency, hidden)}</strong>
            <button className="icon-toggle" type="button" onClick={() => setHidden((value) => !value)} aria-label={hidden ? "Show balance" : "Hide balance"}>
              {hidden ? <Eye size={18} /> : <EyeOff size={18} />}
            </button>
          </div>
          <div className="dash-flow">
            <div>
              <span><ArrowUpRight size={14} /> Income this month</span>
              <strong translate="no">{formatMoney(summary.monthly_income, summary.currency)}</strong>
            </div>
            <div>
              <span><ArrowDownRight size={14} /> Outgoing this month</span>
              <strong translate="no">{formatMoney(summary.monthly_outgoing, summary.currency)}</strong>
            </div>
          </div>
          <div className="dash-balance-foot">
            <div className="account-chip">
              <span className="account-chip-icon"><ShieldCheck size={18} /></span>
              <div>
                <small>Your account number</small>
                <strong translate="no">{hidden ? "••••••••••" : summary.account_number}</strong>
              </div>
              <span className={`status ${summary.status}`}>{summary.status}</span>
            </div>
            <div className="dash-hero-actions">
              <Link className="btn btn-light" to="/app/transactions"><ReceiptText size={16} /> Transactions</Link>
              <Link className="btn btn-navy" to="/app/deposits"><Landmark size={16} /> Top up</Link>
            </div>
          </div>
        </div>

        <aside className="card dash-side">
          <div className="dash-side-head">
            <h2>Account snapshot</h2>
          </div>
          <div className="stat-list">
            {stats.map((item) => {
              const Icon = item.icon;
              return (
                <div className="stat-row" key={item.label}>
                  <span className={`metric-icon ${item.tone}`}><Icon size={16} /></span>
                  <div className="stat-copy">
                    <span>{item.label}</span>
                    <strong translate="no">{item.value}</strong>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>
      </section>

      <section className="dash-actions">
        <div className="panel-head">
          <div>
            <h2>What would you like to do today?</h2>
            <p className="muted">Choose a task and continue from a dedicated page.</p>
          </div>
        </div>
        <div className="action-grid">
          {actions.map((item) => {
            const Icon = item.icon;
            return (
              <Link className="action-tile" to={item.to} key={item.to}>
                <span className={`metric-icon ${item.tone}`}><Icon size={20} /></span>
                <strong>{item.title}</strong>
                <span>{item.copy}</span>
                <em>Open <ArrowRight size={14} /></em>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="card portal-panel">
        <div className="panel-head">
          <div>
            <h2>Recent activity</h2>
            <p className="muted">Credits and debits from the current account, with a receipt on every reference.</p>
          </div>
          <Link to="/app/transactions">View all</Link>
        </div>
        {transactions.length === 0 ? (
          <EmptyState
            title="No transactions yet."
            copy="Your transaction history will appear here after a verified deposit or a completed transfer."
            action={<Link className="btn btn-primary" to="/app/deposits">Make a deposit</Link>}
          />
        ) : (
          <div className="activity-list">
            {transactions.map((item) => (
              <Link className="activity-row" to={`/app/transactions/${item.id}`} key={item.id}>
                <div>
                  <strong>{item.description || item.reference}</strong>
                  <small>{item.type.replaceAll("_", " ")} · {formatWhen(item.created_at, clock.timeZone)}</small>
                </div>
                <div className="activity-meta">
                  <strong className={item.direction === "debit" ? "debit" : "credit"}>
                    {item.direction === "debit" ? "-" : "+"}{formatMoney(item.amount, item.currency)}
                  </strong>
                  <StatusPill value={item.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
