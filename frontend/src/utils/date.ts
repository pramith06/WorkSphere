export function extractIsoDatePart(
  isoValue: string | null | undefined
): string | null {
  if (!isoValue) return null;
  const match = isoValue.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

export function formatDate(isoValue: string | null | undefined): string {
  const datePart = extractIsoDatePart(isoValue);
  if (!datePart) return "—";
  const parsed = new Date(`${datePart}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return datePart;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatShortDate(isoValue: string | null | undefined): string {
  const datePart = extractIsoDatePart(isoValue);
  if (!datePart) return "—";
  const parsed = new Date(`${datePart}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return datePart;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function isOverdue(
  isoValue: string | null | undefined,
  isCompleted: boolean,
  referenceIso?: string
): boolean {
  const datePart = extractIsoDatePart(isoValue);
  if (isCompleted || !datePart) return false;
  const todayIso = referenceIso ?? getTodayIsoDate();
  return datePart < todayIso;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysIso(baseIso: string, days: number): string {
  const base = new Date(`${baseIso}T00:00:00`);
  base.setDate(base.getDate() + days);
  const year = base.getFullYear();
  const month = String(base.getMonth() + 1).padStart(2, "0");
  const day = String(base.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
