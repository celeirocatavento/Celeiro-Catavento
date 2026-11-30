export async function waitAtLeast(started: number, floorMs: number) {
  const rest = floorMs - (Date.now() - started);
  if (rest > 0) await new Promise((resolve) => setTimeout(resolve, rest));
}

export function attemptBlocked(recentCount: number, limit: number) {
  return recentCount >= limit;
}
