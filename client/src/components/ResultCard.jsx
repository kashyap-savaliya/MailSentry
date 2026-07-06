import { motion } from "framer-motion";

import CheckRow from "./CheckRow.jsx";
import ScoreRing from "./ScoreRing.jsx";
import {
  IconCheckCircle,
  IconX,
  IconAlert,
  IconType,
  IconHelp,
  IconGlobe,
  IconServer,
  IconMail,
  IconShield,
  IconUsers,
  IconCopy,
  IconDownload,
} from "./icons.jsx";

/** Map the SMTP status enum to a display status + short label. */
function smtpDisplay(smtp) {
  switch (smtp.status) {
    case "deliverable":
      return { status: "ok", pill: "Accepted", text: smtp.message };
    case "undeliverable":
      return { status: "bad", pill: "Rejected", text: smtp.message };
    case "catch_all":
      return { status: "warn", pill: "Catch-all", text: smtp.message };
    case "unreachable":
      return { status: "warn", pill: "Unreachable", text: smtp.message };
    case "unknown":
      return { status: "warn", pill: "Inconclusive", text: smtp.message };
    case "skipped":
    default:
      return { status: "muted", pill: "Skipped", text: smtp.message };
  }
}

/**
 * Full verification report card for a single email.
 *
 * @param {object}   props.report   Report object from the API.
 * @param {Function} props.onCopy   Called with a string to copy to clipboard.
 * @param {Function} props.onExport Called to export this single report as CSV.
 */
export default function ResultCard({ report, onCopy, onExport }) {
  const { checks, verdict, score, email, explanation } = report;

  const verdictMeta = {
    valid: { icon: IconCheckCircle, label: "Valid" },
    unverified: { icon: IconHelp, label: "Unverified" },
    risky: { icon: IconAlert, label: "Risky" },
    invalid: { icon: IconX, label: "Invalid" },
  }[verdict];
  const VerdictIcon = verdictMeta.icon;

  const smtp = smtpDisplay(checks.smtp);

  // Build a plain-text summary for the copy-to-clipboard action.
  const copyText = [
    `Email: ${email}`,
    `Result: ${verdictMeta.label} (${score}/100)`,
    `Syntax: ${checks.syntax.valid ? "valid" : "invalid"}`,
    `Domain exists: ${checks.domain.exists ? "yes" : "no"}`,
    `MX records: ${checks.mx.found ? "found" : "none"}`,
    `SMTP: ${checks.smtp.status}`,
    `Disposable: ${checks.disposable.isDisposable ? "yes" : "no"}`,
    `Role-based: ${checks.roleBased.isRoleBased ? "yes" : "no"}`,
    `Summary: ${explanation}`,
  ].join("\n");

  return (
    <motion.div
      className="card result"
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
    >
      {/* Header: verdict badge, email, score ring */}
      <div className="result__head">
        <div className={`result__badge is-${verdict}`}>
          <VerdictIcon />
        </div>
        <div className="result__title">
          <div className="result__email">{email}</div>
          <div className={`result__verdict is-${verdict}`}>
            <VerdictIcon width={15} height={15} />
            {verdictMeta.label}
          </div>
        </div>
        <ScoreRing score={score} verdict={verdict} />
      </div>

      {/* Plain-English explanation */}
      <div className="result__explain">{explanation}</div>

      {/* Detailed checks */}
      <div className="checks">
        <CheckRow
          index={0}
          icon={IconType}
          label="Email Format"
          status={checks.syntax.valid ? "ok" : "bad"}
          pill={checks.syntax.valid ? "Valid" : "Invalid"}
          value={checks.syntax.reason}
        />
        <CheckRow
          index={1}
          icon={IconGlobe}
          label="Domain"
          status={checks.domain.exists ? "ok" : "bad"}
          pill={checks.domain.exists ? "Exists" : "Not found"}
          value={checks.domain.reason}
        />
        <CheckRow
          index={2}
          icon={IconServer}
          label="MX Records"
          status={checks.mx.found ? "ok" : checks.domain.exists ? "warn" : "bad"}
          pill={checks.mx.found ? `${checks.mx.records.length} found` : "None"}
          value={
            checks.mx.found && checks.mx.records.length ? (
              <>
                {checks.mx.reason}{" "}
                <code>{checks.mx.records[0].exchange}</code>
              </>
            ) : (
              checks.mx.reason
            )
          }
        />
        <CheckRow
          index={3}
          icon={IconMail}
          label="SMTP Verification"
          status={smtp.status}
          pill={smtp.pill}
          value={
            <>
              {smtp.text}
              {checks.smtp.code ? (
                <>
                  {" "}
                  <code>code {checks.smtp.code}</code>
                </>
              ) : null}
            </>
          }
        />
        <CheckRow
          index={4}
          icon={IconShield}
          label="Disposable Email"
          status={checks.disposable.isDisposable ? "bad" : "ok"}
          pill={checks.disposable.isDisposable ? "Disposable" : "Genuine"}
          value={checks.disposable.reason}
        />
        <CheckRow
          index={5}
          icon={IconUsers}
          label="Role-based Email"
          status={checks.roleBased.isRoleBased ? "warn" : "ok"}
          pill={checks.roleBased.isRoleBased ? "Role account" : "Personal"}
          value={checks.roleBased.reason}
        />
      </div>

      {/* Actions */}
      <div className="result__actions">
        <button className="btn btn--ghost" onClick={() => onCopy(copyText)}>
          <IconCopy width={16} height={16} /> Copy result
        </button>
        <button className="btn btn--ghost" onClick={() => onExport(report)}>
          <IconDownload width={16} height={16} /> Export CSV
        </button>
      </div>
    </motion.div>
  );
}
