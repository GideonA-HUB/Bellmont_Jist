export const SITE_TERMS_VERSION = "2026-12-19";
export const SITE_TERMS_DOMAIN = "bellmonttrustbank.com";
export const SITE_TERMS_STORAGE_KEY = "btb_site_terms_version";

export const SITE_TERMS_PREVIEW = `These Terms and Conditions govern access to the Bellmont Trust Bank website and online banking service published for ${SITE_TERMS_DOMAIN}. By selecting Accept and proceed, you confirm that you have read this agreement, that you are at least 18 years old, and that you will use the service only for lawful personal or business account activity.`;

export const SITE_TERMS_SECTIONS: { title: string; body: string }[] = [
  {
    title: "1. Parties and scope",
    body: `This agreement is between you and Bellmont Trust Bank for the digital channels operated in connection with ${SITE_TERMS_DOMAIN}, including the public website, account opening, login, and the authenticated online banking portal. It applies to every visit, registration, login, document upload, transfer instruction, deposit request, card request, loan application, support ticket, and settings change made through those channels. If you use the service on behalf of a business, you confirm that you are authorised to bind that business.`,
  },
  {
    title: "2. Nature of the current service",
    body: `The Bellmont Trust Bank digital banking environment provides account, ledger, deposit, transfer, card application, loan, notification, and support records. Account balances and transaction statuses reflect the customer records maintained by the platform. No live card number, CVV, or card PIN is issued or stored by this platform. Cross-currency wires remain unavailable until a verified exchange-rate provider is configured.`,
  },
  {
    title: "3. Eligibility and account opening",
    body: `You may open an account only if you are at least 18 years old and can provide accurate identity, contact, and address details. You agree that the name, date of birth, telephone number, email address, country, and residential address you submit are true and complete. Bellmont Trust Bank may refuse, suspend, or close access where information is incomplete, inconsistent, or cannot be reviewed. Opening an account creates a customer profile, a customer number, and a BTB checking account. Currency selection is limited to the currencies offered at registration.`,
  },
  {
    title: "4. Website terms acceptance",
    body: `Access to online banking on ${SITE_TERMS_DOMAIN} and its service addresses requires acceptance of these website terms. The terms are presented when the website is opened. A short preview is shown first, and See more reveals the full agreement. Until you select Accept and proceed, you may not use the online banking section, including the dashboard, transactions, cards, transfers, deposits, loans, settings, security, support, or notifications. Acceptance is recorded against your customer account when you are signed in, including the terms version and the time of acceptance.`,
  },
  {
    title: "5. Login, credentials, and session security",
    body: `You are responsible for keeping your password, transaction PIN, and authenticator codes confidential. You must not share credentials, store them in an insecure place, or allow another person to operate your session. Tell Bellmont Trust Bank promptly through Support Tickets if you believe your login, PIN, or device has been compromised. The bank may lock an account after repeated failed sign-in attempts. You should sign out on shared devices. Multi-factor authentication, where enabled, is an additional control and does not replace careful credential handling.`,
  },
  {
    title: "6. Identity verification and KYC",
    body: `Transfers that require compliance review, and loan applications, remain locked until identity verification is approved. You may submit a detailed KYC record that includes your legal name, date of birth, nationality, occupation, residential address, identity document type, document number, issuing country, expiry date, and clear copies of the document and proof of address. Uploaded photographs and documents are stored for compliance review and are available to authorised administrators. You confirm that every uploaded file belongs to you or that you are authorised to provide it, and that the images are readable, complete, and unaltered. Bellmont Trust Bank may approve, reject, or request a further submission. A pending or rejected status does not by itself close the account, but restricted services stay unavailable until approval.`,
  },
  {
    title: "7. Profile, settings, and communications",
    body: `You may update profile details, notification preferences, timezone, and profile photograph from Settings. A phone number change requires your current password. Password changes, profile updates, preference changes, and uploads are recorded for security and administration. You agree to keep your email address and telephone number current so that account notices can reach you. Service messages about security, identity review, deposits, transfers, cards, loans, and support may be sent inside the portal and, where configured, by email.`,
  },
  {
    title: "8. Deposits and balances",
    body: `A deposit request creates a pending funding record and BTB funding instructions. The available balance does not increase until an authorised review verifies the deposit. Available balance, ledger balance, held amounts, monthly income, monthly outgoing, and transaction volume are calculated from the BTB ledger. Pending items are excluded from completed volume.`,
  },
  {
    title: "9. Transfers and transaction limits",
    body: `Local transfers and international wire instructions require the details requested on the relevant page, a review step, and your transaction PIN. A quote shows the amount, charges, and total debit before you confirm. Confirmed instructions are recorded with a reference and may remain pending until authorised confirmation. Each account has a per-transaction limit. The bank may decline an instruction that exceeds the limit, exceeds the available balance, fails validation, or is submitted while identity or account status prevents movement of funds. You are responsible for checking beneficiary name, account number, bank, and amount before confirmation.`,
  },
  {
    title: "10. Cards",
    body: `You may apply for a virtual or physical card from the Cards page. An application is a request for review. Where no card issuer is configured, the platform will not display a live card number, expiry, or security code. If a card record is later issued, you may freeze, unfreeze, or block it from the Cards page, subject to the status of that record.`,
  },
  {
    title: "11. Loans",
    body: `A loan request must include the loan type, amount, preferred repayment period, and a clear purpose. Submission does not guarantee approval, an interest rate, or disbursement. Applications are reviewed by authorised staff. Approved rates, outstanding principal, decision notes, and repayments, where recorded, appear in Loan History. You must provide accurate information and must not submit a request for an unlawful purpose.`,
  },
  {
    title: "12. Acceptable use",
    body: `You must not use ${SITE_TERMS_DOMAIN} or the online banking portal to commit fraud, impersonate another person, upload malware, probe or disrupt the service, scrape customer data, bypass access controls, or interfere with another customer's account. You must not upload documents that you know to be forged. Automated access that degrades the service is prohibited. Bellmont Trust Bank may suspend access, preserve records, and report unlawful activity where required.`,
  },
  {
    title: "13. Records, administration, and privacy",
    body: `Customer profiles, KYC submissions, uploaded photographs and documents, deposits, cards, loans, transfers, support tickets, notifications, settings changes, password changes, and terms acceptance are retained so the service can be operated, reviewed, and audited. Authorised administrators can view these records in the administration panel, including uploaded KYC files. Document numbers submitted for identity review are stored in protected form. You should upload only the documents requested for the review. Further privacy handling follows the notices published for Bellmont Trust Bank and applicable law.`,
  },
  {
    title: "14. Support",
    body: `Support Tickets are the in-portal channel for account, transfer, card, loan, and technical questions. You must describe the issue clearly and may attach a supporting file within the stated size limit. Ticket references, messages, and attachments are retained for service review. Support will not ask you to disclose your full password or transaction PIN in a ticket.`,
  },
  {
    title: "15. Availability and changes",
    body: `The website and portal may be unavailable during maintenance, deployment, or events outside reasonable control. Features may change as the BTB service develops. Bellmont Trust Bank may update these terms. The current version is identified on the acceptance form. Continued use of online banking after a new version is published requires acceptance of that version.`,
  },
  {
    title: "16. Liability",
    body: `To the extent permitted by law, Bellmont Trust Bank is not liable for losses arising from delayed review, interrupted access, or instructions submitted with incorrect beneficiary details. Nothing in these terms limits liability that cannot be limited by law. You remain responsible for activity carried out with your credentials.`,
  },
  {
    title: "17. Suspension and closure",
    body: `Access may be restricted if the account is locked, the profile is under compliance review, required terms are not accepted, or use of the service breaches this agreement. You may stop using the portal at any time and may ask Support to review account closure. Records required for audit, dispute handling, or legal compliance may be retained after access ends.`,
  },
  {
    title: "18. Contact and governing information",
    body: `Questions about these terms may be sent through Contact Us or Support Tickets. The website identity for this agreement is ${SITE_TERMS_DOMAIN}. Bellmont Trust Bank, the customer, and any reviewer will use the records held for the account when considering a question about acceptance, identity documents, or a submitted instruction. By selecting Accept and proceed, you agree to these Terms and Conditions for ${SITE_TERMS_DOMAIN}.`,
  },
];
