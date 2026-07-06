import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import { IconMail, IconAlert } from "./icons.jsx";

/**
 * Single-email input form. Owns only its input value; verification and result
 * state live in the parent (App) so history/theme can be shared.
 */
export default function EmailForm({ onVerify, loading }) {
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);

  const empty = email.trim() === "";
  const showLocalError = touched && empty;

  const handleSubmit = (e) => {
    e.preventDefault();
    setTouched(true);
    if (empty || loading) return;
    onVerify(email.trim());
  };

  return (
    <form className="card verify" onSubmit={handleSubmit} noValidate>
      <div className="verify__row">
        <div className="field">
          <span className="field__icon">
            <IconMail width={20} height={20} />
          </span>
          <input
            type="email"
            inputMode="email"
            autoComplete="off"
            spellCheck="false"
            placeholder="name@company.com"
            value={email}
            disabled={loading}
            onChange={(e) => setEmail(e.target.value)}
            aria-label="Email address to verify"
          />
        </div>

        <button className="btn" type="submit" disabled={loading}>
          {loading ? (
            <>
              <span className="spinner" /> Verifying…
            </>
          ) : (
            <>Verify Email</>
          )}
        </button>
      </div>

      <div className="verify__tools">
        <span className="verify__hint">
          Real DNS/MX &amp; SMTP checks · no emails are sent
        </span>
      </div>

      <AnimatePresence>
        {showLocalError && (
          <motion.div
            className="banner"
            initial={{ opacity: 0, height: 0, marginTop: 0 }}
            animate={{ opacity: 1, height: "auto", marginTop: 14 }}
            exit={{ opacity: 0, height: 0, marginTop: 0 }}
          >
            <IconAlert width={16} height={16} /> Please enter an email address.
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}
