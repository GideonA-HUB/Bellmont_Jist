import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import api, { apiMessage } from "../../api/client";
import { SelectInput, TextInput } from "../../components/forms/Fields";
import { EmptyState, PageIntro, StatusPill } from "../../components/portal/PortalBits";
import { usePageMeta } from "../../hooks/usePageMeta";
import { formatMoney, formatWhen } from "../../utils/format";

type Txn = {
  id: number;
  reference: string;
  type: string;
  description: string;
  amount: string;
  fee: string;
  currency: string;
  direction: string;
  status: string;
  created_at: string;
  posted_at?: string | null;
  counterparty_name?: string;
  account_number?: string;
};

export function TransactionsPage() {
  usePageMeta("Transactions", "Search and filter your Bellmont transactions.");
  const [items, setItems] = useState<Txn[]>([]);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.get("/api/v1/transactions/", { params: { search, type, status, page } }).then((response) => {
      setItems(response.data.results || []);
      setCount(response.data.count || 0);
    }).finally(() => setLoading(false));
  }, [search, type, status, page]);

  return (
    <div className="portal-stack">
      <PageIntro
        eyebrow="Activity"
        title="Transactions"
        copy="Search the BTB ledger by reference, type, or status, then open a receipt for the full record."
      />
      <section className="card portal-panel">
        <div className="grid-3">
          <TextInput label="Search" value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} />
          <SelectInput label="Type" value={type} onChange={(event) => { setPage(1); setType(event.target.value); }}>
            <option value="">All types</option>
            {["deposit", "withdrawal", "local_transfer", "international_transfer", "card", "fee", "refund", "adjustment"].map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
          </SelectInput>
          <SelectInput label="Status" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}>
            <option value="">All statuses</option>
            {["pending", "completed", "failed", "reversed", "cancelled"].map((item) => <option key={item} value={item}>{item}</option>)}
          </SelectInput>
        </div>
        {loading ? <p className="muted">Loading transactions…</p> : items.length === 0 ? (
          <EmptyState title="No transactions yet." copy="Your transaction history will appear here." action={<Link className="btn btn-primary" to="/app/deposits">Make a deposit</Link>} />
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Reference</th><th>Type</th><th>Description</th><th>Amount</th><th>Date</th><th>Status</th></tr></thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td data-label="Reference"><Link to={`/app/transactions/${item.id}`}>{item.reference}</Link></td>
                    <td data-label="Type">{item.type.replaceAll("_", " ")}</td>
                    <td data-label="Description">{item.description}</td>
                    <td data-label="Amount" className={item.direction === "debit" ? "debit" : "credit"}>{item.direction === "debit" ? "-" : "+"}{formatMoney(item.amount, item.currency)}</td>
                    <td data-label="Date">{formatWhen(item.posted_at || item.created_at)}</td>
                    <td data-label="Status"><StatusPill value={item.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="pager">
          <button className="btn btn-ghost" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span className="muted">Page {page}</span>
          <button className="btn btn-ghost" disabled={page * 20 >= count} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </section>
    </div>
  );
}

export function TransactionDetailPage() {
  const { id } = useParams();
  const [item, setItem] = useState<Txn | null>(null);
  const [error, setError] = useState("");
  usePageMeta("Transaction details", "Review a Bellmont transaction receipt.");
  useEffect(() => {
    api.get(`/api/v1/transactions/${id}/receipt/`).then((response) => setItem(response.data)).catch((err) => setError(apiMessage(err)));
  }, [id]);
  if (error) return <div className="card empty"><h2>Receipt unavailable</h2><p>{error}</p></div>;
  if (!item) return <p>Loading receipt…</p>;
  return (
    <div className="portal-stack">
      <PageIntro eyebrow="Receipt" title={`Receipt ${item.reference}`} copy="BTB receipt for this account movement." actions={<Link className="btn btn-ghost" to="/app/transactions">Back to transactions</Link>} />
      <section className="card portal-panel receipt-card">
        <dl className="detail-list">
          <div><dt>Type</dt><dd>{item.type.replaceAll("_", " ")}</dd></div>
          <div><dt>Amount</dt><dd>{formatMoney(item.amount, item.currency)}</dd></div>
          <div><dt>Fee</dt><dd>{formatMoney(item.fee, item.currency)}</dd></div>
          <div><dt>Status</dt><dd><StatusPill value={item.status} /></dd></div>
          <div><dt>Counterparty</dt><dd>{item.counterparty_name || "—"}</dd></div>
          <div><dt>Date</dt><dd>{formatWhen(item.posted_at || item.created_at)}</dd></div>
        </dl>
        <button className="btn btn-primary" onClick={() => window.print()}>Download / print receipt</button>
      </section>
    </div>
  );
}

export function LocalTransferPage() {
  usePageMeta("Local Transfer", "Send a local transfer from your Bellmont account.");
  const [banks, setBanks] = useState<{ code: string; name: string }[]>([]);
  const [quote, setQuote] = useState<Record<string, string> | null>(null);
  const [status, setStatus] = useState("");
  const [form, setForm] = useState({ beneficiary_name: "", bank_code: "BTB", account_number: "", amount: "", description: "", pin: "", currency: "USD" });

  useEffect(() => {
    api.get("/api/v1/reference/").then((response) => setBanks(response.data.banks || [])).catch((error) => setStatus(apiMessage(error)));
  }, []);

  async function review(event: FormEvent) {
    event.preventDefault();
    try {
      const response = await api.post("/api/v1/transfers/local/quote/", form);
      setQuote(response.data);
      setStatus("");
    } catch (error) {
      setQuote(null);
      setStatus(apiMessage(error));
    }
  }

  async function confirm() {
    try {
      const response = await api.post("/api/v1/transfers/local/", form, { headers: { "Idempotency-Key": crypto.randomUUID() } });
      setStatus(response.data.detail);
      setQuote(null);
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }

  return (
    <div className="portal-stack">
      <PageIntro eyebrow="Transfers" title="Local transfer" copy="Send funds to a Bellmont Trust Bank or BTB clearing account. Review the quote, then confirm with your transaction PIN." />
      <section className="split-panel">
        <form className="card portal-panel" onSubmit={review}>
          <h2>Transfer details</h2>
          <TextInput label="Beneficiary name" value={form.beneficiary_name} onChange={(e) => setForm({ ...form, beneficiary_name: e.target.value })} required />
          <SelectInput label="Destination bank" value={form.bank_code} onChange={(e) => setForm({ ...form, bank_code: e.target.value })}>
            {banks.map((bank) => <option key={bank.code} value={bank.code}>{bank.name}</option>)}
          </SelectInput>
          <TextInput label="Account number" value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} required />
          <TextInput label="Amount" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
          <TextInput label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <TextInput label="Transaction PIN" value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value })} required />
          <button className="btn btn-primary" type="submit">Review transfer</button>
        </form>
        <aside className="card portal-panel">
          <h2>Before you send</h2>
          <p>Check the beneficiary name and account number. A confirmed transfer is recorded immediately and may remain pending until review.</p>
          <p>Identity approval is required before a local transfer can be submitted.</p>
          {quote ? (
            <div className="notice">
              <p>Recipient: {form.beneficiary_name}</p>
              <p>Amount: {quote.amount} {quote.currency}</p>
              <p>Charges: {quote.fee}</p>
              <p>Total debit: {quote.total_debit}</p>
              <button className="btn btn-navy" type="button" onClick={() => void confirm()}>Confirm transfer</button>
            </div>
          ) : <p className="muted">The quote will appear here after you review the transfer.</p>}
          {status ? <p>{status}</p> : null}
        </aside>
      </section>
    </div>
  );
}

