import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/client";
import { usePageMeta } from "../../hooks/usePageMeta";

export default function HomePage() {
  usePageMeta("Banking That Moves With You", "Experience smarter, simpler, and more secure banking with Bellmont Trust Bank.");
  const [offset, setOffset] = useState(0);
  const [faqs, setFaqs] = useState<{ question: string; answer: string }[]>([]);

  useEffect(() => {
    const onScroll = () => setOffset(window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    api.get("/api/v1/content/").then((response) => setFaqs(response.data.faqs || [])).catch(() => undefined);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <section className="hero">
        <div className="parallax-orb orb-a" style={{ transform: `translateY(${offset * 0.18}px)` }} />
        <div className="parallax-orb orb-b" style={{ transform: `translateY(${offset * -0.12}px)` }} />
        <div className="section hero-copy">
          <p>Bellmont Trust Bank</p>
          <h1>Banking That Moves With You.</h1>
          <p>Experience smarter, simpler, and more secure banking with Bellmont Trust Bank. Manage your finances, make transactions, and stay in control of your money wherever life takes you.</p>
          <div className="hero-actions">
            <Link className="btn btn-light" to="/register">Open an Account</Link>
            <Link className="btn btn-ghost" style={{ color: "white", borderColor: "rgba(255,255,255,0.35)" }} to="/login">Online Banking Login</Link>
          </div>
          <div className="hero-panel">
            <strong>Private by design</strong>
            <p>Balances stay hidden until you choose to reveal them. Every money movement is recorded on an auditable ledger.</p>
          </div>
        </div>
      </section>

      <section className="section" id="about">
        <h2>About Bellmont Trust Bank</h2>
        <p className="lead">BTB is a digital bank experience built around clarity. Customers open an account, verify identity, and manage everyday banking from a calm, secure portal. This deployment is a sandbox while licensed payment integrations are configured.</p>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <h2>Why Choose BTB?</h2>
        <div className="grid-3">
          {[
            ["01", "Clear money movement", "Every credit and debit is posted through a double-entry ledger."],
            ["02", "Local time, everywhere", "Your dashboard clock follows the timezone of the device you are using."],
            ["03", "Human support", "Open a ticket, attach context, and follow the conversation until it is resolved."],
          ].map(([n, title, copy]) => (
            <article className="card feature" key={title}><div className="icon-badge">{n}</div><h3>{title}</h3><p className="muted">{copy}</p></article>
          ))}
        </div>
      </section>

      <section className="section" id="personal">
        <h2>Personal Banking</h2>
        <p className="lead">A personal checking account, transaction history, cards, deposits, and transfers in one place.</p>
        <Link className="btn btn-primary" to="/personal">Explore personal banking</Link>
      </section>

      <section className="section band">
        <div className="section" style={{ paddingTop: 0, paddingBottom: 0 }}>
          <h2>Business Banking</h2>
          <p className="lead">Business accounts are part of the roadmap. Speak with us about upcoming commercial services.</p>
          <Link className="btn btn-light" to="/business">See business banking</Link>
        </div>
      </section>

      <section className="section">
        <h2>Digital Banking Services</h2>
        <div className="grid-4">
          {["Local transfers", "International wires", "Deposits", "Loans", "Cards", "Statements-ready history", "Support tickets", "Security controls"].map((item) => (
            <article className="card feature" key={item}><h3>{item}</h3><p className="muted">Available from the authenticated portal after verification.</p></article>
          ))}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <h2>Banking Features</h2>
        <div className="grid-3">
          <article className="card feature"><h3>Hide sensitive figures</h3><p className="muted">Reveal balances and account numbers only when you need them.</p></article>
          <article className="card feature"><h3>Confirmation before debit</h3><p className="muted">Transfers show fees, recipient details, and the total debit before you confirm.</p></article>
          <article className="card feature"><h3>Receipts</h3><p className="muted">Completed and pending activity can be opened as a sandbox receipt.</p></article>
        </div>
      </section>

      <section className="section band" id="security">
        <div className="section" style={{ padding: 0 }}>
          <h2>Security and Account Protection</h2>
          <p className="lead">Password rules, login throttling, optional authenticator codes, transaction PINs, and audit logs protect the portal.</p>
          <Link className="btn btn-light" to="/security">Read our security approach</Link>
        </div>
      </section>

      <section className="section">
        <h2>How to Open an Account</h2>
        <div className="grid-4">
          {["Share your details", "Verify your email", "Submit identity documents", "Start banking after approval"].map((item, index) => (
            <article className="card step" key={item}><div className="icon-badge">{index + 1}</div><h3>{item}</h3></article>
          ))}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <h2>Frequently Asked Questions</h2>
        <div className="grid-2">
          {(faqs.length ? faqs : [
            { question: "Is this a live bank?", answer: "This environment is a sandbox. Deposits credit a balance only after verification." },
            { question: "How do I sign in?", answer: "Use the Online Banking Login button after your account is created." },
          ]).map((item) => (
            <article className="card faq-item" key={item.question}><h3>{item.question}</h3><p className="muted">{item.answer}</p></article>
          ))}
        </div>
      </section>

      <section className="section" id="contact">
        <h2>Contact and Support</h2>
        <p className="lead">Questions about opening an account or using the portal can be sent to our support desk.</p>
        <Link className="btn btn-primary" to="/contact">Contact us</Link>
      </section>

      <section className="section band">
        <div className="section" style={{ padding: 0 }}>
          <h2>Ready when you are.</h2>
          <p className="lead">Open a Bellmont account and keep your finances close, wherever the day takes you.</p>
          <Link className="btn btn-light" to="/register">Open an Account</Link>
        </div>
      </section>
    </>
  );
}
