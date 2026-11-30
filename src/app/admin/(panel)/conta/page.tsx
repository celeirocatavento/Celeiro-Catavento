import { AccountForm } from "@/components/account-form";
import { readSession } from "@/lib/auth";
import { displayLogin } from "@/lib/login-name";
import { createServiceClient } from "@/lib/supabase/service";

export const instant = false;

export default async function ContaPage() {
  const session = await readSession();
  if (!session.user || !session.admin) return null;
  const service = createServiceClient();
  const row = service
    ? (
        await service
          .from("admins")
          .select("recovery_email, recovery_email_pending")
          .eq("user_id", session.user.id)
          .maybeSingle()
      ).data
    : null;
  return (
    <div className="adm">
      <h2>Sua conta</h2>
      <p className="m">
        Troque o usuário e a senha por aqui. A senha atual confirma a mudança. O e-mail de recuperação é opcional e só vale depois que você abre o link enviado para ele.
      </p>
      <AccountForm
        usuario={displayLogin(session.user.email, session.user.user_metadata)}
        recoveryEmail={typeof row?.recovery_email === "string" ? row.recovery_email : ""}
        recoveryPending={typeof row?.recovery_email_pending === "string" ? row.recovery_email_pending : ""}
      />
    </div>
  );
}
