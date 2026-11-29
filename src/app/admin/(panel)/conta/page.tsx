import { AccountForm } from "@/components/account-form";
import { readSession } from "@/lib/auth";
import { displayLogin } from "@/lib/login-name";

export const instant = false;

export default async function ContaPage() {
  const session = await readSession();
  if (!session.user || !session.admin) return null;
  return (
    <div className="adm">
      <h2>Sua conta</h2>
      <p className="m">Troque o usuário e a senha por aqui. A senha atual confirma a mudança.</p>
      <AccountForm usuario={displayLogin(session.user.email, session.user.user_metadata)} />
    </div>
  );
}