export function InternationalTransferPage() {
  usePageMeta("International Wire", "Prepare an international wire.");
  const [status, setStatus] = useState("");
  const [quote, setQuote] = useState<Record<string, string | null> | null>(null);
  const [form, setForm] = useState({
    beneficiary_name: "", beneficiary_country: "", beneficiary_address: "", bank_name: "", bank_address: "",
    iban_or_account: "", swift_bic: "", amount: "", payout_currency: "USD", purpose: "", pin: "", description: "",
  });

  async function review(event: FormEvent) {
    event.preventDefault();
    try {
      const response = await api.post("/api/v1/transfers/international/quote/", form);
      setQuote(response.data);
      setStatus("");
    } catch (error) {
      setQuote(null);
      setStatus(apiMessage(error));
    }
  }

  async function confirm() {
    try {
      const response = await api.post("/api/v1/transfers/international/", form, { headers: { "Idempotency-Key": crypto.randomUUID() } });
      setStatus(response.data.detail);
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }

  const fields: [keyof typeof form, string][] = [
    ["beneficiary_name", "Beneficiary name"],
    ["beneficiary_country", "Beneficiary country"],
    ["beneficiary_address", "Beneficiary address"],
    ["bank_name", "Bank name"],
    ["bank_address", "Bank address"],
    ["iban_or_account", "Account number or IBAN"],
    ["swift_bic", "SWIFT/BIC"],
    ["amount", "Amount"],
    ["purpose", "Transfer purpose"],
    ["description", "Description"],
    ["pin", "Transaction PIN"],
  ];

  return (
    <div className="portal-stack">
      <PageIntro eyebrow="Transfers" title="International wire" copy="Prepare a wire instruction with beneficiary, bank, and purpose details. Submitted wires stay pending until authorised confirmation." />

      <section className="split-panel">
        <form className="card portal-panel" onSubmit={review}>
          <h2>Wire details</h2>
          <div className="grid-2">
            {fields.map(([name, label]) => (
              <TextInput key={name} label={label} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} required={name !== "description"} />
            ))}
            <SelectInput label="Payout currency" value={form.payout_currency} onChange={(e) => setForm({ ...form, payout_currency: e.target.value })}>
              <option value="USD">USD</option>
            </SelectInput>
          </div>
          <button className="btn btn-primary" type="submit">Review wire</button>
        </form>
        <aside className="card portal-panel">
          <h2>Wire review</h2>
          {quote ? (
            <div className="notice">
              <p>{String(quote.notice)}</p>
              <p>Fee: {String(quote.fee)} · Total debit: {String(quote.total_debit)}</p>
              <button className="btn btn-navy" type="button" onClick={() => void confirm()}>Confirm wire</button>
            </div>
          ) : <p className="muted">Review the wire to see charges and the confirmation step.</p>}
          {status ? <p>{status}</p> : null}
        </aside>
      </section>
    </div>
  );
}

