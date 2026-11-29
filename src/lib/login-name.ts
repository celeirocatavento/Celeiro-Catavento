const DOMAIN = "celeiro.local";

export function loginEmail(value: string) {
  const raw = value.trim().toLowerCase();
  if (!raw || raw.length > 80) return "";
  if (raw.includes("@")) return raw;
  if (!/^[a-z0-9._-]{2,40}$/.test(raw)) return "";
  return `${raw}@${DOMAIN}`;
}
