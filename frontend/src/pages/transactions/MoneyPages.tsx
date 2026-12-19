import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import api, { apiMessage } from "../../api/client";
import { SelectInput, TextInput } from "../../components/forms/Fields";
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

  useEffect(() => {
    api.get("/api/v1/transactions/", { params: { search, type, status, page } }).then((response) => {
      setItems(response.data.results || []);
      setCount(response.data.count || 0);
    });
  }, [search, type, status, page]);

  return (
    <section className="card" style={{ padding: 18 }}>
      <h1>Transactions</h1>
      <div className="grid-3">
        <TextInput label="Search" value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} />
        <SelectInput label="Type" value={type} onChange={(event) => setType(event.target.value)}>
          <option value="">All types</option>
          {["deposit", "withdrawal", "local_transfer", "international_transfer", "card", "fee", "refund", "adjustment"].map((item) => <option key={item}>{item}</option>)}
        </SelectInput>
        <SelectInput label="Status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All statuses</option>
          {["pending", "completed", "failed", "reversed", "cancelled"].map((item) => <option key={item}>{item}</option>)}
        </SelectInput>
      </div>
      {items.length === 0 ? (
        <div className="empty"><h2>No transactions yet.</h2><p>Your transaction history will appear here.</p></div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Reference</th><th>Type</th><th>Description</th><th>Amount</th><th>Date</th><th>Status</th></tr></thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td><Link to={`/app/transactions/${item.id}`}>{item.reference}</Link></td>
                  <td>{item.type}</td>
                  <td>{item.description}</td>
                  <td>{formatMoney(item.amount, item.currency)}</td>
                  <td>{formatWhen(item.created_at)}</td>
                  <td><span className={`status ${item.status}`}>{item.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button className="btn btn-ghost" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
        <button className="btn btn-ghost" disabled={page * 20 >= count} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </section>
  );
}

export function TransactionDetailPage() {
  const { id } = useParams();
  const [item, setItem] = useState<Txn | null>(null);
  usePageMeta("Transaction details", "Review a Bellmont transaction receipt.");
  useEffect(() => {
    api.get(`/api/v1/transactions/${id}/receipt/`).then((response) => setItem(response.data));
  }, [id]);
  if (!item) return <p>Loading receipt…</p>;
  return (
    <section className="card" style={{ padding: 22 }}>
      <h1>Receipt {item.reference}</h1>
      <p className="notice">Sandbox receipt. This is not a live settlement record.</p>
      <p>Type: {item.type}</p>
      <p>Amount: {formatMoney(item.amount, item.currency)}</p>
      <p>Fee: {formatMoney(item.fee, item.currency)}</p>
      <p>Status: {item.status}</p>
      <p>Counterparty: {item.counterparty_name || "—"}</p>
      <p>Date: {formatWhen(item.created_at)}</p>
      <button className="btn btn-primary" onClick={() => window.print()}>Download / print receipt</button>
    </section>
  );
}

export function LocalTransferPage() {
  usePageMeta("Local Transfer", "Send a local transfer from your Bellmont account.");
  const [banks, setBanks] = useState<{ code: string; name: string }[]>([]);
  const [quote, setQuote] = useState<Record<string, string> | null>(null);
  const [status, setStatus] = useState("");
  const [form, setForm] = useState({ beneficiary_name: "", bank_code: "BTB", account_number: "", amount: "", description: "", pin: "", currency: "USD" });

  useEffect(() => {
    api.get("/api/v1/reference/").then((response) => setBanks(response.data.banks || []));
  }, []);

  async function review(event: FormEvent) {
    event.preventDefault();
    const response = await api.post("/api/v1/transfers/local/quote/", form);
    setQuote(response.data);
    setStatus("");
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
    <section className="card" style={{ padding: 22 }}>
      <h1>Local Transfer</h1>
      <form className="auth-form" onSubmit={review}>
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
      {quote ? (
        <div className="notice" style={{ marginTop: 16 }}>
          <p>Recipient: {form.beneficiary_name}</p>
          <p>Amount: {quote.amount} {quote.currency}</p>
          <p>Charges: {quote.fee}</p>
          <p>Total debit: {quote.total_debit}</p>
          <button className="btn btn-navy" onClick={() => void confirm()}>Confirm transfer</button>
        </div>
      ) : null}
      {status ? <p>{status}</p> : null}
    </section>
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
    const response = await api.post("/api/v1/transfers/international/quote/", form);
    setQuote(response.data);
  }

  async function confirm() {
    try {
      const response = await api.post("/api/v1/transfers/international/", form, { headers: { "Idempotency-Key": crypto.randomUUID() } });
      setStatus(response.data.detail);
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }

  return (
    <section className="card" style={{ padding: 22 }}>
      <h1>International Wire</h1>
      <p className="notice">Cross-currency wires stay unavailable until a verified exchange-rate provider is configured. Submitted wires remain pending until an authorized confirmation.</p>
      <form className="auth-form" onSubmit={review}>
        {Object.entries({
          beneficiary_name: "Beneficiary name",
          beneficiary_country: "Beneficiary country",
          beneficiary_address: "Beneficiary address",
          bank_name: "Bank name",
          bank_address: "Bank address",
          iban_or_account: "Account number or IBAN",
          swift_bic: "SWIFT/BIC",
          amount: "Amount",
          payout_currency: "Currency",
          purpose: "Transfer purpose",
          pin: "Transaction PIN",
        }).map(([name, label]) => (
          <TextInput key={name} label={label} value={form[name as keyof typeof form]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} required />
        ))}
        <button className="btn btn-primary" type="submit">Review wire</button>
      </form>
      {quote ? (
        <div className="notice" style={{ marginTop: 16 }}>
          <p>{String(quote.notice)}</p>
          <p>Fee: {String(quote.fee)} · Total debit: {String(quote.total_debit)}</p>
          <button className="btn btn-navy" onClick={() => void confirm()}>Confirm wire</button>
        </div>
      ) : null}
      {status ? <p>{status}</p> : null}
    </section>
  );
}

export function TransferHistoryPage() {
  usePageMeta("Transfer History", "Review local and international transfers.");
  const [items, setItems] = useState<Record<string, string>[]>([]);
  useEffect(() => {
    api.get("/api/v1/transfers/history/").then((response) => setItems(response.data.results || []));
  }, []);
  return (
    <section className="card" style={{ padding: 18 }}>
      <h1>Transfer History</h1>
      {items.length === 0 ? <div className="empty"><h2>No transfers yet.</h2></div> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Reference</th><th>Kind</th><th>Beneficiary</th><th>Amount</th><th>Status</th></tr></thead>
            <tbody>
              {items.map((item) => (
                <tr key={`${item.kind}-${item.id}`}>
                  <td>{item.reference}</td><td>{item.kind}</td><td>{item.beneficiary_name}</td><td>{item.amount} {item.currency}</td><td>{item.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
