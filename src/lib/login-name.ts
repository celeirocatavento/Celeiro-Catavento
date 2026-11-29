const DOMAIN = "celeiro.local";

export function displayLogin(email: string | null | undefined, meta?: { usuario?: unknown }) {
  if (typeof meta?.usuario === "string" && meta.usuario.trim()) return meta.usuario.trim();
  if (!email) return "";
  const suffix = `@${DOMAIN}`;
  if (email.endsWith(suffix)) return email.slice(0, -suffix.length);
  return email;
}

export function loginEmail(value: string) {
  const raw = value.trim().toLowerCase();
  if (!raw || raw.length > 80) return "";
  if (raw.includes("@")) return raw;
  if (!/^[a-z0-9._-]{2,40}$/.test(raw)) return "";
  return `${raw}@${DOMAIN}`;
}
