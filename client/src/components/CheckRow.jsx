import { motion } from "framer-motion";

import { IconCheck, IconX, IconAlert } from "./icons.jsx";

/**
 * A single row in the detailed verification report.
 *
 * @param {object}   props
 * @param {Function} props.icon   Icon component for the check category.
 * @param {string}   props.label  Human label (e.g. "MX Records").
 * @param {ReactNode} props.value Descriptive text / detail.
 * @param {string}   props.status "ok" | "warn" | "bad" | "muted"
 * @param {string}   props.pill   Optional short status pill text.
 * @param {number}   props.index  For staggered entrance animation.
 */
export default function CheckRow({ icon: Icon, label, value, status = "muted", pill, index = 0 }) {
  const StatusMark =
    status === "ok" ? IconCheck : status === "bad" ? IconX : status === "warn" ? IconAlert : null;

  return (
    <motion.div
      className="check"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.05 * index }}
    >
      <div className={`check__icon ${status}`}>
        <Icon />
      </div>
      <div className="check__body">
        <div className="check__label">
          {label}
          {pill && <span className={`pill ${status}`}>{pill}</span>}
        </div>
        <div className="check__value">{value}</div>
      </div>
      {StatusMark && (
        <div className={`check__icon ${status}`} style={{ width: 26, height: 26 }} aria-hidden>
          <StatusMark width={15} height={15} />
        </div>
      )}
    </motion.div>
  );
}
