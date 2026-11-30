export function localStoreAllowed() {
  return process.env.NODE_ENV !== "production" && process.env.ALLOW_LOCAL_STORE === "1";
}
