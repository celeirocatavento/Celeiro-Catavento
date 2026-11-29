"use client";

import {
  CalendarDays,
  ClipboardList,
  ExternalLink,
  Images,
  LayoutDashboard,
  LogOut,
  MapPin,
  UserRound,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { signOut } from "@/app/admin/actions";
import { LogoMark } from "@/components/logo-mark";

const tabs = [
  { href: "/admin", label: "Painel", icon: LayoutDashboard },
  { href: "/admin/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/admin/reservas", label: "Reservas", icon: ClipboardList },
  { href: "/admin/financeiro", label: "Financeiro", icon: Wallet },
  { href: "/admin/fotos", label: "Fotos", icon: Images },
  { href: "/admin/localizacao", label: "Localização", icon: MapPin },
] as const;

export function isCurrent(path: string, href: string) {
  if (href === "/admin") return path === "/admin";
  return path === href || path.startsWith(`${href}/`);
}

export function AdminChrome({ dock = true }: { dock?: boolean }) {
  const path = usePathname();
  const [status, setStatus] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const confirmTimer = useRef(0);
  const statusTimer = useRef(0);

  useEffect(() => {
    const onSave = (event: Event) => {
      const text = (event as CustomEvent<string>).detail || "";
      setStatus(text);
      window.clearTimeout(statusTimer.current);
      if (text === "Salvo") statusTimer.current = window.setTimeout(() => setStatus(""), 4000);
    };
    window.addEventListener("celeiro-save", onSave);
    return () => {
      window.removeEventListener("celeiro-save", onSave);
      window.clearTimeout(statusTimer.current);
      window.clearTimeout(confirmTimer.current);
    };
  }, []);

  useEffect(() => {
    const field = (target: EventTarget | null) =>
      target instanceof HTMLElement && target.matches("input, select, textarea");
    const onFocusIn = (event: FocusEvent) => {
      if (window.matchMedia("(max-width: 899px)").matches && field(event.target)) setKeyboard(true);
    };
    const onFocusOut = () => {
      window.setTimeout(() => {
        if (!field(document.activeElement)) setKeyboard(false);
      }, 0);
    };
    const onResize = () => {
      if (!window.matchMedia("(max-width: 899px)").matches) setKeyboard(false);
    };
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  function askSignOut() {
    if (!confirming) {
      setConfirming(true);
      window.clearTimeout(confirmTimer.current);
      confirmTimer.current = window.setTimeout(() => setConfirming(false), 3500);
      return;
    }
    window.clearTimeout(confirmTimer.current);
    formRef.current?.requestSubmit();
  }

  return (
    <>
      <header className="admin-head">
        <div className="wrap admin-head-row">
          <div className="admin-brand">
            <LogoMark />
            <b>
              <span className="admin-brand-name">Celeiro Catavento</span>
              <span className="admin-brand-role">Gestão</span>
            </b>
          </div>
          <p id="st" className="admin-status" aria-live="polite">
            {status}
          </p>
          <div className="admin-tools">
            <Link
              href="/admin/conta"
              className="admin-tool"
              aria-current={isCurrent(path, "/admin/conta") ? "page" : undefined}
              aria-label="Conta"
              title="Conta"
            >
              <UserRound size={18} strokeWidth={1.75} aria-hidden />
              <span>Conta</span>
            </Link>
            <Link href="/" className="admin-tool" target="_blank" rel="noopener" aria-label="Ver site público" title="Ver site público">
              <ExternalLink size={18} strokeWidth={1.75} aria-hidden />
              <span>Ver site público</span>
            </Link>
            <form action={signOut} ref={formRef}>
              <button
                className={confirming ? "admin-out is-confirm" : "admin-out"}
                type="button"
                onClick={askSignOut}
                aria-label={confirming ? "Confirmar saída?" : "Sair da conta"}
                title={confirming ? "Confirmar saída?" : "Sair da conta"}
              >
                <LogOut size={18} strokeWidth={1.75} aria-hidden />
                <span className="admin-out-label">{confirming ? "Confirmar saída?" : "Sair"}</span>
              </button>
            </form>
          </div>
        </div>
      </header>
      {dock ? (
        <div className={keyboard ? "admin-dock is-hidden" : "admin-dock"}>
          <nav aria-label="Navegação do administrador" aria-hidden={keyboard || undefined}>
            {tabs.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} aria-current={isCurrent(path, href) ? "page" : undefined}>
                <Icon size={24} strokeWidth={1.75} aria-hidden />
                <span>{label}</span>
              </Link>
            ))}
          </nav>
        </div>
      ) : null}
    </>
  );
}

