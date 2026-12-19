import { Link } from "react-router-dom";
import { usePageMeta } from "../../hooks/usePageMeta";

type Feature = { title: string; copy: string };
type Faq = { question: string; answer: string };

function PageHero({
  eyebrow,
  title,
  copy,
  image,
  alt,
  primaryTo = "/register",
  primaryLabel = "Open an Account",
  secondaryTo,
  secondaryLabel,
}: {
  eyebrow: string;
  title: string;
  copy: string;
  image: string;
  alt: string;
  primaryTo?: string;
  primaryLabel?: string;
  secondaryTo?: string;
  secondaryLabel?: string;
}) {
  return (
    <section className="page-hero">
      <div className="section page-hero-grid">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p className="lead">{copy}</p>
          <div className="hero-actions">
            <Link className="btn btn-primary" to={primaryTo}>{primaryLabel}</Link>
            {secondaryTo && secondaryLabel ? <Link className="btn btn-ghost" to={secondaryTo}>{secondaryLabel}</Link> : null}
          </div>
        </div>
        <img className="page-hero-photo" src={image} alt={alt} />
      </div>
    </section>
  );
}

function FeatureGrid({ items }: { items: Feature[] }) {
  return (
    <div className="grid-3">
      {items.map((item, index) => (
        <article className="card feature" key={item.title}>
          <div className="icon-badge">{String(index + 1).padStart(2, "0")}</div>
          <h3>{item.title}</h3>
          <p className="muted">{item.copy}</p>
        </article>
      ))}
    </div>
  );
}

function SplitSection({
  title,
  copy,
  points,
  image,
  alt,
  reverse = false,
}: {
  title: string;
  copy: string;
  points: string[];
  image: string;
  alt: string;
  reverse?: boolean;
}) {
  return (
    <section className="section">
      <div className={`split ${reverse ? "reverse" : ""}`}>
        <div>
          <h2>{title}</h2>
          <p className="lead">{copy}</p>
          <ul className="check-list">
            {points.map((point) => <li key={point}>{point}</li>)}
          </ul>
        </div>
        <img className="split-photo" src={image} alt={alt} />
      </div>
    </section>
  );
}

function PhotoStrip({ items }: { items: { src: string; alt: string; caption: string }[] }) {
  return (
    <div className="photo-strip">
      {items.map((item) => (
        <figure className="photo-card" key={item.src}>
          <img src={item.src} alt={item.alt} />
          <figcaption>{item.caption}</figcaption>
        </figure>
      ))}
    </div>
  );
}

