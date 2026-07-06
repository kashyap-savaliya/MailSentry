import { motion } from "framer-motion";

import { IconClock, IconTrash, IconDownload } from "./icons.jsx";

/** Format an ISO timestamp as a short, human-friendly time. */
function formatTime(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

/**
 * Persisted verification history list (bonus feature). Clicking an item
 * re-opens its full report via `onSelect`.
 */
export default function History({ history, onSelect, onClear, onExport }) {
  if (!history.length) {
    return (
      <div className="card empty">
        <IconClock />
        <div>No verifications yet. Your history will appear here.</div>
      </div>
    );
  }

  return (
    <>
      <div className="section-head">
        <h2>History</h2>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="btn btn--ghost" onClick={onExport}>
            <IconDownload width={15} height={15} /> Export all
          </button>
          <button className="btn btn--ghost" onClick={onClear}>
            <IconTrash width={15} height={15} /> Clear
          </button>
        </div>
      </div>

      <div className="card">
        {history.map((r, i) => (
          <motion.div
            key={`${r.email}-${r.checkedAt}`}
            className="history-item"
            onClick={() => onSelect(r)}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: Math.min(i * 0.03, 0.3) }}
          >
            <span className={`dot is-${r.verdict}`} />
            <span className="em">{r.email}</span>
            <span className="sc" style={{ color: `var(--${scoreVar(r.verdict)})` }}>
              {r.score}
            </span>
            <span className="tm">{formatTime(r.checkedAt)}</span>
          </motion.div>
        ))}
      </div>
    </>
  );
}

function scoreVar(verdict) {
  if (verdict === "valid") return "ok";
  if (verdict === "unverified") return "info";
  if (verdict === "risky") return "warn";
  return "bad";
}
