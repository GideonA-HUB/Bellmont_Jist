import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/client";
import { usePageMeta } from "../../hooks/usePageMeta";

const jumps = [
  ["#about", "About"],
  ["#personal", "Personal"],
  ["#business", "Business"],
  ["#services", "Services"],
  ["#security", "Security"],
  ["#open", "Open an account"],
  ["#contact", "Support"],
];

const why = [
  {
    image: "/images/home-ledger.jpg",
    alt: "Customer reviewing account paperwork beside a laptop",
    title: "Clear money movement",
    copy: "Every credit and debit is posted through a double-entry ledger, so activity stays traceable from the first entry to the receipt.",
  },
  {
    image: "/images/home-city.jpg",
    alt: "Professional speaking on a phone while walking through the city",
    title: "Local time, everywhere",
    copy: "Your dashboard clock follows the timezone of the device you are using, so recent activity appears in your own day.",
  },
  {
    image: "/images/home-care.jpg",
    alt: "Smiling support specialist wearing a headset at a desk",
    title: "Human support",
    copy: "Open a ticket, attach context, and follow the conversation until it is resolved by a person on the support desk.",
  },
];

const services = [
  ["Local transfers", "Review the recipient, fee, and total debit before a local transfer leaves the account."],
  ["International wires", "Wire requests stay on hold until an officer confirms them. Cross-currency wires wait for a verified rate source."],
  ["Deposits", "Submit amount, method, and reference. A balance changes only after an authorized review."],
  ["Loans", "Loan requests are recorded in the portal and reviewed before any sandbox decision is posted."],
  ["Cards", "Card activity is managed from the authenticated portal after identity checks are approved."],
  ["Statements-ready history", "Open completed and pending activity with references, fees, and status in one history."],
  ["Support tickets", "Ask a question with the details already attached, then follow the thread until it closes."],
  ["Security controls", "Password rules, optional authenticator codes, and a transaction PIN protect money movement."],
];

