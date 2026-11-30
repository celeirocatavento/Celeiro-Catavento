import { describe, expect, it } from "vitest";

import { callbackTarget, safeNext } from "@/lib/safe-next";

describe("redirecionamento", () => {
  it("aceita um caminho interno da gestão", () => {
    expect(safeNext("/admin/conta")).toBe("/admin/conta");
    expect(safeNext("/admin/fotos?aba=1")).toBe("/admin/fotos?aba=1");
  });

  it("recusa os alvos externos", () => {
    for (const payload of [
      "//evil.com",
      "/\\evil.com",
      "\\\\evil.com",
      "https://evil.com",
      "javascript:alert(1)",
      "/%2F%2Fevil.com",
      "/admin/../../x",
      "/admin/login",
      "/admin/redefinir-senha",
      "/admin/\nSet-Cookie: a=b",
      "/admin/\r\nLocation: https://evil.com",
      "/admin/\u0000",
      "https://evil.com/%2F%2Fadmin",
    ]) {
      expect(safeNext(payload), payload).toBe("/admin");
    }
  });

  it("decodifica uma vez e ainda recusa o host externo", () => {
    expect(safeNext("%2F%2Fevil.com")).toBe("/admin");
    expect(safeNext("/admin/%2e%2e/%2e%2e/x")).toBe("/admin");
  });

  it("monta o callback com a origem configurada", () => {
    expect(callbackTarget(null, "https://celeirocatavento.vercel.app")).toBe(
      "https://celeirocatavento.vercel.app/admin/redefinir-senha",
    );
    expect(callbackTarget("https://evil.com", "https://celeirocatavento.vercel.app")).toBe(
      "https://celeirocatavento.vercel.app/admin",
    );
    expect(callbackTarget("/admin/conta", "https://celeirocatavento.vercel.app")).toBe(
      "https://celeirocatavento.vercel.app/admin/conta",
    );
  });

  it("ignora valor que não é texto", () => {
    expect(safeNext(null)).toBe("/admin");
    expect(safeNext(undefined)).toBe("/admin");
    expect(safeNext(12)).toBe("/admin");
  });
});
