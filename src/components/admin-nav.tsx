"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  ["/admin", "Painel"],
  ["/admin/agenda", "Agenda"],
  ["/admin/reservas", "Reservas"],
  ["/admin/financeiro", "Financeiro"],
  ["/admin/fotos", "Fotos"],
  ["/admin/conta", "Conta"],
] as const;

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Gestão">
      {tabs.map(([href, label]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
