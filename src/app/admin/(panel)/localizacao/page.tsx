import { AdminSite } from "@/components/admin-site";
import { loadAdminData } from "@/lib/admin-data";

export const instant = false;

export default async function LocalizacaoPage() {
  const data = await loadAdminData();
  if (!data) return null;
  return <AdminSite section="local" data={data} />;
}
