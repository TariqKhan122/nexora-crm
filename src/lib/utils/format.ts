/**
 * Shared presentation formatting helpers for currency, dates, and user initials.
 */

export type DecimalValue = number | string;

/** Keep decimal strings intact for editable inputs; Prisma Decimal JSON uses strings. */
export function formatDecimalInput(value: DecimalValue): string {
  if (typeof value === "string") return value;
  return Number.isFinite(value) ? value.toFixed(2) : "0.00";
}

export function formatCurrency(amount: DecimalValue, currency = "USD"): string {
  const numericAmount = typeof amount === "number" ? amount : Number(amount);
  const safeAmount = Number.isFinite(numericAmount) ? numericAmount : 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(safeAmount);
}

export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatCalendarDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const source = typeof value === "string" ? value : value.toISOString();
  const datePart = source.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return formatDate(value);
  const date = new Date(`${datePart}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function getInitials(name: string | null | undefined): string {
  if (!name) return "NX";
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "NX";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