function FaqBlock({ items }: { items: Faq[] }) {
  return (
    <section className="section" style={{ paddingTop: 0 }}>
      <h2>Questions customers ask</h2>
      <div className="grid-2">
        {items.map((item) => (
          <article className="card faq-item" key={item.question}>
            <h3>{item.question}</h3>
            <p className="muted">{item.answer}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function ClosingCta({ title, copy }: { title: string; copy: string }) {
  return (
    <section className="section band">
      <div className="section" style={{ padding: 0 }}>
        <h2>{title}</h2>
        <p className="lead">{copy}</p>
        <div className="hero-actions">
          <Link className="btn btn-light" to="/register">Open an Account</Link>
          <Link className="btn btn-ghost" style={{ color: "white", borderColor: "rgba(255,255,255,0.35)" }} to="/contact">Talk to support</Link>
        </div>
      </div>
    </section>
  );
}

export function PersonalPage() {
  usePageMeta("Personal Banking", "Personal checking, deposits, transfers, cards, loans, and everyday money tools from Bellmont Trust Bank.");
  return (
    <>
      <PageHero
        eyebrow="Personal banking"
        title="Everyday banking that stays clear, calm, and close."
        copy="Open a personal checking account, follow every movement on your ledger, and manage deposits, transfers, cards, and loans from one secure portal. This deployment is a sandbox while licensed payment connections are prepared."
        image="/images/personal-hero.jpg"
        alt="Smiling customer using her phone at home"
        secondaryTo="/login"
        secondaryLabel="Online Banking Login"
      />

      <section className="section">
        <h2>Built for the way people actually bank</h2>
        <p className="lead">Modern personal banking is more than a balance on a screen. Customers need to see what is spendable, what is waiting, and what happened yesterday, then move money with a pause for review.</p>
        <FeatureGrid
          items={[
            { title: "Personal checking", copy: "A checking account in your name, with an account number, available balance, held balance, and a history you can open at any time." },
            { title: "Clear balances", copy: "Available, ledger, and held amounts stay separate, so a pending deposit or transfer is never mistaken for money you can spend." },
            { title: "Hidden figures", copy: "Balances and account numbers stay masked until you choose to reveal them. That keeps details private on a shared screen or while you travel." },
            { title: "Local-time dashboard", copy: "The portal clock follows the timezone of the device you are using, so recent activity appears in your own day." },
            { title: "Deposits with review", copy: "Submit a deposit with amount, method, and reference. The balance changes only after an authorized officer verifies the request." },
            { title: "Transfers with confirmation", copy: "Send money after you review the recipient, fee, and total debit. External transfers wait for sandbox confirmation before they settle." },
          ]}
        />
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <h2>Everyday money, in one portal</h2>
        <p className="lead">After verification, the same signed-in experience covers the jobs people return to most often.</p>
        <div className="grid-2">
          {[
            ["See the account snapshot", "Open the dashboard for your name, account status, available funds, held funds, and the latest movements."],
            ["Review a receipt", "Open a transaction to read the reference, fee, counterparty, status, and the details support will ask for later."],
            ["Save a beneficiary", "Keep regular recipients ready so a repeat payment starts from a known name and account, not a rushed retype."],
            ["Request a deposit", "Record money coming in, then wait for officer verification before the credit appears as available."],
            ["Send a local transfer", "Move money to another Bellmont account or an external local recipient after PIN confirmation."],
            ["Request a wire", "Submit international payment details. The amount is held while the request waits for review."],
            ["Apply for a card", "Ask for a card linked to your account. Approval creates a pending-issuer record, not a made-up card number."],
            ["Apply for a loan", "Submit amount, term, and purpose. Review, approval, and disbursement stay separate steps."],
          ].map(([title, copy]) => (
            <article className="card feature" key={title}><h3>{title}</h3><p className="muted">{copy}</p></article>
          ))}
        </div>
      </section>

      <SplitSection
        title="A dashboard built for real daily use"
        copy="After you sign in, the dashboard shows the information people actually need: who you are, what is available, what is on hold, and what happened recently. Nothing important is buried behind decorative charts."
        points={[
          "See available, ledger, and held balances separately.",
          "Open a transaction to read the reference, fee, counterparty, and status.",
          "Keep profile, password, transaction PIN, and authenticator settings in one security area.",
          "Use notifications for account events instead of searching through old screens.",
        ]}
        image="/images/personal-life.jpg"
        alt="Smiling customer using a phone and laptop at home"
      />

      <SplitSection
        reverse
        title="Move money with a pause before the debit"
        copy="A transfer is a decision. Bellmont shows the destination, the fee, and the amount that will leave the account before you confirm with your transaction PIN."
        points={[
          "Internal transfers can complete inside the sandbox ledger after confirmation.",
          "External local transfers and international wires place a hold until an officer confirms or fails the request.",
          "Cross-currency wires stay unavailable until a verified exchange-rate source is connected.",
          "Idempotency protection helps stop an accidental double tap from becoming two payments.",
        ]}
        image="/images/personal-pay.jpg"
        alt="Customer reviewing account activity on a laptop at home"
      />

      <SplitSection
        title="Bank from the sofa, the office, or the road"
        copy="Online banking should feel ordinary: check what is available, hide the figures again, and ask for help without starting over. The portal is designed for that everyday rhythm."
        points={[
          "Sign in from a phone or laptop and continue the same account.",
          "Reveal a balance only when you need it, then hide it again.",
          "Follow a pending item until it is verified, confirmed, declined, or failed.",
          "Open a support ticket if a screen cannot finish the question.",
        ]}
        image="/images/personal-phone.jpg"
        alt="Smiling customer checking her phone while sitting on a sofa"
      />

      <section className="section" style={{ paddingTop: 0 }}>
        <h2>How a personal account starts</h2>
        <div className="grid-4">
          {[
            ["1", "Share your details", "Register with your name, email, phone, and the address information needed to open a customer profile."],
            ["2", "Verify your email", "Confirm the address before the portal treats the account as ready for money movement."],
            ["3", "Submit identity documents", "Upload the requested identity record so a reviewer can approve or reject the KYC file."],
            ["4", "Bank after approval", "Once verification is complete, deposits, transfers, cards, and loans become available from the portal."],
          ].map(([n, title, copy]) => (
            <article className="card step" key={title}><div className="icon-badge">{n}</div><h3>{title}</h3><p className="muted">{copy}</p></article>
          ))}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <h2>What stays true while this is a sandbox</h2>
        <div className="grid-3">
          {[
            ["No invented card secrets", "Approved cards stay pending-issuer. Card numbers, CVVs, and card PINs are not created or stored here."],
            ["No pretend live rails", "Gateway deposits and live payment networks stay closed until a real provider is configured."],
            ["A record you can explain", "Credits, debits, fees, and holds are written to a double-entry ledger so a balance can be traced."],
          ].map(([title, copy]) => (
            <article className="card feature" key={title}><h3>{title}</h3><p className="muted">{copy}</p></article>
          ))}
        </div>
      </section>

      <FaqBlock
        items={[
          { question: "When does a deposit increase my balance?", answer: "A deposit request is recorded immediately, but the available balance changes only after an authorized officer verifies it." },
          { question: "Can I hide my balance in public?", answer: "Yes. Balances and account numbers stay hidden until you choose to reveal them on the dashboard." },
          { question: "Do card applications create a card number?", answer: "No. An approved application creates a pending-issuer record. Card numbers, CVVs, and card PINs are not invented or stored." },
          { question: "Can I send a wire in another currency?", answer: "Cross-currency wires stay closed until a verified exchange-rate source is connected. Same-currency wire requests can be submitted for review." },
          { question: "What if a transfer is still pending?", answer: "External local transfers and wires wait for sandbox confirmation. The hold remains until the request is completed or failed." },
          { question: "Is this a live bank?", answer: "This website is a sandbox. It demonstrates account opening and money-movement controls. It is not live deposit-taking or payment transmission." },
        ]}
      />
      <ClosingCta title="Open a personal account when you are ready." copy="Start with registration, then complete email and identity checks before you move money." />
    </>
  );
}

export function BusinessPage() {
  usePageMeta("Business Banking", "Business banking plans, operating controls, and interest registration for Bellmont Trust Bank.");
  return (
    <>
      <PageHero
        eyebrow="Business banking"
        title="Banking for owners, operators, and growing teams."
        copy="Business accounts, payroll, and multi-user access are being prepared. Until those products open, you can register interest, review the planned controls, and speak with support about how your company wants to operate."
        image="/images/business-hero.jpg"
        alt="Business colleagues greeting each other in a bright cafe"
        primaryTo="/contact"
        primaryLabel="Register business interest"
        secondaryTo="/personal"
        secondaryLabel="See personal banking"
      />

      <section className="section">
        <div className="notice">No business account is opened automatically in this release. Contact support if you want to register interest in upcoming commercial services.</div>
        <h2 style={{ marginTop: 28 }}>What business customers usually need</h2>
        <p className="lead">A useful business bank account has to serve more than one person, more than one payment type, and a clear approval trail. That is the shape of the Bellmont business roadmap.</p>
        <FeatureGrid
          items={[
            { title: "Operating account", copy: "A company account for incoming receipts and outgoing payments, with balances that separate available funds from amounts on hold." },
            { title: "Multi-user access", copy: "Planned roles for owners, finance staff, and reviewers, so one login is not shared across an entire team." },
            { title: "Payment approvals", copy: "Higher-value transfers should wait for a second look. The confirmation pattern used in personal banking will carry into business payments." },
            { title: "Payroll readiness", copy: "Payroll is a planned service. It will need verified beneficiaries, clear schedules, and an audit trail before any live payment is offered." },
            { title: "Statements and history", copy: "Operators need a searchable history of credits, debits, fees, and pending items, not a single unexplained balance." },
            { title: "Dedicated support", copy: "Business questions can already be sent through the contact desk or a signed-in support ticket, with the conversation kept in one thread." },
          ]}
        />
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <h2>Who this roadmap is for</h2>
        <p className="lead">The first commercial release is being shaped around practical operators, not a one-size brochure.</p>
        <div className="grid-3">
          {[
            ["Shops and studios", "Owners who collect daily receipts, pay suppliers, and need a clean record of what came in and what went out."],
            ["Practices and freelancers", "Professionals who invoice clients, keep business money separate, and want fewer surprises at month end."],
            ["Growing teams", "Companies that will eventually need more than one user, approval limits, and a reviewer who can see who acted."],
          ].map(([title, copy]) => (
            <article className="card feature" key={title}><h3>{title}</h3><p className="muted">{copy}</p></article>
          ))}
        </div>
        <div style={{ marginTop: 28 }}>
          <PhotoStrip
            items={[
              { src: "/images/business-shop.jpg", alt: "Shop owner working on a laptop behind the counter", caption: "Owners who run the day from the counter" },
              { src: "/images/business-team.jpg", alt: "Team reviewing operating figures around a table", caption: "Teams that need a shared operating picture" },
              { src: "/images/business-owner.jpg", alt: "Two professionals shaking hands across a desk", caption: "Conversations before a company switches banks" },
            ]}
          />
        </div>
      </section>

      <SplitSection
        title="Controls before convenience"
        copy="A business account is only useful if the company can see who acted, what was approved, and what is still waiting. Bellmont is designing commercial tools around that record."
        points={[
          "Every sandbox money movement is written to a double-entry ledger.",
          "Administrative actions such as KYC review, deposit verification, and transfer confirmation are audited.",
          "Restricted accounts can be restored only through an authorized administrative action.",
          "Support tickets keep the question, replies, and status together for later review.",
        ]}
        image="/images/business-team.jpg"
        alt="Team reviewing operating figures around a table"
      />

      <SplitSection
        reverse
        title="Talk to us before you plan a switch"
        copy="If you run a shop, studio, practice, or growing company, tell us how you collect money, who needs access, and which payments cannot wait. That conversation helps shape the first business release."
        points={[
          "Describe the business type, expected monthly volume, and the people who would use the account.",
          "Tell us whether you need local transfers, wires, deposits, cards, or payroll first.",
          "Ask about verification documents for directors and signatories.",
          "We will reply using the contact details you provide. No commercial account is created from the contact form alone.",
        ]}
        image="/images/business-shop.jpg"
        alt="Shop owner smiling while working on a laptop in her store"
      />

      <section className="section" style={{ paddingTop: 0 }}>
        <h2>Planned business journey</h2>
        <div className="grid-4">
          {[
            ["1", "Register interest", "Send the company name, contact person, and the services you need first."],
            ["2", "Share operating needs", "Explain users, approval limits, and the payments that matter most."],
            ["3", "Prepare verification", "Business accounts will require identity and company documents before activation."],
            ["4", "Open when available", "A business account will be created only after the commercial product is released and reviewed."],
          ].map(([n, title, copy]) => (
            <article className="card step" key={title}><div className="icon-badge">{n}</div><h3>{title}</h3><p className="muted">{copy}</p></article>
          ))}
        </div>
      </section>

      <FaqBlock
        items={[
          { question: "Can I open a business account today?", answer: "Not in this release. You can register interest and continue using personal banking if you already have an eligible personal account." },
          { question: "Will staff share one password?", answer: "No. Multi-user access is planned so each person signs in with their own credentials and role." },
          { question: "Is payroll available?", answer: "Payroll is on the roadmap. It will not be offered until payment, approval, and audit controls are ready." },
          { question: "Can I use a personal account for the business for now?", answer: "Personal accounts are for individual customers. If you need a commercial product, register interest so support can record the request." },
          { question: "Where do I send a business question?", answer: "Use the contact page or, if you already have portal access, open a support ticket." },
          { question: "Will registering interest open an account?", answer: "No. The contact form records your message. A business account is created only after the product is released and reviewed." },
        ]}
      />
      <ClosingCta title="Tell us how your business needs to bank." copy="Register interest now. We will use your message to plan the first commercial release." />
    </>
  );
}

export function ServicesPage() {
  usePageMeta("Services", "Transfers, deposits, cards, loans, notifications, and support in the Bellmont customer portal.");
  return (
    <>
      <PageHero
        eyebrow="Digital services"
        title="The services customers use after they sign in."
        copy="Local transfers, international wire requests, deposits, cards, loans, notifications, and support all live in the authenticated portal. Each service has a status, a record, and a review path."
        image="/images/services-hero.jpg"
        alt="Customer using a phone and laptop to manage work from home"
        secondaryTo="/security"
        secondaryLabel="Read security controls"
      />

      <section className="section">
        <h2>Services in the customer portal</h2>
        <p className="lead">These services are available after email verification and identity approval. External payment providers are used only when configured. Until then, the platform remains a sandbox.</p>
        <div className="service-list">
          {[
            ["Local transfers", "Send money to a saved beneficiary or a one-time recipient. Review the fee and total debit, then confirm with your transaction PIN. External local transfers stay pending until sandbox confirmation."],
            ["International wires", "Submit a wire request with beneficiary, bank, and destination details. The amount is held while the request waits. Cross-currency wires are rejected until a verified exchange-rate provider is integrated."],
            ["Deposits", "Create a deposit request with amount, method, and reference. The request stays pending until an officer verifies it and the ledger credit is posted."],
            ["Cards", "Apply for a card linked to your account. Approval creates a pending-issuer record. No card number, CVV, or card PIN is generated in this environment."],
            ["Loans", "Submit a loan application with amount, term, and purpose. Review, approval, and disbursement are separate administrative actions, and repayments appear in loan history."],
            ["Transaction history", "Search recent activity, open a receipt, and see whether a movement is pending, completed, or failed. Fees and references stay attached to the record."],
            ["Notifications", "Account events appear in the portal so you can see verification, transfer, deposit, and support updates without hunting through email alone."],
            ["Support tickets", "Open a ticket, add context, and follow staff replies until the conversation is resolved. Contact messages from the public site are stored for the support desk as well."],
          ].map(([title, copy]) => (
            <article className="card service-row" key={title}>
              <h3>{title}</h3>
              <p className="muted">{copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <h2>How each service is meant to feel</h2>
        <div className="grid-3">
          {[
            ["Start with a clear request", "Every money movement begins with the details you entered: amount, destination, method, or purpose."],
            ["Pause before the debit", "Transfers ask you to review the fee and total, then confirm with the transaction PIN."],
            ["Leave a status behind", "Pending, completed, failed, and declined are different outcomes, and the portal keeps them distinct."],
          ].map(([title, copy]) => (
            <article className="card feature" key={title}><h3>{title}</h3><p className="muted">{copy}</p></article>
          ))}
        </div>
      </section>

      <SplitSection
        title="A service is not finished until the record is clear"
        copy="Modern banking pages often list products. Bellmont also shows the operating rule behind each product, because a pending deposit and a completed transfer should never look the same."
        points={[
          "Pending items remain visible until they are verified, confirmed, declined, or failed.",
          "Holds keep money from being spent twice while an external request is open.",
          "Idempotency keys protect money-moving requests from accidental duplicate submission.",
          "Receipts and references give you a stable way to discuss a payment with support.",
        ]}
        image="/images/services-desk.jpg"
        alt="Support colleagues working together at a service desk"
      />

      <section className="section" style={{ paddingTop: 0 }}>
        <h2>Before a service can move money</h2>
        <div className="grid-3">
          {[
            ["Verified email", "The account email must be confirmed before sensitive portal actions are treated as ready."],
            ["Approved identity", "KYC review has to be completed. A pending or rejected file keeps money movement closed."],
            ["Transaction PIN", "Transfers and other debit actions ask for the PIN you set in the security area."],
          ].map(([title, copy]) => (
            <article className="card feature" key={title}><h3>{title}</h3><p className="muted">{copy}</p></article>
          ))}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <h2>What is available now, and what waits for a provider</h2>
        <div className="grid-2">
          {[
            ["Available in the sandbox portal", "Account opening, KYC review, ledger balances, deposit requests, local transfers, wire requests, card applications, loan applications, notifications, and support tickets."],
            ["Waiting for a live connection", "Payment-gateway deposits, card issuing with real card credentials, and cross-currency wires that need a verified exchange-rate source."],
          ].map(([title, copy]) => (
            <article className="card feature" key={title}><h3>{title}</h3><p className="muted">{copy}</p></article>
          ))}
        </div>
      </section>

      <FaqBlock
        items={[
          { question: "Why is my transfer still pending?", answer: "External local transfers and wires wait for sandbox confirmation. The hold remains until the request is completed or failed." },
          { question: "Can I deposit with a payment gateway today?", answer: "Gateway deposits stay unavailable until a provider is configured. You can still submit a deposit request for officer verification." },
          { question: "Where do I apply for a card or loan?", answer: "Sign in, then open Cards or Loans from the portal. Applications are reviewed by an authorized officer." },
          { question: "Can I pay a saved beneficiary again?", answer: "Yes. Save the recipient, then start the next local transfer from that known beneficiary." },
          { question: "Where do fees appear?", answer: "The transfer review shows the fee and total debit before you confirm. The same figures stay on the transaction record." },
          { question: "How do I get help with a service?", answer: "Open a support ticket from the portal, or send a message from the contact page if you cannot sign in." },
        ]}
      />
      <ClosingCta title="Use the portal after your account is approved." copy="Open an account, complete verification, then manage services from the signed-in dashboard." />
    </>
  );
}

export function AboutPage() {
  usePageMeta("About Us", "Bellmont Trust Bank is building a clearer digital banking experience around ledger records, verification, and support.");
  return (
    <>
      <PageHero
        eyebrow="About Bellmont"
        title="A digital bank experience built around clarity."
        copy="Bellmont Trust Bank is designed for people who want to see what happened to their money, why a request is waiting, and who can help next. The public site explains the products. The portal keeps the operating record."
        image="/images/about-hero.jpg"
        alt="Colleagues smiling while reviewing work on a laptop"
        secondaryTo="/security"
        secondaryLabel="See how we protect accounts"
      />

      <section className="section">
        <h2>What we are building</h2>
        <p className="lead">Customers should be able to open an account, verify identity, and manage everyday banking from a calm interface. Staff should be able to review deposits, KYC files, cards, loans, and support without losing the audit trail.</p>
        <FeatureGrid
          items={[
            { title: "Readable money movement", copy: "Credits, debits, fees, and holds are posted through a double-entry ledger so a balance can be explained, not just displayed." },
            { title: "Verification before action", copy: "Email confirmation, identity review, and a transaction PIN sit in front of sensitive money movement." },
            { title: "Human support", copy: "A ticket or contact message stays attached to the customer question until someone replies and the case is closed." },
            { title: "Honest product status", copy: "If a provider, issuer, or exchange-rate source is not connected, the service says so. The sandbox does not pretend a live rail is active." },
            { title: "Local time, everywhere", copy: "The dashboard clock uses the browser timezone, so each customer sees activity in the timezone of the device they are using." },
            { title: "Administration with a record", copy: "Officers review KYC, verify deposits, confirm transfers, and manage content from Django admin, with audit logs for sensitive actions." },
          ]}
        />
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <h2>The principles behind the product</h2>
        <div className="grid-3">
          {[
            ["Talk straight", "Balances, holds, and pending items are named plainly. A waiting request is not dressed up as finished money."],
            ["Confirm before debit", "A transfer is shown back to the customer before the PIN is entered and the ledger is updated."],
            ["Keep the trail", "Receipts, references, tickets, and audit logs exist so a later question can be answered from the record."],
          ].map(([title, copy]) => (
            <article className="card feature" key={title}><h3>{title}</h3><p className="muted">{copy}</p></article>
          ))}
        </div>
      </section>

      <SplitSection
        title="Designed for customers and for the people who serve them"
        copy="A bank website has two audiences: the person opening an account, and the officer who later reviews that account. Bellmont keeps both sides of the work visible."
        points={[
          "Customers see balances, activity, applications, and support in the portal.",
          "Officers see pending deposits, KYC documents, card applications, loans, and tickets in administration.",
          "Site content, FAQs, contact details, and logos can be updated without rewriting the website.",
          "The current deployment remains a sandbox and is not presented as a licensed live deposit-taking service.",
        ]}
        image="/images/about-team.jpg"
        alt="Team collaborating around a meeting table"
      />

      <SplitSection
        reverse
        title="How we want every customer conversation to feel"
        copy="Banking language is often either too casual or too opaque. Bellmont aims for plain sentences, visible statuses, and a next step that is easy to find."
        points={[
          "Tell the customer what is available, what is held, and what is still pending.",
          "Ask for confirmation before a debit leaves the account.",
          "Keep receipts and references so a later question can be answered quickly.",
          "Offer a support path when a screen cannot finish the job alone.",
        ]}
        image="/images/about-handshake.jpg"
        alt="Customer and advisor shaking hands at a cafe table"
      />

      <section className="section" style={{ paddingTop: 0 }}>
        <h2>Who the experience is for</h2>
        <div className="grid-3">
          {[
            ["People opening a first digital account", "Registration, email verification, and identity review are part of the public journey, not an afterthought."],
            ["Customers who already bank online", "The portal keeps everyday tools together: balances, history, transfers, deposits, cards, loans, and tickets."],
            ["Officers who review the work", "Administration is where pending items are approved, rejected, confirmed, or returned with notes."],
          ].map(([title, copy]) => (
            <article className="card feature" key={title}><h3>{title}</h3><p className="muted">{copy}</p></article>
          ))}
        </div>
      </section>

      <FaqBlock
        items={[
          { question: "Is Bellmont Trust Bank a live bank?", answer: "This environment is a sandbox. Account opening and ledger records are operational inside the application, but they are not live deposit-taking or money transmission." },
          { question: "Who reviews my documents?", answer: "An authorized officer reviews KYC records in administration and can approve or reject the file with notes." },
          { question: "Can the website content change?", answer: "Yes. FAQs, contact details, page content, and logos can be managed from Django admin." },
          { question: "Do you publish live interest rates here?", answer: "No. This sandbox does not invent rates, fees from a live tariff, or exchange rates that are not connected to a verified source." },
          { question: "Where do business customers start?", answer: "Business accounts are not open yet. Use the business page or contact desk to register interest." },
          { question: "Where do I start?", answer: "Open an account, verify your email, submit identity documents, then sign in to the portal after approval." },
        ]}
      />
      <ClosingCta title="Come in when you are ready to open an account." copy="The public pages explain the products. The portal is where the account actually lives." />
    </>
  );
}

export function SecurityPage() {
  usePageMeta("Security", "How Bellmont Trust Bank protects sign-in, balances, transfers, and administrative actions.");
  return (
    <>
      <PageHero
        eyebrow="Security"
        title="Protection that shows up in everyday banking."
        copy="Passwords are hashed, sessions expire, login attempts are throttled, and sensitive administrative actions are audited. Customers can hide balances, set a transaction PIN, and enable an authenticator app."
        image="/images/security-hero.jpg"
        alt="Smiling customer using a laptop in a bright room"
        secondaryTo="/contact"
        secondaryLabel="Report a security concern"
      />

      <section className="section">
        <h2>Account protection you can actually use</h2>
        <p className="lead">Security is useful when it is part of the normal journey: signing in, revealing a balance, confirming a transfer, and asking for help if something looks wrong.</p>
        <FeatureGrid
          items={[
            { title: "Strong passwords", copy: "Passwords must be long enough and include upper case, lower case, a number, and a symbol. Stored passwords are hashed, not kept as readable text." },
            { title: "Login protection", copy: "Failed sign-in attempts are counted. Repeated failures lock the account for a cooling-off period, and authentication requests are rate limited." },
            { title: "Optional authenticator", copy: "You can enable an authenticator app so a password alone is not enough to enter the portal." },
            { title: "Transaction PIN", copy: "Money-moving actions ask for a separate PIN. A stolen password should not be enough to confirm a transfer." },
            { title: "Hidden sensitive figures", copy: "Balances and account numbers stay masked until you reveal them. That reduces shoulder-surfing on shared devices." },
            { title: "Session and cookie care", copy: "Access tokens are short-lived. The refresh token stays in an HttpOnly cookie scoped to the authentication path." },
          ]}
        />
      </section>

      <SplitSection
        title="What happens behind the screens"
        copy="Customer controls matter, and so does the record kept by the system. Bellmont writes money movement and sensitive reviews in a form that can be inspected later."
        points={[
          "Ledger lines record the debit and credit sides of a movement.",
          "Deposit credits wait for officer verification.",
          "External transfers and wires hold funds until confirmation or failure.",
          "Audit logs capture administrative actions such as KYC decisions and account restrictions.",
        ]}
        image="/images/security-home.jpg"
        alt="Customer working securely on a laptop at home"
      />

      <section className="section" style={{ paddingTop: 0 }}>
        <h2>What Bellmont will never ask you to do</h2>
        <p className="lead">Modern banks repeat this because impersonation scams are common. Treat an unexpected request for secrets or money as a warning, even if the message looks official.</p>
        <div className="grid-2">
          {[
            ["We will never ask for your password or PIN", "Support will not ask you to send a password, transaction PIN, authenticator code, or full identity document through an unexpected chat, text, or call."],
            ["We will never ask you to move money to a safe account", "A real review happens inside the portal or through the official contact path. An urgent instruction to transfer funds is a scam pattern."],
            ["We will never ask you to install remote-access software", "Do not give device control to someone who contacted you first. End the conversation and use the contact page or a signed-in ticket."],
            ["We will never ask you to ignore a warning", "If a screen, email, or caller tells you to bypass a security check, stop and verify through the website you already trust."],
          ].map(([title, copy]) => (
            <article className="card feature" key={title}><h3>{title}</h3><p className="muted">{copy}</p></article>
          ))}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <h2>Red flags worth slowing down for</h2>
        <div className="grid-3">
          {[
            ["Unexpected contact", "A call, text, or email that arrives out of the blue and demands immediate action."],
            ["Pressure and secrecy", "A request to act now, keep the conversation quiet, or skip the usual confirmation screens."],
            ["Unusual payment requests", "Instructions to buy gift cards, send a wire, or move money because someone claims fraud is underway."],
          ].map(([title, copy]) => (
            <article className="card feature" key={title}><h3>{title}</h3><p className="muted">{copy}</p></article>
          ))}
        </div>
      </section>

      <SplitSection
        reverse
        title="What this environment will not invent"
        copy="A security page should also say what the system refuses to fake. Bellmont does not create card secrets or pretend that an unconnected payment rail is live."
        points={[
          "Card numbers, CVVs, and card PINs are not invented or stored.",
          "Approved cards remain pending-issuer until a real issuer is configured.",
          "Cross-currency wires stay closed until a verified rate source exists.",
          "Gateway deposits stay closed until a payment provider is configured.",
        ]}
        image="/images/security-lock.jpg"
        alt="Close-up of a security label on a computer screen"
      />

      <section className="section" style={{ paddingTop: 0 }}>
        <h2>Practical habits for customers</h2>
        <div className="grid-3">
          {[
            ["Use a unique password", "Do not reuse the portal password on email or shopping sites."],
            ["Confirm every debit", "Read the recipient, fee, and total before you enter the transaction PIN."],
            ["Keep devices updated", "Sign out on shared computers and avoid saving the portal password in a public browser."],
            ["Hide figures again", "Reveal a balance only when you need it, especially in public or on a shared screen."],
            ["Check the address bar", "Open the bank from a saved bookmark or by typing the address, not from a surprise link."],
            ["Contact support quickly", "If a device is lost or a payment looks unfamiliar, open a ticket or use the contact page."],
          ].map(([title, copy]) => (
            <article className="card feature" key={title}><h3>{title}</h3><p className="muted">{copy}</p></article>
          ))}
        </div>
      </section>

      <FaqBlock
        items={[
          { question: "What if I forget my password?", answer: "Use the password reset flow from the login page. The reset link is sent to the email on the account." },
          { question: "Can I turn on extra sign-in protection?", answer: "Yes. After you sign in, open Security in the portal and enable the authenticator app." },
          { question: "Who can see administrative actions?", answer: "Authorized staff use Django admin. Sensitive actions are written to the audit log." },
          { question: "What should I do if someone claims to be from the bank?", answer: "End the conversation. Open the website yourself, or use the contact details published on the contact page. Do not use a number or link the caller provides." },
          { question: "Will support ask for my transaction PIN?", answer: "No. The PIN is for confirming your own money movement. Support does not need it to help you." },
          { question: "How do I report a concern?", answer: "Send a message from the contact page or open a support ticket if you can still sign in." },
        ]}
      />
      <ClosingCta title="Protect the account from the first sign-in." copy="Open an account, set a strong password, then add a PIN and authenticator once you are inside the portal." />
    </>
  );
}
