import { AdminSite } from "@/components/admin-site";
import { loadAdminData } from "@/lib/admin-data";

export default async function ReservasPage({
  searchParams,
}: {
  searchParams: Promise<{ dia?: string }>;
}) {
  const data = await loadAdminData();
  if (!data) return null;
  const { dia } = await searchParams;
  const dateDefault = typeof dia === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dia) ? dia : "";
  return <AdminSite section="reservas" data={data} dateDefault={dateDefault} />;
}
