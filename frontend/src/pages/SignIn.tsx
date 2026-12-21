// The sign-in screen. Signed out, this is the only thing the app shows (see
// docs/specs/accounts.md): email, password, a sign-in button and a plain
// message on a bad email or password. There is no sign-up, reset or social
// sign-in. It follows the brand in both light and dark mode.
//
// Layout lives in a scoped style block here rather than in app.css, which the
// shell owns; it reuses the shared .field and .btn tokens so it matches the
// rest of the app.

import { useState, type FormEvent } from "react";
import { useAuth } from "../lib/auth";

const SIGN_IN_FAILED = "That email or password wasn't right. Try again.";

export default function SignIn() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signIn(email, password);
    } catch {
      // Supabase distinguishes causes, but the screen shows one plain message
      // so it never hints which of the two fields was wrong.
      setError(SIGN_IN_FAILED);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="signin">
      <style>{SIGN_IN_STYLES}</style>
      <form className="panel signin-card" onSubmit={handleSubmit} noValidate>
        <div className="signin-brand">
          <div className="dot">A</div>
          <div>
            <span className="signin-name">Accountable</span>
            <span className="signin-tag serif">your business, in focus</span>
          </div>
        </div>
        <h1 className="signin-title">Sign in</h1>
        <div className="field">
          <label htmlFor="signin-email">Email</label>
          <input
            id="signin-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="signin-password">Password</label>
          <input
            id="signin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>
        {error && (
          <p className="signin-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn primary signin-submit" type="submit" disabled={submitting}>
          {submitting ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}

const SIGN_IN_STYLES = `
.signin {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--page);
  padding: 24px;
}
.signin-card {
  width: 100%;
  max-width: 380px;
  padding: 28px 28px 30px;
}
.signin-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 22px;
}
.signin-brand .dot {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--sea-green);
  color: var(--midnight);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 19px;
}
.signin-name {
  color: var(--ink);
  font-weight: 600;
  font-size: 17px;
  letter-spacing: -0.2px;
  display: block;
}
.signin-tag {
  font-style: italic;
  font-size: 12.5px;
  color: var(--ink-soft);
  display: block;
  margin-top: -2px;
}
.signin-title {
  font-size: 21px;
  font-weight: 700;
  letter-spacing: -0.4px;
  margin: 0 0 18px;
  color: var(--ink);
}
.signin-error {
  color: var(--raspberry-ink);
  font-size: 13px;
  margin: 0 0 14px;
}
.signin-submit {
  width: 100%;
  padding: 11px 15px;
  font-size: 14px;
}
`;
