"use client";

import Link from "next/link";
import { useActionState } from "react";

import { signIn } from "@/app/admin/actions";

export function LoginForm({ nextPath }: { nextPath: string }) {
  const [state, action, pending] = useActionState(signIn, { error: "" });
  return (
    <form action={action} className="fm">
      <input type="hidden" name="next" value={nextPath} />
      <label>
        E-mail
        <input type="email" name="email" autoComplete="username" required />
      </label>
      <label>
        Senha
        <input type="password" name="password" autoComplete="current-password" required />
      </label>
      {state.error ? <p className="m" style={{ color: "var(--red)" }}>{state.error}</p> : null}
      <button className="btn" type="submit" disabled={pending} style={{ marginTop: "0.8rem" }}>
        Entrar
      </button>
      <p className="m" style={{ marginTop: "0.8rem" }}>
        <Link href="/admin/redefinir-senha">Esqueci minha senha</Link>
      </p>
    </form>
  );
}
