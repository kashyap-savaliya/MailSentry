import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import { verifyBatch } from "../api.js";
import { extractEmails, reportsToCsv, downloadCsv } from "../utils/csv.js";
import { IconUpload, IconDownload, IconAlert, IconX, IconCheckCircle } from "./icons.jsx";

/**
 * Batch verification via CSV/text upload (bonus feature).
 *
 * The file is parsed in the browser to extract email candidates, then sent to
 * the backend's /api/verify/batch endpoint. Results are shown in a table and
 * can be exported back to CSV.
 */
export default function BatchUpload({ onComplete }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState([]);
  const [fileName, setFileName] = useState("");

  const handleFile = async (file) => {
    setError("");
    setResults([]);
    if (!file) return;

    setFileName(file.name);
    let text;
    try {
      text = await file.text();
    } catch {
      setError("Could not read the file.");
      return;
    }

    const emails = extractEmails(text);
    if (emails.length === 0) {
      setError("No email addresses were found in that file.");
      return;
    }

    setLoading(true);
    try {
      const data = await verifyBatch(emails);
      setResults(data.results);
      onComplete?.(data.results);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFile(file);
  };

  const exportResults = () => {
    downloadCsv(reportsToCsv(results), "mailsentry-batch-results.csv");
  };

  return (
    <div>
      {/* Dropzone */}
      <div
        className={`dropzone ${dragging ? "is-drag" : ""}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        role="button"
        tabIndex={0}
      >
        <div className="dropzone__icon">
          <IconUpload width={26} height={26} />
        </div>
        <h3>Upload a CSV of email addresses</h3>
        <p>
          Drag &amp; drop a file here, or <span className="link">browse</span>. Emails are
          detected from any column.
        </p>
        {fileName && !loading && (
          <p style={{ marginTop: 8, color: "var(--text-faint)" }}>Loaded: {fileName}</p>
        )}
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.txt,text/csv,text/plain"
          hidden
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </div>

      {loading && (
        <div className="progress" style={{ marginTop: 16 }}>
          <motion.div
            className="progress__bar"
            initial={{ width: "10%" }}
            animate={{ width: ["10%", "90%"] }}
            transition={{ duration: 8, ease: "easeOut" }}
          />
        </div>
      )}

      <AnimatePresence>
        {error && (
          <motion.div
            className="banner"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <IconAlert width={16} height={16} /> {error}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Results table */}
      {results.length > 0 && (
        <>
          <div className="section-head">
            <h2>
              Results <span className="count">({results.length})</span>
            </h2>
            <button className="btn btn--ghost" onClick={exportResults}>
              <IconDownload width={15} height={15} /> Export CSV
            </button>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Verdict</th>
                  <th>Score</th>
                  <th>MX</th>
                  <th>SMTP</th>
                  <th>Disposable</th>
                  <th>Role</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r.email}>
                    <td className="email" title={r.email}>
                      {r.email}
                    </td>
                    <td>
                      <span className={`pill ${verdictClass(r.verdict)}`}>{r.verdict}</span>
                    </td>
                    <td style={{ fontWeight: 700 }}>{r.score}</td>
                    <td>{boolCell(r.checks.mx.found, true)}</td>
                    <td>{r.checks.smtp.status}</td>
                    <td>{boolCell(r.checks.disposable.isDisposable, false)}</td>
                    <td>{boolCell(r.checks.roleBased.isRoleBased, false)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function verdictClass(verdict) {
  if (verdict === "valid") return "ok";
  if (verdict === "unverified") return "info";
  if (verdict === "risky") return "warn";
  return "bad";
}

/**
 * Render a yes/no cell as a colored icon.
 * `goodWhenTrue` decides which boolean value is the "positive" (green) one:
 *   - MX found        -> true is good
 *   - disposable/role -> true is bad
 */
function boolCell(value, goodWhenTrue) {
  const isGood = goodWhenTrue ? value : !value;
  const color = isGood ? "var(--ok)" : "var(--bad)";
  const Icon = isGood ? IconCheckCircle : IconX;
  return (
    <span style={{ color, display: "inline-flex" }} title={value ? "Yes" : "No"}>
      <Icon width={16} height={16} />
    </span>
  );
}
