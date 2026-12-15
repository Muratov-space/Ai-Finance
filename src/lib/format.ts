export const UZBEK_MONTHS = [
  "Yanvar",
  "Fevral",
  "Mart",
  "Aprel",
  "May",
  "Iyun",
  "Iyul",
  "Avgust",
  "Sentabr",
  "Oktabr",
  "Noyabr",
  "Dekabr",
];

export const UZBEK_MONTHS_SHORT = [
  "Yan",
  "Fev",
  "Mar",
  "Apr",
  "May",
  "Iyun",
  "Iyul",
  "Avg",
  "Sen",
  "Okt",
  "Noy",
  "Dek",
];

export function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split("-");
  const date = new Date(Number(yStr), Number(mStr) - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split("-");
  const idx = Math.max(0, Math.min(11, Number(mStr) - 1));
  return `${UZBEK_MONTHS[idx]} ${yStr}`;
}

export function formatShortMonthLabel(monthKey: string): string {
  const [, mStr] = monthKey.split("-");
  const idx = Math.max(0, Math.min(11, Number(mStr) - 1));
  return UZBEK_MONTHS_SHORT[idx];
}

export function formatUzbekDate(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const day = Number(parts[2]);
  const idx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  return `${day}-${UZBEK_MONTHS_SHORT[idx].toLowerCase()}`;
}

export function formatFullUzbekDate(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return String(isoOrDate);
  const day = d.getDate();
  const month = UZBEK_MONTHS_SHORT[d.getMonth()];
  const year = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${day} ${month} ${year}, ${hh}:${mm}`;
}

export function formatMoney(amount: number, currency: string = "UZS", compact = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe);

  if (compact) {
    if (currency === "UZS") {
      if (abs >= 1_000_000) {
        return `${sign}${(abs / 1_000_000).toFixed(abs >= 10_000_000 ? 1 : 2).replace(/\.00?$/, "")} mln`;
      }
      if (abs >= 1_000) {
        return `${sign}${Math.round(abs / 1_000)} ming`;
      }
    } else if (abs >= 1_000) {
      return `${sign}$${(abs / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
    }
  }

  if (currency === "USD") {
    const formatted = Math.round(abs * 100) / 100;
    return `${sign}$${formatted.toLocaleString("en-US", { minimumFractionDigits: formatted % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
  }

  const rounded = Math.round(abs);
  const grouped = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${sign}${grouped} so'm`;
}

export function isValidMonthKey(val: string | null | undefined): val is string {
  if (!val) return false;
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(val);
}

export function isValidDateKey(val: string | null | undefined): val is string {
  if (!val) return false;
  return /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(val);
}

export function getDaysInMonth(monthKey: string): number {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

export function getDueStatus(dueDay: number, monthKey: string, lastPaidMonth: string | null) {
  if (lastPaidMonth === monthKey) {
    return { status: "paid" as const, daysLeft: 0, dueDate: `${monthKey}-${String(Math.min(dueDay, getDaysInMonth(monthKey))).padStart(2, "0")}` };
  }
  const now = new Date();
  const currentMonthKey = getCurrentMonthKey();
  const maxDay = getDaysInMonth(monthKey);
  const clampedDay = Math.min(Math.max(1, dueDay), maxDay);
  const dueDate = `${monthKey}-${String(clampedDay).padStart(2, "0")}`;

  if (monthKey < currentMonthKey) {
    return { status: "overdue" as const, daysLeft: -1, dueDate };
  }
  if (monthKey > currentMonthKey) {
    return { status: "upcoming" as const, daysLeft: 30, dueDate };
  }

  const today = now.getDate();
  const diff = clampedDay - today;
  if (diff < 0) {
    return { status: "overdue" as const, daysLeft: diff, dueDate };
  }
  if (diff <= 5) {
    return { status: "due_soon" as const, daysLeft: diff, dueDate };
  }
  return { status: "upcoming" as const, daysLeft: diff, dueDate };
}

export function getMaskedApiKeyStatus() {
  const key = process.env.OPENROUTER_API_KEY?.trim() || "";
  if (!key) {
    return { configured: false, masked: "Sozlanmagan", model: process.env.OPENROUTER_MODEL || "nvidia/nemotron-3-ultra-550b-a55b:free" };
  }
  const prefix = key.slice(0, 12);
  const suffix = key.slice(-4);
  return {
    configured: true,
    masked: `${prefix}••••••••${suffix}`,
    model: process.env.OPENROUTER_MODEL || "nvidia/nemotron-3-ultra-550b-a55b:free",
  };
}
