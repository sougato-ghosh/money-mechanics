/**
 * Return today's date in the user's local timezone as YYYY-MM-DD.
 */
export function getLocalTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Return the current month in the user's local timezone as YYYY-MM.
 */
export function getCurrentMonthISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/**
 * Format a YYYY-MM string into a short readable label like "Dec 2026".
 */
export function formatMonthLabel(monthStr) {
  if (!monthStr) return "";
  const parts = monthStr.split("-");
  if (parts.length !== 2) return monthStr;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  if (Number.isNaN(year) || Number.isNaN(month)) return monthStr;
  const utcDate = new Date(Date.UTC(year, month, 1));
  return utcDate.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/**
 * Shift a YYYY-MM string by deltaMonths (e.g., -1 for previous month, +1 for next month).
 */
export function shiftMonthISO(monthStr, deltaMonths) {
  const [y, m] = monthStr.split("-").map((v) => parseInt(v, 10));
  const total = y * 12 + (m - 1) + deltaMonths;
  const nextYear = Math.floor(total / 12);
  const nextMonth = ((total % 12) + 12) % 12 + 1;
  return `${nextYear}-${String(nextMonth).padStart(2, "0")}`;
}

/**
 * Derive category name matching the backend SQL Case/When logic.
 */
export function deriveCategory(title) {
  const normalized = (title || "").trim().toLowerCase();
  if (normalized === "lunch") return "Lunch";
  if (normalized === "dinner") return "Dinner";
  if (normalized === "transport") return "Transport";
  return "Others";
}

/**
 * Format a YYYY-MM-DD string as MM/DD/YYYY without timezone shifting.
 */
export function formatDisplayDate(dateStr) {
  if (!dateStr) return "N/A";

  const parts = dateStr.split("-");
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const utcDate = new Date(Date.UTC(year, month, day));
    return utcDate.toLocaleDateString("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "UTC",
    });
  }

  return new Date(dateStr).toLocaleDateString("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}
