"use client";

import { useActionState, useEffect, useRef } from "react";

import { updateAccount } from "@/app/admin/actions";
import { PasswordField } from "@/components/password-field";
import { reportSave } from "@/lib/save-status";

export function AccountForm({
  usuario,
  recoveryEmail = "",
  recoveryPending = "",
}: {
  usuario: string;
  recoveryEmail?: string;
  recoveryPending?: string;
}) {
  const [state, action, pending] = useActionState(updateAccount, { error: "" });
  const wasPending = useRef(false);
  useEffect(() => {
    if (pending) {
      wasPending.current = true;
      reportSave("start");
      return;
    }
    if (!wasPending.current) return;
    wasPending.current = false;
    reportSave(state.error ? "error" : "ok");
  }, [pending, state.error, state.ok]);
  return (
    <form action={action} className="fm one card">
      <label>
        Usuário
        <input name="usuario" autoComplete="username" required defaultValue={usuario} />
      </label>
      <PasswordField label="Senha atual" name="senhaAtual" autoComplete="current-password" required />
      <PasswordField label="Nova senha" name="novaSenha" autoComplete="new-password" minLength={12} />
      <PasswordField label="Confirmar nova senha" name="confirmar" autoComplete="new-password" minLength={12} />
      <label>
        E-mail de recuperação
        <input name="recuperacao" type="email" autoComplete="email" placeholder="voce@exemplo.com" />
      </label>
      {recoveryEmail ? <p className="m">Recuperação confirmada em {recoveryEmail}.</p> : null}
      {recoveryPending ? <p className="m">Falta confirmar o link enviado para {recoveryPending}.</p> : null}
      {state.error ? <p className="m" style={{ color: "var(--red)" }}>{state.error}</p> : null}
      {state.ok ? <p className="m">{state.ok}</p> : null}
      <button className="btn" type="submit" disabled={pending}>
        Salvar acesso
      </button>
    </form>
  );
}