export function TransferHistoryPage() {
  usePageMeta("Transfer History", "Review local and international transfers.");
  const [items, setItems] = useState<Record<string, string>[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    api.get("/api/v1/transfers/history/").then((response) => setItems(response.data.results || [])).catch((err) => setError(apiMessage(err)));
  }, []);
  return (
    <div className="portal-stack">
      <PageIntro eyebrow="Transfers" title="Transfer history" copy="Local transfers and international wires submitted from this account, with beneficiary, amount, and current status." actions={<Link className="btn btn-primary" to="/app/transfers/local">New local transfer</Link>} />
      <section className="card portal-panel">
        {error ? <p>{error}</p> : items.length === 0 ? (
          <EmptyState title="No transfers yet." copy="Completed and pending transfer instructions will appear here." action={<Link className="btn btn-primary" to="/app/transfers/local">Send money</Link>} />
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Reference</th><th>Kind</th><th>Beneficiary</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>
                {items.map((item) => (
                  <tr key={`${item.kind}-${item.id}`}>
                    <td data-label="Reference">{item.reference}</td>
                    <td data-label="Kind">{item.kind}</td>
                    <td data-label="Beneficiary">{item.beneficiary_name}</td>
                    <td data-label="Amount">{item.amount} {item.currency}</td>
                    <td data-label="Status"><StatusPill value={item.status} /></td>
                    <td data-label="Date">{item.created_at ? formatWhen(item.created_at) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
