import { AdminSite } from "@/components/admin-site";
import { loadAdminData } from "@/lib/admin-data";

export default async function FotosPage() {
  const data = await loadAdminData();
  if (!data) return null;
  return <AdminSite section="fotos" data={data} />;
}