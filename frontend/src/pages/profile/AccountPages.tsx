import { useEffect, useMemo, useState, type FormEvent } from "react";
import api, { apiMessage } from "../../api/client";
import { PasswordInput, SelectInput, TextArea, TextInput } from "../../components/forms/Fields";
import { EmptyState, PageIntro, StatusPill } from "../../components/portal/PortalBits";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useAuth } from "../../stores/auth";
import { formatWhen } from "../../utils/format";
import { timeZoneOptions } from "../../utils/timezones";

type Profile = {
  email: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  phone: string;
  date_of_birth: string | null;
  country: string;
  address_line1: string;
  address_line2: string;
  city: string;
  state: string;
  postal_code: string;
  timezone: string;
  customer_number: string;
  kyc_status: string;
  profile_image: string;
  notify_transactions: boolean;
  notify_security: boolean;
  notify_announcements: boolean;
};

type KycRecord = {
  id: number;
  legal_full_name: string;
  document_type: string;
  status: string;
  reviewer_notes: string;
  document_url: string;
  document_back_url: string;
  proof_of_address_url: string;
  created_at: string;
};

const emptyProfile: Profile = {
  email: "",
  first_name: "",
  middle_name: "",
  last_name: "",
  phone: "",
  date_of_birth: null,
  country: "",
  address_line1: "",
  address_line2: "",
  city: "",
  state: "",
  postal_code: "",
  timezone: "",
  customer_number: "",
  kyc_status: "",
  profile_image: "",
  notify_transactions: true,
  notify_security: true,
  notify_announcements: true,
};

