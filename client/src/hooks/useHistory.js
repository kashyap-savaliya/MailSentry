import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "mailsentry-history";
const MAX_ITEMS = 50;

/**
 * Persisted verification history (bonus feature).
 * Stored in localStorage so it survives reloads. Keeps the most recent
 * MAX_ITEMS reports, newest first, de-duplicated by email.
 */
export function useHistory() {
  const [history, setHistory] = useState(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  }, [history]);

  const add = useCallback((report) => {
    setHistory((prev) => {
      const withoutDup = prev.filter((r) => r.email !== report.email);
      return [report, ...withoutDup].slice(0, MAX_ITEMS);
    });
  }, []);

  const addMany = useCallback((reports) => {
    setHistory((prev) => {
      const incomingEmails = new Set(reports.map((r) => r.email));
      const withoutDup = prev.filter((r) => !incomingEmails.has(r.email));
      return [...reports, ...withoutDup].slice(0, MAX_ITEMS);
    });
  }, []);

  const clear = useCallback(() => setHistory([]), []);

  return { history, add, addMany, clear };
}
