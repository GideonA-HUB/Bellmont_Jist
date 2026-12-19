import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import api from "../../api/client";
import SnakeLoader, { Skeleton } from "../../components/common/SnakeLoader";
import { useClock } from "../../hooks/useClock";
import { usePageMeta } from "../../hooks/usePageMeta";
import { formatMoney, formatWhen } from "../../utils/format";

type Summary = {
  available_balance: string;
  monthly_income: string;
  monthly_outgoing: string;
  transaction_limit: string;
  pending_transactions: number;
  transaction_volume: string;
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
  ["/app/transfers/local", "Send Money", "Move funds locally"],
  ["/app/deposits", "Deposit Funds", "Request a verified deposit"],
  ["/app/cards", "Apply for a Card", "Virtual or physical request"],
  ["/app/transactions", "View Transactions", "Search your history"],
  ["/app/transfers/international", "International Transfer", "Prepare a wire"],
  ["/app/loans", "Request a Loan", "Submit an application"],
  ["/app/support", "Contact Support", "Open a ticket"],
];

export default function DashboardPage() {
  usePageMeta("Dashboard", "Your Bellmont Trust Bank account overview.");
  const clock = useClock();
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
          api.get("/api/v1/transactions/", { params: { page_size: 6 } }),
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

  const cards = useMemo(() => {
    if (!summary) return [];
    return [
      ["Current Balance", summary.available_balance, "Available funds"],
      ["Monthly Income", summary.monthly_income, "Incoming this month"],
      ["Monthly Outgoing", summary.monthly_outgoing, "Outgoing this month"],
      ["Transaction Limit", summary.transaction_limit, "Per transaction"],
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
    <>
      <div className="grid-4">
        {cards.map(([label, value, hint]) => (
          <article className="card summary-card" key={label}>
            <span className="muted">{label}</span>
            <strong>{formatMoney(value, summary.currency, label === "Current Balance" && hidden)}</strong>
            <small className="muted">{hint}</small>
          </article>
        ))}
      </div>

      <div className="grid-2">
        <section className="overview">
          <p>{clock.greeting}, {name}</p>
          <h2 style={{ margin: "4px 0" }}>{clock.timeLabel}</h2>
          <p>{clock.dateLabel}</p>
          <div className="balance-row">
            <strong style={{ fontSize: "2rem" }}>{formatMoney(summary.available_balance, summary.currency, hidden)}</strong>
            <button className="btn btn-light" type="button" onClick={() => setHidden((value) => !value)}>
              {hidden ? "Show" : "Hide"}
            </button>
          </div>
          <p>Account {hidden ? "••••••••" : summary.account_number} · {summary.status}</p>
          <div className="hero-actions">
            <Link className="btn btn-light" to="/app/transactions">Transactions</Link>
            <Link className="btn btn-navy" to="/app/deposits">Top up</Link>
          </div>
        </section>
        <section className="card" style={{ padding: 22 }}>
          <h3>Account Statistics</h3>
          <p>Transaction Limit: <strong>{formatMoney(summary.transaction_limit, summary.currency)}</strong></p>
          <p>Pending Transactions: <strong>{summary.pending_transactions}</strong></p>
          <p>Transaction Volume: <strong>{formatMoney(summary.transaction_volume, summary.currency)}</strong></p>
          <p className="notice">Figures come from the sandbox ledger. Pending items are excluded from completed volume.</p>
        </section>
      </div>

      <section>
        <h2>What would you like to do today?</h2>
        <div className="quick-grid">
          {actions.map(([to, title, copy]) => (
            <Link className="card quick-card" to={to} key={to}>
              <span className="icon-badge">→</span>
              <strong>{title}</strong>
              <span className="muted">{copy}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="card" style={{ padding: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
          <h3>Recent Transactions</h3>
          <Link to="/app/transactions">View All</Link>
        </div>
        {transactions.length === 0 ? (
          <div className="empty">
            <h3>No transactions yet.</h3>
            <p>Your transaction history will appear here.</p>
            <Link className="btn btn-primary" to="/app/deposits">Make a deposit</Link>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((item) => (
                  <tr key={item.id}>
                    <td><Link to={`/app/transactions/${item.id}`}>{item.reference}</Link></td>
                    <td>{item.type.replaceAll("_", " ")}</td>
                    <td>{item.description}</td>
                    <td>{item.direction === "debit" ? "-" : "+"}{formatMoney(item.amount, item.currency)}</td>
                    <td>{formatWhen(item.created_at, clock.timeZone)}</td>
                    <td><span className={`status ${item.status}`}>{item.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <span style={{ display: "none" }}><SnakeLoader /></span>
    </>
  );
}
