const zone = "America/Sao_Paulo";

export function dayInSaoPaulo(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function signedInToday(lastSignInAt: string | null | undefined, now = new Date()) {
  if (!lastSignInAt) return false;
  const when = new Date(lastSignInAt);
  if (Number.isNaN(when.getTime())) return false;
  return dayInSaoPaulo(when) === dayInSaoPaulo(now);
}
