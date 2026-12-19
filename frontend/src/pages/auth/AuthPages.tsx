import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api, { apiErrors, apiMessage } from "../../api/client";
import AuthShell from "../../components/auth/AuthShell";
import BrandLogo from "../../components/common/BrandLogo";
import SnakeLoader from "../../components/common/SnakeLoader";
import { PasswordInput, TextInput } from "../../components/forms/Fields";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useAuth } from "../../stores/auth";

const REGISTER_STEPS: Record<number, string[]> = {
  1: ["first_name", "middle_name", "last_name", "email", "phone", "date_of_birth"],
  2: ["country", "address_line1", "address_line2", "city", "state", "postal_code", "currency", "timezone"],
  3: ["password", "password_confirm", "transaction_pin", "terms_accepted"],
};

const PHONE_PLACEHOLDER = "+1 (202) 555-0123";

function normalizePhone(value: string) {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (!trimmed.startsWith("+") && digits.length === 10) return `+1${digits}`;
  if (!trimmed.startsWith("+") && digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return trimmed.startsWith("+") ? `+${digits}` : digits;
}

function looksLikePhone(value: string) {
  return /^\+?\d{7,15}$/.test(value);
}

function isAdult(value: string) {
  const born = new Date(`${value}T00:00:00`);
  if (Number.isNaN(born.getTime())) return false;
  const today = new Date();
  let age = today.getFullYear() - born.getFullYear();
  const monthDelta = today.getMonth() - born.getMonth();
  if (monthDelta < 0 || (monthDelta === 0 && today.getDate() < born.getDate())) age -= 1;
  return age >= 18;
}

function passwordProblem(value: string) {
  if (value.length < 10) return "Use at least 10 characters.";
  if (!/[A-Z]/.test(value) || !/[a-z]/.test(value) || !/\d/.test(value) || !/[^A-Za-z0-9]/.test(value)) {
    return "Password must include an uppercase letter, a lowercase letter, a number, and a symbol.";
  }
  return "";
}

function flattenErrors(errors: Record<string, string[] | string>) {
  return Object.values(errors).flatMap((value) => (Array.isArray(value) ? value : [value])).filter(Boolean);
}

function stepForErrors(errors: Record<string, string[] | string>) {
  for (const step of [1, 2, 3]) {
    if (REGISTER_STEPS[step].some((field) => errors[field])) return step;
  }
  return 3;
}

export function LoginPage() {
  usePageMeta("Login", "Sign in to Bellmont Trust Bank online banking.");
  const login = useAuth((state) => state.login);
  const navigate = useNavigate();
  const location = useLocation();
  const registeredEmail = typeof location.state === "object" && location.state && "email" in location.state ? String(location.state.email || "") : "";
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mfa, setMfa] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await login({
        email: String(form.get("email")),
        password: String(form.get("password")),
        remember_me: form.get("remember_me") === "on",
        otp: String(form.get("otp") || ""),
      });
      navigate("/app");
    } catch (err) {
      const message = apiMessage(err);
      setError(message);
      if (message.toLowerCase().includes("authenticator")) setMfa(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      image="/images/personal-hero.jpg"
      alt="Smiling customer checking her phone at home"
      eyebrow="Online banking"
      title="Welcome back."
      copy="Sign in to review balances, move money, and manage your Bellmont account from a calm, secure portal."
    >
      <BrandLogo />
      <p className="eyebrow">Secure sign in</p>
      <h2>Online banking login</h2>
      <p className="muted">Use the email and password on your Bellmont account. We will never ask for your password by phone or email.</p>
      <form className="auth-form" onSubmit={onSubmit}>
        <TextInput label="Email" name="email" type="email" required autoComplete="username" defaultValue={registeredEmail} />
        <PasswordInput label="Password" name="password" required autoComplete="current-password" />
        {mfa ? <TextInput label="Authenticator code" name="otp" inputMode="numeric" autoComplete="one-time-code" /> : null}
        <label className="auth-check"><input type="checkbox" name="remember_me" /> Remember me</label>
        {error ? <p className="error">{error}</p> : null}
        <button className="btn btn-primary" disabled={busy} type="submit">{busy ? <SnakeLoader size="button" /> : "Login"}</button>
        <div className="auth-links">
          <Link to="/forgot-password">Forgot password</Link>
          <Link to="/register">Open an account</Link>
        </div>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  usePageMeta("Forgot password", "Reset your Bellmont Trust Bank password.");
  const [status, setStatus] = useState("");
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get("email");
    const response = await api.post("/api/v1/auth/forgot-password/", { email });
    setStatus(response.data.detail);
  }
  return (
    <AuthShell
      image="/images/security-home.jpg"
      alt="Customer working securely on a laptop at home"
      eyebrow="Account access"
      title="Reset with care."
      copy="Enter the email on your account and we will send a reset link if the address is recognised."
    >
      <p className="eyebrow">Password help</p>
      <h2>Forgot password</h2>
      <form className="auth-form" onSubmit={onSubmit}>
        <TextInput label="Email" name="email" type="email" required autoComplete="email" />
        <button className="btn btn-primary" type="submit">Send reset link</button>
        {status ? <p className="notice success">{status}</p> : null}
        <Link to="/login">Back to login</Link>
      </form>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  usePageMeta("Reset password", "Choose a new Bellmont Trust Bank password.");
  const [status, setStatus] = useState("");
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const token = new URLSearchParams(window.location.search).get("token");
    try {
      const response = await api.post("/api/v1/auth/reset-password/", {
        token,
        password: form.get("password"),
        password_confirm: form.get("password_confirm"),
      });
      setStatus(response.data.detail);
    } catch (error) {
      setStatus(apiMessage(error));
    }
  }
  return (
    <AuthShell
      image="/images/security-hero.jpg"
      alt="Smiling customer using a laptop in a bright room"
      eyebrow="Account access"
      title="Choose a new password."
      copy="Use a long password with upper case, lower case, a number, and a symbol."
    >
      <p className="eyebrow">Password help</p>
      <h2>Reset password</h2>
      <form className="auth-form" onSubmit={onSubmit}>
        <PasswordInput label="New password" name="password" required autoComplete="new-password" />
        <PasswordInput label="Confirm password" name="password_confirm" required autoComplete="new-password" />
        <button className="btn btn-primary" type="submit">Update password</button>
        {status ? <p>{status}</p> : null}
        <Link to="/login">Back to login</Link>
      </form>
    </AuthShell>
  );
}

