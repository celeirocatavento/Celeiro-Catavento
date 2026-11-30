const FALLBACK = "/admin";

export function safeNext(value: unknown) {
  if (typeof value !== "string" || value.length === 0 || value.length > 300) return FALLBACK;
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return FALLBACK;
  }
  if (/[\u0000-\u001F\u007F]/.test(decoded) || decoded.includes("\\") || decoded.includes("//")) return FALLBACK;
  let url: URL;
  try {
    url = new URL(decoded, "http://localhost");
  } catch {
    return FALLBACK;
  }
  if (url.origin !== "http://localhost" || url.username || url.password) return FALLBACK;
  const path = url.pathname;
  if (!path.startsWith("/admin")) return FALLBACK;
  if (path === "/admin/login" || path.startsWith("/admin/login/") || path === "/admin/redefinir-senha" || path.startsWith("/admin/redefinir-senha/")) {
    return FALLBACK;
  }
  return `${path}${url.search}`;
}

export function callbackTarget(next: string | null, origin: string) {
  const dest = next ? safeNext(next) : "/admin/redefinir-senha";
  return new URL(dest, origin).toString();
}
