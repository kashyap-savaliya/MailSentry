import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import EmailForm from "./components/EmailForm.jsx";
import ResultCard from "./components/ResultCard.jsx";
import BatchUpload from "./components/BatchUpload.jsx";
import History from "./components/History.jsx";
import ThemeToggle from "./components/ThemeToggle.jsx";
import { IconMail, IconAlert } from "./components/icons.jsx";

import { useTheme } from "./hooks/useTheme.js";
import { useHistory } from "./hooks/useHistory.js";
import { verifyEmail } from "./api.js";
import { reportsToCsv, downloadCsv } from "./utils/csv.js";

const TABS = [
  { id: "single", label: "Single" },
  { id: "batch", label: "Bulk / CSV" },
  { id: "history", label: "History" },
];

export default function App() {
  const { theme, toggle } = useTheme();
  const { history, add, addMany, clear } = useHistory();

  const [tab, setTab] = useState("single");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  // Auto-dismiss the toast.
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2000);
    return () => clearTimeout(t);
  }, [toast]);

  // --- Single verification ---------------------------------------------------
  const handleVerify = useCallback(
    async (email) => {
      setError("");
      setLoading(true);
      setReport(null);
      try {
        const result = await verifyEmail(email);
        setReport(result);
        add(result);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [add]
  );

  // --- Clipboard -------------------------------------------------------------
  const handleCopy = useCallback(async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setToast("Copied to clipboard");
    } catch {
      setToast("Could not copy");
    }
  }, []);

  // --- CSV export ------------------------------------------------------------
  const exportOne = useCallback((r) => {
    downloadCsv(reportsToCsv([r]), `mailsentry-${r.email.replace(/[^a-z0-9]/gi, "_")}.csv`);
  }, []);

  const exportHistory = useCallback(() => {
    if (history.length) downloadCsv(reportsToCsv(history), "mailsentry-history.csv");
  }, [history]);

  // Selecting a history item re-opens it in the single view.
  const selectFromHistory = useCallback((r) => {
    setReport(r);
    setError("");
    setTab("single");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  return (
    <div className="app">
      {/* Top bar */}
      <header className="topbar">
        <div className="brand">
          <div className="brand__logo">
            <IconMail width={22} height={22} stroke="#fff" />
          </div>
          <div>
            <div className="brand__name">MailSentry</div>
            <div className="brand__tag">Email verification, done right</div>
          </div>
        </div>
        <ThemeToggle theme={theme} onToggle={toggle} />
      </header>

      {/* Hero */}
      <section className="hero">
        <h1>
          Verify any email with <span className="accent">real</span> deliverability checks
        </h1>
        <p>
          Syntax, domain &amp; MX lookups, live SMTP probing, disposable and role-based
          detection — with a clear confidence score. No emails are ever sent.
        </p>
      </section>

      {/* Tabs */}
      <div className="tabs-wrap">
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              className={`tab ${tab === t.id ? "is-active" : ""}`}
              onClick={() => setTab(t.id)}
              role="tab"
              aria-selected={tab === t.id}
            >
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Panels */}
      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.25 }}
        >
          {tab === "single" && (
            <>
              <EmailForm onVerify={handleVerify} loading={loading} />

              <AnimatePresence>
                {error && (
                  <motion.div
                    className="card"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    style={{ marginTop: 22, padding: 18 }}
                  >
                    <div className="banner" style={{ marginTop: 0 }}>
                      <IconAlert width={16} height={16} /> {error}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {report && !loading && (
                <ResultCard report={report} onCopy={handleCopy} onExport={exportOne} />
              )}
            </>
          )}

          {tab === "batch" && <BatchUpload onComplete={addMany} />}

          {tab === "history" && (
            <History
              history={history}
              onSelect={selectFromHistory}
              onClear={clear}
              onExport={exportHistory}
            />
          )}
        </motion.div>
      </AnimatePresence>

      {/* Footer */}
      <footer className="footer">
        A tool by{" "}
        <a
          className="footer__link"
          href="https://www.kashyapsavaliya.com/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Kashyap Savaliya
        </a>
      </footer>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            className="toast"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
