const DOMAIN = "celeiro.local";

export const LOGIN_ERROR = "Usuário ou senha incorretos";
export const RESET_ACK = "Se esta conta puder receber e-mail, enviamos o link para redefinir a senha.";
export const TOO_MANY = "Muitas tentativas. Tente de novo em instantes.";

export function visibleLoginError(reason: "unknown" | "bad-password" | "invalid-name" | "empty") {
  if (reason === "unknown" || reason === "bad-password" || reason === "invalid-name" || reason === "empty") return LOGIN_ERROR;
  return LOGIN_ERROR;
}

export function normalizeLogin(value: string) {
  const raw = value.normalize("NFKC").trim().toLowerCase();
  if (!/^[a-z0-9._-]{2,40}$/.test(raw)) return "";
  return raw;
}

export function loginEmail(value: string) {
  const usuario = normalizeLogin(value);
  if (!usuario) return "";
  return `${usuario}@${DOMAIN}`;
}

export function isFakeLoginEmail(email: string) {
  return email.toLowerCase().endsWith(`@${DOMAIN}`);
}

export function isRecoveryEmail(value: string) {
  const email = value.normalize("NFKC").trim().toLowerCase();
  if (email.length < 6 || email.length > 120) return "";
  if (isFakeLoginEmail(email)) return "";
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) return "";
  return email;
}

export function displayLogin(email: string | null | undefined, meta?: { usuario?: unknown }) {
  if (typeof meta?.usuario === "string") {
    const usuario = normalizeLogin(meta.usuario);
    if (usuario) return usuario;
  }
  if (!email || !isFakeLoginEmail(email)) return "";
  return normalizeLogin(email.slice(0, -(`@${DOMAIN}`).length));
}
