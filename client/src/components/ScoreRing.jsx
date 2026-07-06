import { motion } from "framer-motion";

/**
 * Circular confidence-score gauge (0–100). The arc animates from empty to the
 * final value and is colored by the verdict band.
 */
export default function ScoreRing({ score = 0, verdict = "invalid" }) {
  const size = 60;
  const stroke = 6;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  const color =
    verdict === "valid"
      ? "var(--ok)"
      : verdict === "unverified"
      ? "var(--info)"
      : verdict === "risky"
      ? "var(--warn)"
      : "var(--bad)";

  return (
    <div className="score">
      <div className="score__ring">
        <svg width={size} height={size}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--border)"
            strokeWidth={stroke}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.9, ease: "easeOut" }}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </svg>
        <div className="score__num" style={{ color }}>
          {score}
        </div>
      </div>
      <span className="score__label">Score</span>
    </div>
  );
}
