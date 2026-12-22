import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import api, { apiMessage } from "../../api/client";
import { SelectInput, TextArea, TextInput } from "../../components/forms/Fields";
import { EmptyState, PageIntro, StatusPill } from "../../components/portal/PortalBits";
import { usePageMeta } from "../../hooks/usePageMeta";
import { formatMoney, formatWhen } from "../../utils/format";

type Deposit = {
  id: string;
  reference: string;
  method: string;
  amount: string;
  currency: string;
  status: string;
  instructions: string;
  description?: string;
  created_at: string;
  verified_at?: string | null;
};

type Card = {
  id: string;
  card_type: string;
  status: string;
  last4: string | null;
  notice: string;
  created_at: string;
};

type CardApplication = {
  id: string;
  card_type: string;
  name_on_card: string;
  status: string;
  created_at: string;
};

type Loan = {
  id: string;
  loan_type: string;
  amount: string;
  currency: string;
  purpose: string;
  term_months: string;
  status: string;
  approved_rate: string | null;
  outstanding_principal: string;
  decision_notes: string;
  created_at: string;
};

export function DepositsPage() {
  usePageMeta("Deposits", "Request and track Bellmont deposits.");
  const [items, setItems] = useState<Deposit[]>([]);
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
      const response = await api.post("/api/v1/deposits/", { amount: form.get("amount"), method: form.get("method"), description: form.get("description") || "" });
      setStatus(`Deposit ${response.data.reference} created. Balance is unchanged until verification.`);
      await load();
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }
  return (
    <div className="portal-stack">
      <PageIntro eyebrow="Funding" title="Deposit funds" copy="Create a deposit request, follow the instructions, and track verification. Available balance changes only after review." />
      <section className="split-panel deposit-split">
        <form className="card portal-panel deposit-form" onSubmit={onSubmit}>
          <h2>New deposit request</h2>
          <p className="notice">A deposit does not increase your available balance until it is verified.</p>
          <TextInput label="Amount" name="amount" required />
          <TextInput label="Description" name="description" />
          <SelectInput label="Method" name="method" defaultValue="bank_transfer">
            <option value="bank_transfer">Bank transfer</option>
            <option value="other">Other approved method</option>
          </SelectInput>
          <button className="btn btn-primary" type="submit">Create deposit request</button>
          {status ? <p>{status}</p> : null}
        </form>
        <div className="card portal-panel deposit-history">
          <div className="panel-head">
            <h2>Deposit history</h2>
            {items.length > 0 ? <span className="muted">{items.length} {items.length === 1 ? "deposit" : "deposits"}</span> : null}
          </div>
          {items.length === 0 ? <EmptyState title="No deposits yet." copy="Submitted deposit requests and their instructions will appear here." /> : <div className="history-scroll">{items.map((item) => (
            <article className="history-card" key={item.id}>
              <div className="panel-head">
                <strong>{item.reference}</strong>
                <StatusPill value={item.status} />
              </div>
              <p>{formatMoney(item.amount, item.currency)} · {item.method.replaceAll("_", " ")}</p>
              {item.description ? <p>{item.description}</p> : null}
              <small className="muted">Created {formatWhen(item.created_at)}{item.verified_at ? ` · Verified ${formatWhen(item.verified_at)}` : ""}</small>
              <details className="history-details">
                <summary>Funding instructions</summary>
                <pre className="instructions">{item.instructions}</pre>
              </details>
            </article>
          ))}</div>}
        </div>
      </section>
    </div>
  );
}

