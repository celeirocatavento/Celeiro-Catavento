"use client";

import Link from "next/link";
import { useState } from "react";

import { useActionState } from "react";

import { sendReset, updatePassword } from "@/app/admin/actions";
import { PasswordField } from "@/components/password-field";

export function ResetForm({ ready }: { ready: boolean }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [passwordState, passwordAction, passwordPending] = useActionState(updatePassword, { error: "" });

  if (ready) {
    return (
      <form action={passwordAction}>
        <p className="m">Escolha uma senha nova para a gestão.</p>
        <PasswordField label="Nova senha" name="password" autoComplete="new-password" required minLength={8} />
        {passwordState.error ? <p className="m" style={{ color: "var(--red)" }}>{passwordState.error}</p> : null}
        <button className="btn" type="submit" disabled={passwordPending} style={{ marginTop: "0.8rem" }}>
          Salvar senha
        </button>
      </form>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        void sendReset(email).then((result) => {
          setPending(false);
          if (result?.error) setError(result.error);
          else setMessage("Se esta conta puder receber e-mail, enviamos o link para redefinir a senha.");
        });
      }}
    >
      <p className="m">Informe o usuário da gestão. Se a conta tiver um e-mail que receba mensagens, enviamos o link para criar outra senha.</p>
      <label>
        Usuário
        <input autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
      </label>
      {error ? <p className="m" style={{ color: "var(--red)" }}>{error}</p> : null}
      {message ? <p className="m">{message}</p> : null}
      <button className="btn" type="submit" disabled={pending} style={{ marginTop: "0.8rem" }}>
        Enviar link
      </button>
      <p className="m" style={{ marginTop: "0.8rem" }}>
        <Link href="/admin/login">Voltar ao login</Link>
      </p>
    </form>
  );
}
