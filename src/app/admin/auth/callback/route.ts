import { NextResponse } from "next/server";

import { safeNext } from "@/lib/safe-next";
import { isFakeLoginEmail } from "@/lib/login-name";
import { siteOrigin } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const supabase = await createClient();
  if (code && supabase) {
    await supabase.auth.exchangeCodeForSession(code);
    const { data } = await supabase.auth.getUser();
    const email = data.user?.email || "";
    if (data.user && email && !isFakeLoginEmail(email)) {
      const service = createServiceClient();
      if (service) {
        await service.from("admins").update({ recovery_email: email, recovery_email_pending: "" }).eq("user_id", data.user.id);
      }
    }
  }
  const requested = url.searchParams.get("next");
  const dest = requested ? safeNext(requested) : "/admin/redefinir-senha";
  return NextResponse.redirect(new URL(dest, siteOrigin()));
}
