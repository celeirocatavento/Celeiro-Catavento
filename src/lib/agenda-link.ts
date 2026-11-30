import { createHash, randomBytes } from "node:crypto";

export function newAgendaToken() {
  return randomBytes(32).toString("base64url");
}

export function hashAgendaToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function agendaTokenShape(token: string) {
  return /^[A-Za-z0-9_-]{43}$/.test(token) || /^[a-f0-9]{48}$/.test(token);
}
