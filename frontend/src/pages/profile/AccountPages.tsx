import { useEffect, useState, type FormEvent } from "react";
import api, { apiMessage } from "../../api/client";
import { PasswordInput, SelectInput, TextArea, TextInput } from "../../components/forms/Fields";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useAuth } from "../../stores/auth";
import { formatWhen } from "../../utils/format";

export function SettingsPage() {
  usePageMeta("Settings", "Manage your Bellmont profile and preferences.");
  const setUser = useAuth((state) => state.setUser);
  const [profile, setProfile] = useState<Record<string, string | boolean>>({});
  const [status, setStatus] = useState("");
  useEffect(() => {
    api.get("/api/v1/customers/profile/").then((response) => setProfile(response.data));
  }, []);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const response = await api.patch("/api/v1/customers/profile/", form);
      setProfile(response.data);
      const me = await api.get("/api/v1/auth/me/");
      setUser(me.data);
      setStatus("Profile updated.");
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const response = await api.post("/api/v1/customers/profile-image/", data);
    setProfile(response.data);
  }
  async function kyc(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await api.post("/api/v1/customers/kyc/", new FormData(event.currentTarget));
      setStatus("Identity documents submitted for review.");
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }
  return (
    <section className="grid-2">
      <form className="card" style={{ padding: 22 }} onSubmit={save}>
        <h1>Profile and settings</h1>
        <TextInput label="First name" name="first_name" defaultValue={String(profile.first_name || "")} />
        <TextInput label="Last name" name="last_name" defaultValue={String(profile.last_name || "")} />
        <TextInput label="Phone" name="phone" placeholder="+1 (202) 555-0123" defaultValue={String(profile.phone || "")} />
        <PasswordInput label="Password to confirm phone changes" name="password" />
        <TextInput label="Address" name="address_line1" defaultValue={String(profile.address_line1 || "")} />
        <TextInput label="City" name="city" defaultValue={String(profile.city || "")} />
        <TextInput label="Timezone" name="timezone" defaultValue={String(profile.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone)} />
        <p>KYC status: {String(profile.kyc_status || "")}</p>
        <button className="btn btn-primary" type="submit">Save profile</button>
      </form>
      <div className="grid-2">
        <form className="card" style={{ padding: 22 }} onSubmit={upload}>
          <h2>Profile picture</h2>
          <input type="file" name="profile_image" accept="image/*" />
          <button className="btn btn-ghost" type="submit">Upload</button>
        </form>
        <form className="card" style={{ padding: 22 }} onSubmit={kyc}>
          <h2>Identity verification</h2>
          <SelectInput label="Document type" name="document_type" defaultValue="passport">
            <option value="passport">Passport</option>
            <option value="national_id">National ID</option>
            <option value="drivers_license">Driver licence</option>
          </SelectInput>
          <TextInput label="Document number" name="document_number" required />
          <input type="file" name="document_image" required />
          <button className="btn btn-primary" type="submit">Submit KYC</button>
        </form>
        {status ? <p>{status}</p> : null}
      </div>
    </section>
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
  return (
    <section className="grid-2">
      <form className="card" style={{ padding: 22 }} onSubmit={changePassword}>
        <h1>Security</h1>
        <PasswordInput label="Current password" name="current_password" required />
        <PasswordInput label="New password" name="password" required />
        <PasswordInput label="Confirm password" name="password_confirm" required />
        <button className="btn btn-primary" type="submit">Change password</button>
      </form>
      <div className="grid-2">
        <form className="card" style={{ padding: 22 }} onSubmit={changePin}>
          <h2>Transaction PIN</h2>
          <TextInput label="Current PIN" name="current_pin" />
          <TextInput label="New PIN" name="pin" required />
          <button className="btn btn-primary" type="submit">Save PIN</button>
        </form>
        <div className="card" style={{ padding: 22 }}>
          <h2>Authenticator</h2>
          <button className="btn btn-ghost" onClick={async () => {
            const response = await api.post("/api/v1/auth/mfa/setup/");
            setSecret(response.data.secret);
          }}>Start setup</button>
          {secret ? <p>Secret: {secret}</p> : null}
          <TextInput label="Confirm code" name="otp" id="otp" />
          <button className="btn btn-primary" onClick={async () => {
            const otp = (document.getElementById("otp") as HTMLInputElement).value;
            const response = await api.post("/api/v1/auth/mfa/confirm/", { otp });
            setStatus(response.data.detail);
          }}>Enable MFA</button>
        </div>
        {status ? <p>{status}</p> : null}
      </div>
    </section>
  );
}

export function NotificationsPage() {
  usePageMeta("Notifications", "Review Bellmont account notifications.");
  const [items, setItems] = useState<Record<string, string | boolean>[]>([]);
  async function load() {
    const response = await api.get("/api/v1/notifications/");
    setItems(response.data.results || []);
  }
  useEffect(() => { void load(); }, []);
  return (
    <section className="card" style={{ padding: 22 }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <h1>Notifications</h1>
        <button className="btn btn-ghost" onClick={async () => { await api.post("/api/v1/notifications/read-all/"); await load(); }}>Mark all read</button>
      </div>
      {items.length === 0 ? <p>No notifications yet.</p> : items.map((item) => (
        <article key={String(item.id)} style={{ padding: "12px 0", borderBottom: "1px solid #edf2f6", opacity: item.is_read ? 0.7 : 1 }}>
          <strong>{String(item.title)}</strong>
          <p>{String(item.body)}</p>
          <small>{formatWhen(String(item.created_at))}</small>
          {!item.is_read ? <button className="btn btn-ghost" onClick={async () => { await api.post(`/api/v1/notifications/${item.id}/read/`); await load(); }}>Mark read</button> : null}
        </article>
      ))}
    </section>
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
  useEffect(() => { void load(); }, []);
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await api.post("/api/v1/support/tickets/", new FormData(event.currentTarget));
      setStatus("Ticket created.");
      await load();
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }
  return (
    <section className="grid-2">
      <form className="card" style={{ padding: 22 }} onSubmit={create}>
        <h1>Support Tickets</h1>
        <SelectInput label="Category" name="category" defaultValue="account">
          {["account", "transfer", "card", "loan", "technical", "other"].map((item) => <option key={item}>{item}</option>)}
        </SelectInput>
        <TextInput label="Subject" name="subject" required />
        <TextArea label="Describe the issue" name="body" required />
        <input type="file" name="attachment" />
        <button className="btn btn-primary" type="submit">Create ticket</button>
        {status ? <p>{status}</p> : null}
      </form>
      <div className="card" style={{ padding: 22 }}>
        {tickets.map((ticket) => (
          <button key={ticket.id} className="btn btn-ghost" style={{ width: "100%", marginBottom: 8 }} onClick={async () => {
            const response = await api.get(`/api/v1/support/tickets/${ticket.id}/`);
            setActive(response.data);
          }}>{ticket.reference} · {ticket.subject} · {ticket.status}</button>
        ))}
        {active ? (
          <div>
            <h2>{String(active.subject)}</h2>
            {(active.messages as { id: number; author: string; body: string }[]).map((message) => (
              <p key={message.id}><strong>{message.author}:</strong> {message.body}</p>
            ))}
            <form onSubmit={async (event) => {
              event.preventDefault();
              const body = new FormData(event.currentTarget).get("body");
              const response = await api.post(`/api/v1/support/tickets/${active.id}/reply/`, { body });
              setActive(response.data);
            }}>
              <TextArea label="Reply" name="body" required />
              <button className="btn btn-primary" type="submit">Send reply</button>
            </form>
          </div>
        ) : null}
      </div>
    </section>
  );
}
