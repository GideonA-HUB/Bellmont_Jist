import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import api from "../../api/client";
import { Skeleton } from "../../components/common/SnakeLoader";
import { EmptyState, PageIntro, StatusPill } from "../../components/portal/PortalBits";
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
  ["/app/transfers/local", "Send money", "Local transfer with review and PIN"],
  ["/app/deposits", "Deposit funds", "Request a verified sandbox deposit"],
  ["/app/cards", "Cards", "Apply for or manage a card request"],
  ["/app/transactions", "Transactions", "Search credits, debits, and receipts"],
  ["/app/transfers/international", "International wire", "Prepare a wire instruction"],
  ["/app/loans", "Request a loan", "Submit an application for review"],
  ["/app/settings", "Settings and KYC", "Profile, uploads, and identity review"],
  ["/app/support", "Contact support", "Open or follow a ticket"],
];

export default function DashboardPage() {
  usePageMeta("Dashboard", "Your Bellmont Trust Bank account overview.");
  const clock = useClock();
  const user = useAuth((state) => state.user);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [transactions, setTransactions] = useState<Txn[]>([]);
  const [hidden, setHidden] = useState(true);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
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
        setName(profileRes.data.first_name);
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
      ["Available balance", summary.available_balance, "Ready to use"],
      ["Monthly income", summary.monthly_income, "Incoming this month"],
      ["Monthly outgoing", summary.monthly_outgoing, "Outgoing this month"],
      ["Transaction limit", summary.transaction_limit, "Per instruction"],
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

  return (
    <div className="portal-stack">
      <PageIntro
        eyebrow="Account overview"
        title={`${clock.greeting}, ${name || user?.first_name || "there"}`}
        copy={`${clock.dateLabel} · ${clock.timeLabel}. Review balances, recent activity, and the next task without leaving the overview.`}
        actions={<Link className="btn btn-primary" to="/app/transfers/local">Send money</Link>}
      />

      <section className="dash-hero">
        <div className="overview dash-balance">
          <p>Checking · {summary.currency}</p>
          <div className="balance-row">
            <strong>{formatMoney(summary.available_balance, summary.currency, hidden)}</strong>
            <button className="btn btn-light" type="button" onClick={() => setHidden((value) => !value)}>
              {hidden ? "Show" : "Hide"}
            </button>
          </div>
          <p>Account {hidden ? "••••••••" : summary.account_number} · {summary.status}</p>
          <div className="hero-actions">
            <Link className="btn btn-light" to="/app/transactions">Transactions</Link>
            <Link className="btn btn-navy" to="/app/deposits">Top up</Link>
            <Link className="btn btn-light" to="/app/transfers/history">Transfer history</Link>
          </div>
        </div>
        <aside className="card dash-side">
          <h2>Account snapshot</h2>
          <dl className="detail-list">
            <div><dt>Ledger balance</dt><dd>{formatMoney(summary.ledger_balance, summary.currency, hidden)}</dd></div>
            <div><dt>Held amount</dt><dd>{formatMoney(summary.held_balance, summary.currency)}</dd></div>
            <div><dt>Pending items</dt><dd>{summary.pending_transactions}</dd></div>
            <div><dt>Pending amount</dt><dd>{formatMoney(summary.pending_amount, summary.currency)}</dd></div>
            <div><dt>Completed volume</dt><dd>{formatMoney(summary.transaction_volume, summary.currency)}</dd></div>
            <div><dt>Completed count</dt><dd>{summary.completed_count}</dd></div>
          </dl>
          <p className="notice">Figures come from the sandbox ledger. Pending items stay out of completed volume.</p>
        </aside>
      </section>

      <div className="grid-4">
        {metrics.map(([label, value, hint]) => (
          <article className="card summary-card" key={label}>
            <span className="muted">{label}</span>
            <strong>{formatMoney(value, summary.currency, label === "Available balance" && hidden)}</strong>
            <small className="muted">{hint}</small>
          </article>
        ))}
      </div>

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

      <section>
        <div className="panel-head">
          <h2>What would you like to do today?</h2>
        </div>
        <div className="quick-grid">
          {actions.map(([to, title, copy]) => (
            <Link className="card quick-card" to={to} key={to}>
              <span className="icon-badge">{title.slice(0, 1)}</span>
              <strong>{title}</strong>
              <span className="muted">{copy}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
