import { connection } from "next/server";
import { redirect } from "next/navigation";

import { AdminChrome } from "@/components/admin-nav";
import { readSession } from "@/lib/auth";

export const instant = false;

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  await connection();
  const session = await readSession();
  if (!session.user) redirect("/admin/login?next=/admin");
  if (!session.admin) {
    return (
      <div className="admin-app" id="app">
        <AdminChrome dock={false} />
        <div className="wrap admin-main">
          <div className="card" style={{ maxWidth: 460 }}>
            <b>Esta conta não está autorizada.</b>
            <p className="m">Peça para incluírem seu usuário na lista de editores da gestão.</p>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="admin-app" id="app">
      <AdminChrome />
      <div className="wrap admin-main">{children}</div>
    </div>
  );
}
