import { connection } from "next/server";
import { redirect } from "next/navigation";

import { signOut } from "@/app/admin/actions";
import { AdminNav } from "@/components/admin-nav";
import { readSession } from "@/lib/auth";

export const instant = false;

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  await connection();
  const session = await readSession();
  if (!session.user) redirect("/admin/login?next=/admin");
  if (!session.admin) {
    return (
      <div className="wrap" id="app">
        <div className="top">
          <b>Celeiro Catavento · Gestão</b>
          <form action={signOut}>
            <button className="lk" type="submit">
              Sair
            </button>
          </form>
        </div>
        <div className="card" style={{ maxWidth: 460 }}>
          <b>Esta conta não está autorizada.</b>
          <p className="m">Peça para incluírem seu usuário na lista de editores da gestão.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="wrap" id="app">
      <div className="top">
        <b>Celeiro Catavento · Gestão</b>
        <form action={signOut}>
          <button className="lk" type="submit">
            Sair
          </button>
        </form>
      </div>
      <AdminNav />
      {children}
    </div>
  );
}
