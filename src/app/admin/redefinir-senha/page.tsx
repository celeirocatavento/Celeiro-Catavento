import { ResetForm } from "@/app/admin/redefinir-senha/reset-form";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export default async function ResetPage() {
  const supabase = await createClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  const ready = Boolean(user);
  return (
    <main className="wrap" style={{ padding: "3rem 1.25rem" }}>
      <div className="card" style={{ maxWidth: 460, margin: "0 auto" }}>
        <b style={{ fontFamily: "var(--font-alfa), Georgia, serif", fontWeight: 400, color: "var(--red)", fontSize: "1.35rem" }}>
          Celeiro Catavento
        </b>
        <ResetForm ready={ready} />
      </div>
    </main>
  );
}