export function CardsPage() {
  usePageMeta("Cards", "Apply for and manage Bellmont cards.");
  const [data, setData] = useState<{ cards: Card[]; applications: CardApplication[] }>({ cards: [], applications: [] });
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
      const cardForm = event.currentTarget;
      await api.post("/api/v1/cards/apply/", { card_type: form.get("card_type"), name_on_card: form.get("name_on_card") });
      setStatus("Card application submitted.");
      cardForm.reset();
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
    <div className="portal-stack">
      <PageIntro eyebrow="Cards" title="Cards" copy="Apply for a virtual or physical card, then follow each application. Live card numbers are not issued or stored." />
      <section className="split-panel">
        <form className="card portal-panel" onSubmit={apply}>
          <h2>Apply for a card</h2>
          <SelectInput label="Card type" name="card_type" defaultValue="virtual"><option value="virtual">Virtual</option><option value="physical">Physical</option></SelectInput>
          <TextInput label="Name on card" name="name_on_card" required />
          <button className="btn btn-primary" type="submit">Apply for Card</button>
          {status ? <p>{status}</p> : null}
        </form>
        <div className="portal-stack">
          {data.cards.length === 0 && data.applications.length === 0 ? (
            <div className="card portal-panel"><EmptyState title="No cards yet." copy="Submit an application to start a card request." /></div>
          ) : null}
          {data.cards.map((card) => (
            <article className="overview card-face" key={card.id}>
              <p>Bellmont Trust Bank</p>
              <h3>{card.card_type} card</h3>
              <p>{card.last4 ? `•••• ${card.last4}` : "Card number pending issuer"}</p>
              <StatusPill value={card.status} />
              <p>{card.notice}</p>
              <div className="hero-actions">
                <button className="btn btn-light" type="button" onClick={() => void act(card.id, "freeze")}>Freeze</button>
                <button className="btn btn-light" type="button" onClick={() => void act(card.id, "unfreeze")}>Unfreeze</button>
                <button className="btn btn-navy" type="button" onClick={() => void act(card.id, "block")}>Block</button>
              </div>
            </article>
          ))}
          {data.applications.map((item) => (
            <article className="card portal-panel" key={item.id}>
              <div className="panel-head">
                <strong>{item.card_type} · {item.name_on_card}</strong>
                <StatusPill value={item.status} />
              </div>
              <p className="muted">{formatWhen(item.created_at)}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function LoansPage({ history = false }: { history?: boolean }) {
  usePageMeta(history ? "Loan History" : "Loan Request", "Manage Bellmont loan applications.");
  const [items, setItems] = useState<Loan[]>([]);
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
      const loanForm = event.currentTarget;
      await api.post("/api/v1/loans/", form);
      setStatus("Loan request submitted for review.");
      loanForm.reset();
      await load();
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }
  const historyPanel = (
    <div className="card portal-panel">
      <div className="panel-head">
        <h2>Loan history</h2>
        {history ? <Link to="/app/loans">New request</Link> : null}
      </div>
      {items.length === 0 ? <EmptyState title="No loan applications yet." copy="Submitted loan requests and review decisions will appear here." /> : items.map((item) => (
        <article className="history-card" key={item.id}>
          <div className="panel-head">
            <strong>{item.loan_type}</strong>
            <StatusPill value={item.status} />
          </div>
          <p>{formatMoney(item.amount, item.currency)} · {item.term_months} months</p>
          <p>{item.purpose}</p>
          <small className="muted">{formatWhen(item.created_at)}</small>
          {item.approved_rate ? <p>Approved rate: {item.approved_rate}</p> : null}
          {item.decision_notes ? <p>{item.decision_notes}</p> : null}
        </article>
      ))}
    </div>
  );
  return (
    <div className="portal-stack">
      <PageIntro
        eyebrow="Lending"
        title={history ? "Loan history" : "Loan request"}
        copy={history ? "Review every application, decision note, and recorded status for this account." : "Submit a loan application for review. Identity approval is required before a request can be sent."}
      />
      {history ? historyPanel : (
        <section className="split-panel">
          <form className="card portal-panel" onSubmit={onSubmit}>
            <h2>Application</h2>
            <SelectInput label="Loan type" name="loan_type" defaultValue="personal">
              {["personal", "auto", "home", "education", "business"].map((item) => <option key={item} value={item}>{item}</option>)}
            </SelectInput>
            <TextInput label="Requested amount" name="amount" required />
            <TextInput label="Preferred repayment period (months)" name="term_months" required />
            <TextArea label="Loan purpose" name="purpose" required />
            <button className="btn btn-primary" type="submit">Submit application</button>
            {status ? <p>{status}</p> : null}
          </form>
          {historyPanel}
        </section>
      )}
    </div>
  );
}

export function formatDepositWhen(value: string) {
  return formatWhen(value);
}
