export function reportSave(phase: "start" | "ok" | "error") {
  if (typeof window === "undefined") return;
  const detail = phase === "start" ? "Salvando…" : phase === "ok" ? "Salvo" : "Não foi possível salvar";
  window.dispatchEvent(new CustomEvent("celeiro-save", { detail }));
}
