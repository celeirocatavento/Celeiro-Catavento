"use client";

import Link from "next/link";
import { useActionState } from "react";

import { createFirstAdmin, signIn } from "@/app/admin/actions";
import { PasswordField } from "@/components/password-field";

export function LoginForm({ nextPath, first }: { nextPath: string; first: boolean }) {
  const [state, action, pending] = useActionState(first ? createFirstAdmin : signIn, { error: "" });
  return (
    <form action={action} className="fm one">
      <input type="hidden" name="next" value={nextPath} />
      <label>
        Usuário
        <input name="usuario" autoComplete="username" required />
      </label>
      <PasswordField
        label="Senha"
        name="password"
        autoComplete={first ? "new-password" : "current-password"}
        required
        minLength={first ? 12 : undefined}
      />
      {first ? <PasswordField label="Confirmar senha" name="confirmar" autoComplete="new-password" required minLength={12} /> : null}
      {state.error ? <p className="m" style={{ color: "var(--red)" }}>{state.error}</p> : null}
      <button className="btn" type="submit" disabled={pending} style={{ marginTop: "0.8rem" }}>
        {first ? "Criar usuário" : "Entrar"}
      </button>
      {first ? null : (
        <p className="m" style={{ marginTop: "0.8rem" }}>
          <Link href="/admin/redefinir-senha">Esqueci minha senha</Link>
        </p>
      )}
    </form>
  );
}
