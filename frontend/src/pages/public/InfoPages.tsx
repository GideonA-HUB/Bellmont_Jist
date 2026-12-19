import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import api, { apiMessage } from "../../api/client";
import { TextArea, TextInput } from "../../components/forms/Fields";
import { usePageMeta } from "../../hooks/usePageMeta";

export function InfoPage({ title, description, body }: { title: string; description: string; body: string[] }) {
  usePageMeta(title, description);
  return (
    <section className="section">
      <h1>{title}</h1>
      <p className="lead">{description}</p>
      {body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      <Link className="btn btn-primary" to="/register">Open an Account</Link>
    </section>
  );
}

export function ContactPage() {
  usePageMeta("Contact Us", "Contact Bellmont Trust Bank support.");
  const [status, setStatus] = useState("");
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const response = await api.post("/api/v1/content/contact/", Object.fromEntries(form.entries()));
      setStatus(response.data.detail);
      event.currentTarget.reset();
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }
  return (
    <section className="section">
      <h1>Contact Us</h1>
      <p className="lead">Send a message and the support desk will reply to the email you provide.</p>
      <form className="card auth-form" style={{ padding: 22 }} onSubmit={onSubmit}>
        <TextInput label="Name" name="name" required />
        <TextInput label="Email" name="email" type="email" required />
        <TextInput label="Phone" name="phone" />
        <TextInput label="Subject" name="subject" required />
        <TextArea label="Message" name="message" required />
        <button className="btn btn-primary" type="submit">Send message</button>
        {status ? <p>{status}</p> : null}
      </form>
    </section>
  );
}
