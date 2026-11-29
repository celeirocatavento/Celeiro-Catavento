import { AdminSite } from "@/components/admin-site";
import { loadAdminData } from "@/lib/admin-data";

export default async function AgendaPage() {
  const data = await loadAdminData();
  if (!data) return null;
  return <AdminSite section="agenda" data={data} />;
}
