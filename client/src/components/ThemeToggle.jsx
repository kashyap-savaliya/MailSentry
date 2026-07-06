import { AnimatePresence, motion } from "framer-motion";

import { IconMoon, IconSun } from "./icons.jsx";

/**
 * Animated light/dark theme toggle. The icon crossfades/rotates on change.
 */
export default function ThemeToggle({ theme, onToggle }) {
  const isDark = theme === "dark";
  return (
    <button
      className="icon-btn"
      onClick={onToggle}
      aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
      title={`Switch to ${isDark ? "light" : "dark"} mode`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={{ rotate: -90, opacity: 0, scale: 0.5 }}
          animate={{ rotate: 0, opacity: 1, scale: 1 }}
          exit={{ rotate: 90, opacity: 0, scale: 0.5 }}
          transition={{ duration: 0.25 }}
          style={{ display: "flex" }}
        >
          {isDark ? <IconSun width={20} height={20} /> : <IconMoon width={20} height={20} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