export function VerifyEmailPage() {
  usePageMeta("Verify email", "Confirm your Bellmont Trust Bank email address.");
  const [status, setStatus] = useState("Confirming your email…");
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    api.post("/api/v1/auth/verify-email/", { token }).then((response) => setStatus(response.data.detail)).catch((error) => setStatus(apiMessage(error)));
  }, []);
  return (
    <AuthShell
      image="/images/personal-life.jpg"
      alt="Smiling customer using a phone and laptop at home"
      eyebrow="Account opening"
      title="Confirm your email."
      copy="Email verification is the first check before identity review and online banking."
    >
      <p className="eyebrow">Account opening</p>
      <h2>Email verification</h2>
      <p>{status}</p>
      <Link className="btn btn-primary" to="/login">Continue to login</Link>
    </AuthShell>
  );
}

export function RegisterPage() {
  usePageMeta("Open an Account", "Register for Bellmont Trust Bank.");
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [errors, setErrors] = useState<Record<string, string[] | string>>({});
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({ currency: "USD" });

  function update(name: string, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  function validateStep(current: number) {
    const nextErrors: Record<string, string> = {};
    if (current === 1) {
      const phone = normalizePhone(values.phone || "");
      if (!looksLikePhone(phone)) {
        nextErrors.phone = "Enter a phone number.";
      }
      if (!values.date_of_birth || !isAdult(values.date_of_birth)) {
        nextErrors.date_of_birth = "You must be at least 18 years old to open an account.";
      }
    }
    if (current === 3) {
      const passwordIssue = passwordProblem(values.password || "");
      if (passwordIssue) nextErrors.password = passwordIssue;
      if ((values.password || "") !== (values.password_confirm || "")) {
        nextErrors.password_confirm = "Passwords do not match.";
      }
      const pin = values.transaction_pin || "";
      if (!/^\d{4}$/.test(pin)) nextErrors.transaction_pin = "Transaction PIN must be exactly 4 digits.";
      else if (["0000", "1111", "1234", "4321"].includes(pin)) {
        nextErrors.transaction_pin = "Choose a less predictable transaction PIN.";
      }
      if (values.terms_accepted !== "on") nextErrors.terms_accepted = "You must accept the terms to open an account.";
    }
    return nextErrors;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const stepErrors = validateStep(step);
    if (Object.keys(stepErrors).length) {
      setErrors(stepErrors);
      setStatus(flattenErrors(stepErrors)[0] || "Please correct the highlighted fields.");
      return;
    }
    if (step < 3) {
      setErrors({});
      setStatus("");
      setStep(step + 1);
      return;
    }
    setBusy(true);
    setErrors({});
    setStatus("");
    try {
      await api.post("/api/v1/auth/register/", {
        ...values,
        phone: normalizePhone(values.phone || ""),
        terms_accepted: values.terms_accepted === "on",
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      navigate("/login", { replace: true, state: { email: values.email || "" } });
    } catch (error) {
      const nextErrors = apiErrors(error);
      setErrors(nextErrors);
      const messages = flattenErrors(nextErrors);
      setStatus(messages[0] || apiMessage(error));
      setStep(stepForErrors(nextErrors));
    } finally {
      setBusy(false);
    }
  }

  const fieldError = (name: string) => {
    const value = errors[name];
    return Array.isArray(value) ? value[0] : value;
  };

  return (
    <AuthShell
      image="/images/personal-phone.jpg"
      alt="Smiling customer checking her phone while sitting on a sofa"
      eyebrow="Open an account"
      title="Start with a few careful steps."
      copy="Share your details, verify your email, then complete identity review before money movement opens."
    >
      <p className="eyebrow">Step {step} of 3</p>
      <h2>Create your Bellmont account</h2>
      <p className="muted">This sandbox account opening is for demonstration. It is not live deposit-taking.</p>
      <div className="steps" aria-hidden="true"><span className={step >= 1 ? "on" : ""} /><span className={step >= 2 ? "on" : ""} /><span className={step >= 3 ? "on" : ""} /></div>
      <div className="step-labels">
        <span className={step === 1 ? "on" : ""}>Your details</span>
        <span className={step === 2 ? "on" : ""}>Address</span>
        <span className={step === 3 ? "on" : ""}>Security</span>
      </div>
      <form className="auth-form" onSubmit={onSubmit}>
        {step === 1 ? (
          <>
            <TextInput label="First name" name="first_name" required value={values.first_name || ""} onChange={(e) => update("first_name", e.target.value)} error={fieldError("first_name")} />
            <TextInput label="Middle name" name="middle_name" value={values.middle_name || ""} onChange={(e) => update("middle_name", e.target.value)} error={fieldError("middle_name")} />
            <TextInput label="Last name" name="last_name" required value={values.last_name || ""} onChange={(e) => update("last_name", e.target.value)} error={fieldError("last_name")} />
            <TextInput label="Email" name="email" type="email" required value={values.email || ""} onChange={(e) => update("email", e.target.value)} error={fieldError("email")} />
            <TextInput label="Phone" name="phone" placeholder={PHONE_PLACEHOLDER} required value={values.phone || ""} onChange={(e) => update("phone", e.target.value)} error={fieldError("phone")} />
            <TextInput label="Date of birth" name="date_of_birth" type="date" required value={values.date_of_birth || ""} onChange={(e) => update("date_of_birth", e.target.value)} error={fieldError("date_of_birth")} />
          </>
        ) : null}
        {step === 2 ? (
          <>
            <TextInput label="Country of residence" name="country" required value={values.country || ""} onChange={(e) => update("country", e.target.value)} error={fieldError("country")} />
            <TextInput label="Residential address" name="address_line1" required value={values.address_line1 || ""} onChange={(e) => update("address_line1", e.target.value)} error={fieldError("address_line1")} />
            <TextInput label="Address line 2" name="address_line2" value={values.address_line2 || ""} onChange={(e) => update("address_line2", e.target.value)} />
            <TextInput label="City" name="city" required value={values.city || ""} onChange={(e) => update("city", e.target.value)} error={fieldError("city")} />
            <TextInput label="State" name="state" value={values.state || ""} onChange={(e) => update("state", e.target.value)} />
            <TextInput label="Postal code" name="postal_code" value={values.postal_code || ""} onChange={(e) => update("postal_code", e.target.value)} />
            <label className="field">Currency
              <select name="currency" value={values.currency || "USD"} onChange={(e) => update("currency", e.target.value)}>
                <option>USD</option><option>EUR</option><option>GBP</option><option>CAD</option><option>AUD</option>
              </select>
            </label>
          </>
        ) : null}
        {step === 3 ? (
          <>
            <PasswordInput label="Password" name="password" required value={values.password || ""} onChange={(e) => update("password", e.target.value)} error={fieldError("password")} />
            <p className="muted auth-hint">Use at least 10 characters with upper case, lower case, a number, and a symbol.</p>
            <PasswordInput label="Confirm password" name="password_confirm" required value={values.password_confirm || ""} onChange={(e) => update("password_confirm", e.target.value)} error={fieldError("password_confirm")} />
            <TextInput label="Transaction PIN" name="transaction_pin" inputMode="numeric" maxLength={4} required value={values.transaction_pin || ""} onChange={(e) => update("transaction_pin", e.target.value)} error={fieldError("transaction_pin")} />
            <p className="muted auth-hint">Choose a 4-digit PIN that is not a simple sequence.</p>
            <label className="auth-check"><input type="checkbox" name="terms_accepted" checked={values.terms_accepted === "on"} onChange={(e) => update("terms_accepted", e.target.checked ? "on" : "")} required /> I agree to the terms and confirm I am at least 18.</label>
            {fieldError("terms_accepted") ? <span className="error">{fieldError("terms_accepted")}</span> : null}
          </>
        ) : null}
        {status ? <p className="notice auth-status" role="alert">{status}</p> : null}
        {flattenErrors(errors).length > 1 ? (
          <ul className="auth-error-list">
            {flattenErrors(errors).map((message) => <li key={message}>{message}</li>)}
          </ul>
        ) : null}
        <div className="auth-actions">
          {step > 1 ? <button className="btn btn-ghost" type="button" onClick={() => setStep(step - 1)}>Back</button> : null}
          <button className="btn btn-primary" disabled={busy} type="submit">{busy ? <SnakeLoader size="button" /> : step < 3 ? "Continue" : "Create account"}</button>
        </div>
        <Link to="/login">Already have an account?</Link>
      </form>
    </AuthShell>
  );
}
