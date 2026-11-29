import { LoginForm } from "@/app/admin/login/login-form";
import { LogoMark } from "@/components/logo-mark";
import { hasAnyAdmin } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";

export const instant = false;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; erro?: string }>;
}) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const blocked = params.erro === "acesso";
  const first = !(await hasAnyAdmin());
  return (
    <main className="wrap" style={{ padding: "3rem 1.25rem" }}>
      <div className="card" style={{ maxWidth: 460, margin: "0 auto" }}>
        <span className="brand">
          <LogoMark />
          <b style={{ fontFamily: "var(--font-alfa), Georgia, serif", fontWeight: 400, color: "var(--red)", fontSize: "1.35rem" }}>
            Celeiro Catavento
          </b>
        </span>
        <p className="m">
          {first
            ? "Crie o usuário e a senha da gestão. Depois você troca os dois em Conta."
            : "Entre com o usuário da gestão."}
        </p>
        {blocked ? <p className="m" style={{ color: "var(--red)" }}>Esta conta não está autorizada.</p> : null}
        <LoginForm nextPath={next} first={first} />
      </div>
    </main>
  );
}
