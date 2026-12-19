import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import api, { apiErrors, apiMessage } from "../../api/client";
import { SelectInput, TextArea, TextInput } from "../../components/forms/Fields";
import { usePageMeta } from "../../hooks/usePageMeta";

type ContactDetails = {
  email: string;
  phone: string;
  address: string;
  hours: string;
};

const fallbackContact: ContactDetails = {
  email: "support@bellmonttrust.example",
  phone: "+1 202 555 0148",
  address: "100 Harbour Square, Suite 800",
  hours: "Monday to Friday, 08:00–18:00 local time",
};

function firstError(value?: string[] | string) {
  if (!value) return undefined;
  return Array.isArray(value) ? value[0] : value;
}

const topics = [
  ["Account opening", "Registration, email verification, and identity documents."],
  ["Online banking access", "Login trouble, password reset, and authenticator help."],
  ["Transfers and deposits", "Pending deposits, local transfers, and wire requests."],
  ["Cards and loans", "Applications, reviews, and questions about pending products."],
  ["Business banking interest", "Commercial accounts, users, and planned payroll services."],
  ["Security concern", "Lost access, unfamiliar activity, or a suspicious message."],
];

export function ContactPage() {
  usePageMeta("Contact Us", "Contact Bellmont Trust Bank support for account, payment, and security questions.");
  const [status, setStatus] = useState("");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[] | string>>({});
  const [contact, setContact] = useState<ContactDetails>(fallbackContact);

  useEffect(() => {
    api.get("/api/v1/content/").then((response) => {
      if (response.data.contact) setContact(response.data.contact);
    }).catch(() => undefined);
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const payload = Object.fromEntries(new FormData(formElement).entries());
    setSending(true);
    setStatus("");
    setFieldErrors({});
    try {
      const response = await api.post("/api/v1/content/contact/", payload);
      setSent(true);
      setStatus(response.data.detail);
      formElement.reset();
    } catch (error) {
      setSent(false);
      setStatus(apiMessage(error));
      setFieldErrors(apiErrors(error));
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <section className="page-hero">
        <div className="section page-hero-grid">
          <div>
            <p className="eyebrow">Contact</p>
            <h1>A support desk that stays with the question.</h1>
            <p className="lead">Send a message about account opening, online banking, transfers, cards, business interest, or a security concern. We reply to the email you provide. Please do not include passwords, PINs, or full identity numbers.</p>
            <div className="hero-actions">
              <a className="btn btn-primary" href="#contact-form">Send a message</a>
              <Link className="btn btn-ghost" to="/login">Open a portal ticket</Link>
            </div>
          </div>
          <img className="page-hero-photo" src="/images/contact-hero.jpg" alt="Friendly support team wearing headsets in a bright office" />
        </div>
      </section>

      <section className="section contact-methods-section">
        <div className="contact-methods">
          <article className="card feature">
            <p className="eyebrow">Email</p>
            <h3>{contact.email}</h3>
            <p className="muted">Best for documents, follow-up details, and questions that need a written reply.</p>
          </article>
          <article className="card feature">
            <p className="eyebrow">Phone</p>
            <h3>{contact.phone}</h3>
            <p className="muted">Call during published hours. Have your account email ready, never your password.</p>
          </article>
          <article className="card feature">
            <p className="eyebrow">Office</p>
            <h3>{contact.address}</h3>
            <p className="muted">Mailing and correspondence address for the sandbox support desk.</p>
          </article>
          <article className="card feature">
            <p className="eyebrow">Hours</p>
            <h3>{contact.hours}</h3>
            <p className="muted">Messages sent outside these hours are stored and reviewed when the desk opens.</p>
          </article>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="contact-layout">
          <div>
            <h2>Reach the right desk</h2>
            <p className="lead">Use the form for public questions. If you can already sign in, a support ticket keeps the conversation inside your portal.</p>
            <div className="grid-2 contact-topic-grid">
              {topics.map(([title, copy]) => (
                <article className="card feature" key={title}><h3>{title}</h3><p className="muted">{copy}</p></article>
              ))}
            </div>
            <img className="split-photo" src="/images/contact-team.jpg" alt="Support colleagues standing together in the office" />
            <div className="card feature contact-next">
              <h3>What happens after you send</h3>
              <ul className="check-list">
                <li>The message is stored for the support desk with the topic you chose.</li>
                <li>A reply goes to the email address on the form.</li>
                <li>If you already have a portal login, include that account email so the desk can match the request.</li>
                <li>Security concerns are reviewed with priority. Do not send codes, passwords, or card secrets.</li>
              </ul>
            </div>
          </div>
          <form id="contact-form" className="card contact-form" onSubmit={onSubmit}>
            <h2>Send a message</h2>
            <p className="muted">Required fields are marked by the form. Include the account email if you already have a portal login.</p>
            <TextInput label="Name" name="name" required autoComplete="name" error={firstError(fieldErrors.name)} />
            <TextInput label="Email" name="email" type="email" required autoComplete="email" error={firstError(fieldErrors.email)} />
            <TextInput label="Phone" name="phone" autoComplete="tel" error={firstError(fieldErrors.phone)} />
            <SelectInput label="Topic" name="subject" required defaultValue="Account opening" error={firstError(fieldErrors.subject)}>
              <option>Account opening</option>
              <option>Online banking access</option>
              <option>Transfers and deposits</option>
              <option>Cards and loans</option>
              <option>Business banking interest</option>
              <option>Security concern</option>
              <option>Other question</option>
            </SelectInput>
            <TextArea label="Message" name="message" required error={firstError(fieldErrors.message)} />
            <button className="btn btn-primary" type="submit" disabled={sending}>{sending ? "Sending..." : "Send message"}</button>
            {status ? <p className={`notice ${sent ? "success" : ""}`}>{status}</p> : null}
          </form>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <h2>Before you write</h2>
        <div className="grid-3">
          {[
            ["Keep secrets out of the form", "Do not include passwords, transaction PINs, authenticator codes, or full identity numbers."],
            ["Use a ticket if you can sign in", "A portal ticket stays attached to your account and is easier to follow than a public message."],
            ["Verify unexpected contact", "If someone claims to be from Bellmont and asks you to move money, stop and use this page instead."],
          ].map(([title, copy]) => (
            <article className="card feature" key={title}><h3>{title}</h3><p className="muted">{copy}</p></article>
          ))}
        </div>
      </section>
    </>
  );
}
