export const ACTIVITY_COOKIE = "celeiro_ativo";
export const IDLE_MS = 30 * 60 * 1000;

export function activityFresh(value: string | undefined, now = Date.now()) {
  if (!value) return false;
  const then = Number(value);
  return Number.isFinite(then) && now - then <= IDLE_MS;
}
