import { describe, expect, it } from "vitest";

import { waitAtLeast, attemptBlocked } from "@/lib/login-timing";
import { LOGIN_ERROR, RESET_ACK, isRecoveryEmail, loginEmail, normalizeLogin, visibleLoginError } from "@/lib/login-name";
import { passwordProblem } from "@/lib/password-policy";

describe("login", () => {
  it("trata Ana e ana como o mesmo usuário", () => {
    expect(normalizeLogin(" Ana ")).toBe("ana");
    expect(normalizeLogin("ANA")).toBe("ana");
    expect(loginEmail("Ana")).toBe("ana@celeiro.local");
  });

  it("normaliza compatibilidade unicode e recusa o resto", () => {
    expect(normalizeLogin("Ａｎａ")).toBe("ana");
    expect(normalizeLogin("an a")).toBe("");
    expect(normalizeLogin("a")).toBe("");
    expect(normalizeLogin("ana@celeiro.local")).toBe("");
  });

  it("mostra o mesmo erro para usuário inexistente e senha errada", () => {
    expect(visibleLoginError("unknown")).toBe(LOGIN_ERROR);
    expect(visibleLoginError("bad-password")).toBe(LOGIN_ERROR);
    expect(visibleLoginError("invalid-name")).toBe(LOGIN_ERROR);
    expect(visibleLoginError("empty")).toBe(LOGIN_ERROR);
  });

  it("responde o reset sempre com o mesmo texto", () => {
    expect(RESET_ACK).toBe("Se esta conta puder receber e-mail, enviamos o link para redefinir a senha.");
  });

  it("aceita e-mail real e recusa o domínio fictício", () => {
    expect(isRecoveryEmail(" Dona@Exemplo.com ")).toBe("dona@exemplo.com");
    expect(isRecoveryEmail("ana@celeiro.local")).toBe("");
    expect(isRecoveryEmail("sem-arroba")).toBe("");
  });

  it("exige senha longa e recusa senha óbvia no servidor", () => {
    expect(passwordProblem("curta", "ana")).toMatch(/12/);
    expect(passwordProblem("celeiro-campo-1", "ana")).toMatch(/óbvia/);
    expect(passwordProblem("ana-fazenda-99", "ana")).toMatch(/óbvia/);
    expect(passwordProblem("123456789012", "ana")).toMatch(/óbvia/);
    expect(passwordProblem("pasto-verde-19", "ana")).toBe("");
  });

  it("marca o limite quando a contagem passa do teto", () => {
    expect(attemptBlocked(7, 8)).toBe(false);
    expect(attemptBlocked(8, 8)).toBe(true);
  });

  it("segura a resposta até o tempo mínimo", async () => {
    const started = Date.now();
    await waitAtLeast(started, 40);
    expect(Date.now() - started).toBeGreaterThanOrEqual(35);
  });
});
