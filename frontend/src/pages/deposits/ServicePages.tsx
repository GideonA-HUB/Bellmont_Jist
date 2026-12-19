import { useEffect, useState, type FormEvent } from "react";
import api, { apiMessage } from "../../api/client";
import { SelectInput, TextArea, TextInput } from "../../components/forms/Fields";
import { usePageMeta } from "../../hooks/usePageMeta";
import { formatMoney, formatWhen } from "../../utils/format";

export function DepositsPage() {
  usePageMeta("Deposits", "Request and track Bellmont deposits.");
  const [items, setItems] = useState<Record<string, string>[]>([]);
  const [status, setStatus] = useState("");
  async function load() {
    const response = await api.get("/api/v1/deposits/");
    setItems(response.data.results || []);
  }
  useEffect(() => { void load(); }, []);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const response = await api.post("/api/v1/deposits/", { amount: form.get("amount"), method: form.get("method") });
      setStatus(`Deposit ${response.data.reference} created. Balance is unchanged until verification.`);
      await load();
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }
  return (
    <section className="grid-2">
      <form className="card" style={{ padding: 22 }} onSubmit={onSubmit}>
        <h1>Deposit Funds</h1>
        <p className="notice">A deposit does not increase your available balance until it is verified.</p>
        <TextInput label="Amount" name="amount" required />
        <SelectInput label="Method" name="method" defaultValue="bank_transfer">
          <option value="bank_transfer">Bank transfer</option>
          <option value="other">Other approved method</option>
        </SelectInput>
        <button className="btn btn-primary" type="submit">Create deposit request</button>
        {status ? <p>{status}</p> : null}
      </form>
      <div className="card" style={{ padding: 22 }}>
        <h2>Deposit history</h2>
        {items.length === 0 ? <p>No deposits yet.</p> : items.map((item) => (
          <article key={item.id} style={{ marginBottom: 16 }}>
            <strong>{item.reference}</strong>
            <p>{formatMoney(item.amount, item.currency)} · {item.status}</p>
            <pre style={{ whiteSpace: "pre-wrap" }}>{item.instructions}</pre>
          </article>
        ))}
      </div>
    </section>
  );
}

export function CardsPage() {
  usePageMeta("Cards", "Apply for and manage Bellmont cards.");
  const [data, setData] = useState<{ cards: Record<string, string>[]; applications: Record<string, string>[] }>({ cards: [], applications: [] });
  const [status, setStatus] = useState("");
  async function load() {
    const response = await api.get("/api/v1/cards/");
    setData(response.data);
  }
  useEffect(() => { void load(); }, []);
  async function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api.post("/api/v1/cards/apply/", { card_type: form.get("card_type"), name_on_card: form.get("name_on_card") });
      setStatus("Card application submitted.");
      await load();
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }
  async function act(id: string, action: string) {
    try {
      const response = await api.post(`/api/v1/cards/${id}/${action}/`);
      setStatus(response.data.detail || `Card ${action} completed.`);
      await load();
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }
  return (
    <section className="grid-2">
      <form className="card" style={{ padding: 22 }} onSubmit={apply}>
        <h1>Cards</h1>
        <SelectInput label="Card type" name="card_type" defaultValue="virtual"><option value="virtual">Virtual</option><option value="physical">Physical</option></SelectInput>
        <TextInput label="Name on card" name="name_on_card" required />
        <button className="btn btn-primary" type="submit">Apply for Card</button>
        {status ? <p>{status}</p> : null}
      </form>
      <div className="grid-2">
        {data.cards.map((card) => (
          <article className="overview" key={card.id}>
            <p>Bellmont Trust Bank</p>
            <h3>{card.card_type} card</h3>
            <p>{card.last4 ? `•••• ${card.last4}` : "Card number pending issuer"}</p>
            <p>{card.status}</p>
            <p>{card.notice}</p>
            <div className="hero-actions">
              <button className="btn btn-light" onClick={() => void act(card.id, "freeze")}>Freeze</button>
              <button className="btn btn-light" onClick={() => void act(card.id, "unfreeze")}>Unfreeze</button>
              <button className="btn btn-navy" onClick={() => void act(card.id, "block")}>Block</button>
            </div>
          </article>
        ))}
        {data.applications.map((item) => <article className="card feature" key={item.id}><strong>{item.card_type}</strong><p>{item.status}</p></article>)}
      </div>
    </section>
  );
}

export function LoansPage({ history = false }: { history?: boolean }) {
  usePageMeta(history ? "Loan History" : "Loan Request", "Manage Bellmont loan applications.");
  const [items, setItems] = useState<Record<string, string>[]>([]);
  const [status, setStatus] = useState("");
  async function load() {
    const response = await api.get("/api/v1/loans/");
    setItems(response.data.results || []);
  }
  useEffect(() => { void load(); }, []);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await api.post("/api/v1/loans/", form);
      setStatus("Loan request submitted for review.");
      await load();
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }
  return (
    <section className="grid-2">
      {!history ? (
        <form className="card" style={{ padding: 22 }} onSubmit={onSubmit}>
          <h1>Loan Request</h1>
          <SelectInput label="Loan type" name="loan_type" defaultValue="personal">
            {["personal", "auto", "home", "education", "business"].map((item) => <option key={item}>{item}</option>)}
          </SelectInput>
          <TextInput label="Requested amount" name="amount" required />
          <TextInput label="Preferred repayment period (months)" name="term_months" required />
          <TextArea label="Loan purpose" name="purpose" required />
          <button className="btn btn-primary" type="submit">Submit application</button>
          {status ? <p>{status}</p> : null}
        </form>
      ) : null}
      <div className="card" style={{ padding: 22 }}>
        <h2>Loan History</h2>
        {items.length === 0 ? <p>No loan applications yet.</p> : items.map((item) => (
          <article key={item.id}><strong>{item.loan_type}</strong><p>{item.amount} {item.currency} · {item.status}</p><p>{item.purpose}</p></article>
        ))}
      </div>
    </section>
  );
}

export function formatDepositWhen(value: string) {
  return formatWhen(value);
}