const steps = [
  ["Share your details", "Register with your name, email, phone, and the information needed for a customer profile."],
  ["Verify your email", "Confirm the address before the portal treats the account as ready for money movement."],
  ["Submit identity documents", "Upload the requested identity record so a reviewer can approve or reject the file."],
  ["Start banking after approval", "Once the account is approved, sign in to review balances, deposits, and transfers."],
];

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

  useEffect(() => {
    const root = document.documentElement;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>(".reveal"));
    if (reduceMotion) {
      nodes.forEach((node) => node.classList.add("in"));
      return;
    }
    root.classList.add("reveal-ready");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.16, rootMargin: "0px 0px -8% 0px" },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => {
      observer.disconnect();
      root.classList.remove("reveal-ready");
    };
  }, [faqs.length]);

  const faqItems = faqs.length ? faqs : [
    { question: "Is this a live bank?", answer: "This environment is a sandbox. Balances start at zero and deposits are credited only after an authorized verification." },
    { question: "How do I open an account?", answer: "Register with your personal details, verify your email, and submit identity documents for review." },
    { question: "When can I transfer money?", answer: "Transfers require a verified email, approved identity checks, and your transaction PIN." },
    { question: "How is my local time shown?", answer: "The dashboard reads your browser timezone and updates the clock every second." },
  ];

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

      <nav className="home-jump" aria-label="Homepage sections">
        <div className="home-jump-inner">
          {jumps.map(([href, label]) => (
            <a key={href} href={href}>{label}</a>
          ))}
        </div>
      </nav>

      <section className="section home-anchor" id="about">
        <div className="split reveal">
          <div>
            <p className="eyebrow">About Bellmont Trust Bank</p>
            <h2>A calm portal for everyday money.</h2>
            <p className="lead">BTB is a digital bank experience built around clarity. Customers open an account, verify identity, and manage everyday banking from a secure portal. This deployment is a sandbox while licensed payment integrations are configured.</p>
            <ul className="check-list">
              <li>Open a personal account and follow each verification step.</li>
              <li>Keep balances hidden until you choose to reveal them.</li>
              <li>Ask support when a question needs a person.</li>
            </ul>
            <div className="hero-actions">
              <Link className="btn btn-primary" to="/about">About Bellmont</Link>
            </div>
          </div>
          <img className="split-photo home-photo" src="/images/home-about.jpg" alt="Customer calculating household finances at a wooden desk" />
        </div>
      </section>

      <section className="section home-anchor" id="why" style={{ paddingTop: 0 }}>
        <div className="reveal">
          <p className="eyebrow">Why choose BTB</p>
          <h2>Why Choose BTB?</h2>
          <p className="lead">The same three promises sit behind every public page and every signed-in screen: clear records, time that matches your day, and help from a person.</p>
        </div>
        <div className="home-why">
          {why.map((item) => (
            <article className="card home-photo-card reveal" key={item.title}>
              <img src={item.image} alt={item.alt} />
              <div>
                <h3>{item.title}</h3>
                <p className="muted">{item.copy}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="section home-anchor" id="personal">
        <div className="split reverse reveal">
          <div>
            <p className="eyebrow">Personal banking</p>
            <h2>Personal Banking</h2>
            <p className="lead">A personal checking account, transaction history, cards, deposits, and transfers in one place.</p>
            <ul className="check-list">
              <li>See available, ledger, and held balances separately.</li>
              <li>Confirm a transfer before the debit is posted.</li>
              <li>Open a receipt for completed or pending activity.</li>
            </ul>
            <div className="hero-actions">
              <Link className="btn btn-primary" to="/personal">Explore personal banking</Link>
              <Link className="btn btn-ghost" to="/register">Open an Account</Link>
            </div>
          </div>
          <img className="split-photo home-photo" src="/images/home-personal.jpg" alt="Customer using a phone and payment card at a home office desk" />
        </div>
      </section>

      <section className="section home-soft home-anchor" id="business">
        <div className="section" style={{ paddingTop: 0, paddingBottom: 0 }}>
          <div className="split reveal">
            <div>
              <p className="eyebrow">Business banking</p>
              <h2>Business Banking</h2>
              <p className="lead">Business accounts are part of the roadmap. Speak with us about upcoming commercial services.</p>
              <ul className="check-list">
                <li>Tell us how your team currently receives and sends money.</li>
                <li>Ask which commercial tools are planned next.</li>
                <li>Keep personal banking available while business accounts are prepared.</li>
              </ul>
              <div className="hero-actions">
                <Link className="btn btn-primary" to="/business">See business banking</Link>
                <Link className="btn btn-ghost" to="/contact">Talk to support</Link>
              </div>
            </div>
            <img className="split-photo home-photo" src="/images/home-team.jpg" alt="Business colleagues reviewing work together around a laptop" />
          </div>
        </div>
      </section>

      <section className="section home-anchor" id="services">
        <div className="split reveal">
          <div>
            <p className="eyebrow">Digital services</p>
            <h2>Digital Banking Services</h2>
            <p className="lead">Transfers, deposits, cards, history, and support open from the authenticated portal after verification. Each service keeps its own review step.</p>
            <Link className="btn btn-primary" to="/services">See all services</Link>
          </div>
          <img className="split-photo home-photo" src="/images/home-services.jpg" alt="Customer checking a payment card and phone beside a window" />
        </div>
        <div className="home-service-grid">
          {services.map(([title, copy]) => (
            <article className="card feature reveal" key={title}>
              <h3>{title}</h3>
              <p className="muted">{copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section home-anchor" id="features" style={{ paddingTop: 0 }}>
        <div className="split reverse reveal">
          <div>
            <p className="eyebrow">Banking features</p>
            <h2>Banking Features</h2>
            <div className="home-feature-list">
              <article>
                <h3>Hide sensitive figures</h3>
                <p className="muted">Reveal balances and account numbers only when you need them.</p>
              </article>
              <article>
                <h3>Confirmation before debit</h3>
                <p className="muted">Transfers show fees, recipient details, and the total debit before you confirm.</p>
              </article>
              <article>
                <h3>Receipts</h3>
                <p className="muted">Completed and pending activity can be opened as a sandbox receipt.</p>
              </article>
            </div>
          </div>
          <img className="split-photo home-photo" src="/images/home-features.jpg" alt="Customer reviewing statements with a laptop and calculator" />
        </div>
      </section>

      <section className="section home-soft home-anchor" id="security">
        <div className="section" style={{ paddingTop: 0, paddingBottom: 0 }}>
          <div className="split reveal">
            <div>
              <p className="eyebrow">Security</p>
              <h2>Security and Account Protection</h2>
              <p className="lead">Password rules, login throttling, optional authenticator codes, transaction PINs, and audit logs protect the portal.</p>
              <ul className="check-list">
                <li>Sign-in attempts are throttled to slow automated guessing.</li>
                <li>Money movement asks for a transaction PIN after review.</li>
                <li>Account events are written to an audit trail.</li>
              </ul>
              <div className="hero-actions">
                <Link className="btn btn-primary" to="/security">Read our security approach</Link>
              </div>
            </div>
            <img className="split-photo home-photo" src="/images/home-security.jpg" alt="Customer smiling while working securely on a laptop at home" />
          </div>
        </div>
      </section>

      <section className="section home-anchor" id="open">
        <div className="home-open-head reveal">
          <div>
            <p className="eyebrow">Getting started</p>
            <h2>How to Open an Account</h2>
            <p className="lead">Four steps take you from registration to a reviewed account. Banking starts after approval.</p>
          </div>
          <img className="home-open-photo" src="/images/home-open.jpg" alt="Customer on a city street speaking with support by phone" />
        </div>
        <div className="home-steps">
          {steps.map(([title, copy], index) => (
            <article className="card step reveal" key={title}>
              <div className="icon-badge">{index + 1}</div>
              <h3>{title}</h3>
              <p className="muted">{copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section home-anchor" id="faq" style={{ paddingTop: 0 }}>
        <div className="reveal">
          <p className="eyebrow">Questions</p>
          <h2>Frequently Asked Questions</h2>
        </div>
        <div className="home-faq">
          {faqItems.map((item) => (
            <details className="card faq-item reveal" key={item.question}>
              <summary>{item.question}</summary>
              <p className="muted">{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="section home-anchor" id="contact">
        <div className="split reverse reveal">
          <div>
            <p className="eyebrow">Contact and support</p>
            <h2>Contact and Support</h2>
            <p className="lead">Questions about opening an account or using the portal can be sent to our support desk.</p>
            <div className="hero-actions">
              <Link className="btn btn-primary" to="/contact">Contact us</Link>
              <Link className="btn btn-ghost" to="/login">Online Banking Login</Link>
            </div>
          </div>
          <img className="split-photo home-photo" src="/images/home-support.jpg" alt="Friendly support specialist smiling while wearing a headset" />
        </div>
      </section>

      <section className="home-cta">
        <img src="/images/home-ready.jpg" alt="" />
        <div className="home-cta-copy reveal">
          <p className="eyebrow">Ready when you are</p>
          <h2>Ready when you are.</h2>
          <p>Open a Bellmont account and keep your finances close, wherever the day takes you.</p>
          <div className="hero-actions">
            <Link className="btn btn-light" to="/register">Open an Account</Link>
            <Link className="btn btn-ghost" style={{ color: "white", borderColor: "rgba(255,255,255,0.4)" }} to="/login">Online Banking Login</Link>
          </div>
        </div>
      </section>
    </>
  );
}