export function SettingsPage() {
  usePageMeta("Settings", "Manage your Bellmont profile, password, uploads, and identity verification.");
  const setUser = useAuth((state) => state.setUser);
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [records, setRecords] = useState<KycRecord[]>([]);
  const [status, setStatus] = useState("");
  const [loaded, setLoaded] = useState(false);
  const zoneOptions = useMemo(() => timeZoneOptions(profile.timezone), [profile.timezone]);

  async function refresh() {
    const [profileRes, kycRes, me] = await Promise.all([
      api.get("/api/v1/customers/profile/"),
      api.get("/api/v1/customers/kyc/"),
      api.get("/api/v1/auth/me/"),
    ]);
    setProfile({ ...emptyProfile, ...profileRes.data, timezone: profileRes.data.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone });
    setRecords(kycRes.data.records || []);
    setUser(me.data);
    setLoaded(true);
  }

  useEffect(() => {
    void refresh().catch((error) => setStatus(apiMessage(error)));
    // Load the signed-in profile once when Settings opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const response = await api.patch("/api/v1/customers/profile/", form);
      setProfile({ ...emptyProfile, ...response.data });
      const me = await api.get("/api/v1/auth/me/");
      setUser(me.data);
      setStatus("Profile updated.");
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }

  async function savePreferences(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const response = await api.patch("/api/v1/customers/settings/", {
        notify_transactions: profile.notify_transactions,
        notify_security: profile.notify_security,
        notify_announcements: profile.notify_announcements,
        timezone: profile.timezone,
      });
      setProfile({ ...emptyProfile, ...response.data });
      setStatus("Notification preferences saved.");
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const passwordForm = event.currentTarget;
      const response = await api.post("/api/v1/auth/change-password/", form);
      setStatus(response.data.detail);
      passwordForm.reset();
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const response = await api.post("/api/v1/customers/profile-image/", new FormData(event.currentTarget));
      setProfile({ ...emptyProfile, ...response.data });
      const me = await api.get("/api/v1/auth/me/");
      setUser(me.data);
      setStatus("Profile picture uploaded.");
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }

  async function kyc(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const form = event.currentTarget;
      await api.post("/api/v1/customers/kyc/", new FormData(form));
      setStatus("Identity documents submitted for review.");
      form.reset();
      await refresh();
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }

  if (!loaded) return <p className="muted">Loading settings…</p>;

  return (
    <div className="portal-stack">
      <PageIntro
        eyebrow="Account"
        title="Settings"
        copy="Update your profile, photograph, password, alerts, and the detailed KYC record used for compliance review."
      />
      {status ? <p className="notice">{status}</p> : null}

      <section className="split-panel">
        <form className="card portal-panel" onSubmit={save}>
          <h2>Profile</h2>
          <p className="muted">{profile.email} · {profile.customer_number}</p>
          <div className="grid-2">
            <TextInput label="First name" name="first_name" value={profile.first_name} onChange={(event) => setProfile({ ...profile, first_name: event.target.value })} />
            <TextInput label="Middle name" name="middle_name" value={profile.middle_name} onChange={(event) => setProfile({ ...profile, middle_name: event.target.value })} />
            <TextInput label="Last name" name="last_name" value={profile.last_name} onChange={(event) => setProfile({ ...profile, last_name: event.target.value })} />
            <TextInput label="Phone" name="phone" placeholder="+1 (202) 555-0123" value={profile.phone || ""} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} />
            <TextInput label="Country" name="country" value={profile.country} onChange={(event) => setProfile({ ...profile, country: event.target.value })} />
            <TextInput label="Address" name="address_line1" value={profile.address_line1} onChange={(event) => setProfile({ ...profile, address_line1: event.target.value })} />
            <TextInput label="Address line 2" name="address_line2" value={profile.address_line2} onChange={(event) => setProfile({ ...profile, address_line2: event.target.value })} />
            <TextInput label="City" name="city" value={profile.city} onChange={(event) => setProfile({ ...profile, city: event.target.value })} />
            <TextInput label="State" name="state" value={profile.state} onChange={(event) => setProfile({ ...profile, state: event.target.value })} />
            <TextInput label="Postal code" name="postal_code" value={profile.postal_code} onChange={(event) => setProfile({ ...profile, postal_code: event.target.value })} />
            <SelectInput label="Location / time zone" name="timezone" value={profile.timezone} onChange={(event) => setProfile({ ...profile, timezone: event.target.value })}>
              {zoneOptions.map((zone) => <option key={zone.value} value={zone.value}>{zone.label}</option>)}
            </SelectInput>
          </div>
          <PasswordInput label="Password to confirm phone changes" name="password" />
          <button className="btn btn-primary" type="submit">Save profile</button>
        </form>

        <div className="portal-stack">
          <form className="card portal-panel" onSubmit={upload}>
            <h2>Profile picture</h2>
            {profile.profile_image ? <img className="profile-preview" src={profile.profile_image} alt="Current profile" /> : <p className="muted">No photograph uploaded yet.</p>}
            <label className="file-drop">
              <span>Choose a JPG, PNG, or WEBP image up to 2 MB</span>
              <input type="file" name="profile_image" accept="image/jpeg,image/png,image/webp" required />
            </label>
            <button className="btn btn-primary" type="submit">Upload</button>
          </form>

          <form className="card portal-panel" onSubmit={changePassword}>
            <h2>Change password</h2>
            <PasswordInput label="Current password" name="current_password" required />
            <PasswordInput label="New password" name="password" required />
            <PasswordInput label="Confirm password" name="password_confirm" required />
            <button className="btn btn-primary" type="submit">Change password</button>
          </form>

          <form className="card portal-panel" onSubmit={savePreferences}>
            <h2>Notifications</h2>
            <label className="check-row"><input type="checkbox" checked={profile.notify_transactions} onChange={(event) => setProfile({ ...profile, notify_transactions: event.target.checked })} /> Transaction alerts</label>
            <label className="check-row"><input type="checkbox" checked={profile.notify_security} onChange={(event) => setProfile({ ...profile, notify_security: event.target.checked })} /> Security alerts</label>
            <label className="check-row"><input type="checkbox" checked={profile.notify_announcements} onChange={(event) => setProfile({ ...profile, notify_announcements: event.target.checked })} /> Announcements</label>
            <button className="btn btn-primary" type="submit">Save preferences</button>
          </form>
        </div>
      </section>

      <section className="card portal-panel" id="kyc">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Compliance</p>
            <h2>Identity verification</h2>
            <p className="muted">Submit a complete KYC record. Uploaded documents are stored for administrator review.</p>
          </div>
          <StatusPill value={profile.kyc_status || "unverified"} />
        </div>
        <form className="kyc-form" onSubmit={kyc}>
          <div className="grid-2">
            <TextInput label="Legal full name" name="legal_full_name" required />
            <TextInput label="Date of birth" name="date_of_birth" type="date" required />
            <TextInput label="Nationality" name="nationality" required />
            <TextInput label="Occupation" name="occupation" required />
            <TextInput label="Residential address" name="residential_address" required />
            <TextInput label="Issuing country" name="issuing_country" required />
            <SelectInput label="Document type" name="document_type" defaultValue="passport">
              <option value="passport">Passport</option>
              <option value="national_id">National ID</option>
              <option value="drivers_license">Driver licence</option>
              <option value="residence_permit">Residence permit</option>
            </SelectInput>
            <TextInput label="Document number" name="document_number" required />
            <TextInput label="Document expiry" name="expiry_date" type="date" required />
          </div>
          <div className="grid-3">
            <label className="file-drop"><span>Front of identity document</span><input type="file" name="document_image" accept="image/jpeg,image/png,image/webp,application/pdf" required /></label>
            <label className="file-drop"><span>Back of identity document</span><input type="file" name="document_back" accept="image/jpeg,image/png,image/webp,application/pdf" /></label>
            <label className="file-drop"><span>Proof of address</span><input type="file" name="proof_of_address" accept="image/jpeg,image/png,image/webp,application/pdf" /></label>
          </div>
          <button className="btn btn-primary" type="submit">Submit KYC</button>
        </form>
        <div className="kyc-history">
          <h3>Submitted records</h3>
          {records.length === 0 ? <EmptyState title="No KYC submission yet." copy="Complete the form above to send documents for review." /> : records.map((record) => (
            <article className="history-card" key={record.id}>
              <div className="panel-head">
                <strong>{record.legal_full_name || record.document_type}</strong>
                <StatusPill value={record.status} />
              </div>
              <p className="muted">{formatWhen(record.created_at)}</p>
              {record.reviewer_notes ? <p>{record.reviewer_notes}</p> : null}
              <div className="doc-row">
                {record.document_url ? <a href={record.document_url} target="_blank" rel="noreferrer">Front document</a> : null}
                {record.document_back_url ? <a href={record.document_back_url} target="_blank" rel="noreferrer">Back document</a> : null}
                {record.proof_of_address_url ? <a href={record.proof_of_address_url} target="_blank" rel="noreferrer">Proof of address</a> : null}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function SecurityPage() {
  usePageMeta("Security", "Update password, PIN, and multi-factor authentication.");
  const [status, setStatus] = useState("");
  const [secret, setSecret] = useState("");
  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const response = await api.post("/api/v1/auth/change-password/", form);
      setStatus(response.data.detail);
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }
  async function changePin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const response = await api.post("/api/v1/auth/pin/", form);
      setStatus(response.data.detail);
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }
  async function startMfa() {
    try {
      const response = await api.post("/api/v1/auth/mfa/setup/");
      setSecret(response.data.secret);
      setStatus(response.data.detail);
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }
  async function enableMfa() {
    const otp = (document.getElementById("otp") as HTMLInputElement).value;
    try {
      const response = await api.post("/api/v1/auth/mfa/confirm/", { otp });
      setStatus(response.data.detail);
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }
  return (
    <div className="portal-stack">
      <PageIntro eyebrow="Account" title="Security" copy="Change your password, set a transaction PIN, and add an authenticator for sign-in." />
      {status ? <p className="notice">{status}</p> : null}
      <section className="split-panel">
        <form className="card portal-panel" onSubmit={changePassword}>
          <h2>Password</h2>
          <PasswordInput label="Current password" name="current_password" required />
          <PasswordInput label="New password" name="password" required />
          <PasswordInput label="Confirm password" name="password_confirm" required />
          <button className="btn btn-primary" type="submit">Change password</button>
        </form>
        <div className="portal-stack">
          <form className="card portal-panel" onSubmit={changePin}>
            <h2>Transaction PIN</h2>
            <TextInput label="Current PIN" name="current_pin" />
            <PasswordInput label="Password" name="password" />
            <TextInput label="New PIN" name="pin" required />
            <button className="btn btn-primary" type="submit">Save PIN</button>
          </form>
          <div className="card portal-panel">
            <h2>Authenticator</h2>
            <p className="muted">Start setup, store the secret in your authenticator app, then confirm with a code.</p>
            <button className="btn btn-ghost" type="button" onClick={() => void startMfa()}>Start setup</button>
            {secret ? <p>Secret: {secret}</p> : null}
            <TextInput label="Confirm code" name="otp" id="otp" />
            <button className="btn btn-primary" type="button" onClick={() => void enableMfa()}>Enable MFA</button>
          </div>
        </div>
      </section>
    </div>
  );
}

export function NotificationsPage() {
  usePageMeta("Notifications", "Review Bellmont account notifications.");
  const [items, setItems] = useState<Record<string, string | boolean>[]>([]);
  const [error, setError] = useState("");
  async function load() {
    const response = await api.get("/api/v1/notifications/");
    setItems(response.data.results || []);
  }
  useEffect(() => { void load().catch((err) => setError(apiMessage(err))); }, []);
  return (
    <div className="portal-stack">
      <PageIntro
        eyebrow="Account"
        title="Notifications"
        copy="Account, security, transfer, and review messages for this customer profile."
        actions={<button className="btn btn-ghost" type="button" onClick={async () => { await api.post("/api/v1/notifications/read-all/"); await load(); }}>Mark all read</button>}
      />
      <section className="card portal-panel">
        {error ? <p>{error}</p> : items.length === 0 ? <EmptyState title="No notifications yet." copy="Account messages will appear here." /> : items.map((item) => (
          <article className={`note-row ${item.is_read ? "read" : ""}`} key={String(item.id)}>
            <div>
              <strong>{String(item.title)}</strong>
              <p>{String(item.body)}</p>
              <small>{formatWhen(String(item.created_at))}</small>
            </div>
            {!item.is_read ? <button className="btn btn-ghost" type="button" onClick={async () => { await api.post(`/api/v1/notifications/${item.id}/read/`); await load(); }}>Mark read</button> : <StatusPill value="read" />}
          </article>
        ))}
      </section>
    </div>
  );
}

export function SupportPage() {
  usePageMeta("Support", "Create and follow Bellmont support tickets.");
  const [tickets, setTickets] = useState<Record<string, string>[]>([]);
  const [active, setActive] = useState<Record<string, unknown> | null>(null);
  const [status, setStatus] = useState("");
  async function load() {
    const response = await api.get("/api/v1/support/tickets/");
    setTickets(response.data.results || []);
  }
  useEffect(() => { void load().catch((error) => setStatus(apiMessage(error))); }, []);
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      const data = new FormData(form);
      const attachment = data.get("attachment");
      if (attachment instanceof File && attachment.size === 0) data.delete("attachment");
      await api.post("/api/v1/support/tickets/", data);
      setStatus("Ticket created.");
      form.reset();
      await load();
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }
  return (
    <div className="portal-stack">
      <PageIntro eyebrow="Support" title="Support tickets" copy="Open a ticket for account, transfer, card, loan, or technical help, then follow the conversation here." />
      <section className="split-panel">
        <form className="card portal-panel" onSubmit={create}>
          <h2>New ticket</h2>
          <SelectInput label="Category" name="category" defaultValue="account">
            {["account", "transfer", "card", "loan", "technical", "other"].map((item) => <option key={item} value={item}>{item}</option>)}
          </SelectInput>
          <TextInput label="Subject" name="subject" required />
          <TextArea label="Describe the issue" name="body" required />
          <label className="file-drop"><span>Optional attachment up to 4 MB</span><input type="file" name="attachment" /></label>
          <button className="btn btn-primary" type="submit">Create ticket</button>
          {status ? <p>{status}</p> : null}
        </form>
        <div className="card portal-panel">
          <h2>Your tickets</h2>
          {tickets.length === 0 ? <EmptyState title="No tickets yet." copy="Created tickets will appear here." /> : tickets.map((ticket) => (
            <button key={ticket.id} className="ticket-row" type="button" onClick={async () => {
              const response = await api.get(`/api/v1/support/tickets/${ticket.id}/`);
              setActive(response.data);
            }}>
              <strong>{ticket.reference}</strong>
              <span>{ticket.subject}</span>
              <StatusPill value={ticket.status} />
            </button>
          ))}
          {active ? (
            <div className="ticket-thread">
              <h3>{String(active.subject)}</h3>
              {(active.messages as { id: number; author: string; body: string; attachment?: string }[]).map((message) => (
                <article key={message.id} className="history-card">
                  <strong>{message.author}</strong>
                  <p>{message.body}</p>
                  {message.attachment ? <a href={message.attachment} target="_blank" rel="noreferrer">Open attachment</a> : null}
                </article>
              ))}
              <form onSubmit={async (event) => {
                event.preventDefault();
                const body = new FormData(event.currentTarget).get("body");
                try {
                  const response = await api.post(`/api/v1/support/tickets/${active.id}/reply/`, { body });
                  setActive(response.data);
                } catch (error) {
                  setStatus(apiMessage(error));
                }
              }}>
                <TextArea label="Reply" name="body" required />
                <button className="btn btn-primary" type="submit">Send reply</button>
              </form>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
