"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { cn } from "cn";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AdminData, GateData } from "@/lib/model";

type GestaoContextValue = {
  data: AdminData | null;
  refresh: () => Promise<void>;
  save: (body: Record<string, unknown>) => Promise<void>;
  logout: () => Promise<void>;
};

const GestaoContext = createContext<GestaoContextValue | null>(null);

export function useGestao() {
  const value = useContext(GestaoContext);
  if (!value) throw new Error("Gestão indisponível.");
  return value;
}

async function readJson(response: Response) {
  const body = (await response.json().catch(() => ({}))) as GateData & {
    error?: string;
  };
  if (!response.ok) throw new Error(body.error || "Não foi possível concluir.");
  return body;
}

export function GestaoGate({ children }: { children: ReactNode }) {
  const [gate, setGate] = useState<GateData | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function load() {
    const body = await readJson(await fetch("/api/gestao"));
    setGate(body);
  }

  useEffect(() => {
    let live = true;
    fetch("/api/gestao")
      .then(readJson)
      .then((body) => {
        if (live) setGate(body);
      })
      .catch((caught) => {
        if (live) {
          setError(
            caught instanceof Error ? caught.message : "Não consegui abrir a gestão.",
          );
        }
      });
    return () => {
      live = false;
    };
  }, []);

  async function submit(body: Record<string, unknown>) {
    setPending(true);
    setError("");
    try {
      const next = await readJson(
        await fetch("/api/gestao", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }),
      );
      setGate(next);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Falhou.");
    } finally {
      setPending(false);
    }
  }

  const ready = gate?.authenticated ? gate : null;

  return (
    <GestaoContext.Provider
      value={{
        data: ready,
        refresh: load,
        save: async (body) => {
          const next = await readJson(
            await fetch("/api/gestao", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(body),
            }),
          );
          if (next.authenticated) setGate(next);
        },
        logout: () => submit({ action: "logout" }),
      }}
    >
      {ready ? (
        <Shell>{children}</Shell>
      ) : (
        <>
          {!gate && !error ? (
            <p className="px-5 py-16 text-sm text-muted-foreground">Abrindo a gestão...</p>
          ) : null}
          {!gate && error ? (
            <p className="px-5 py-16 text-sm">
              {error}{" "}
              <button className="underline" type="button" onClick={() => location.reload()}>
                Tentar de novo
              </button>
            </p>
          ) : null}
          {gate && !gate.authenticated ? (
            <Access
              needsPin={gate.needsPin}
              error={error}
              pending={pending}
              onSubmit={(pin) =>
                submit({ action: gate.needsPin ? "set-pin" : "login", pin })
              }
            />
          ) : null}
          <div hidden>{children}</div>
        </>
      )}
    </GestaoContext.Provider>
  );
}

function Access({
  needsPin,
  error,
  pending,
  onSubmit,
}: {
  needsPin: boolean;
  error: string;
  pending: boolean;
  onSubmit: (pin: string) => void;
}) {
  const [pin, setPin] = useState("");
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-5 py-16">
      <p className="text-xs tracking-[0.18em] text-primary uppercase">Celeiro Catavento</p>
      <h1 className="mt-2 text-4xl tracking-tight">
        {needsPin ? "Crie o PIN da gestão" : "Entrar na gestão"}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {needsPin
          ? "Quem visita a página pública não entra aqui. O PIN fica neste servidor e tem de 4 a 8 números."
          : "Use o PIN que você criou para publicar divulgações e ver os orçamentos."}
      </p>
      <form
        className="mt-6 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(pin);
        }}
      >
        <Label htmlFor="pin">PIN</Label>
        <Input
          id="pin"
          inputMode="numeric"
          autoComplete={needsPin ? "new-password" : "current-password"}
          value={pin}
          onChange={(event) => setPin(event.target.value)}
          className="h-11"
        />
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" className="h-11 w-full" disabled={pending}>
          {needsPin ? "Criar e entrar" : "Entrar"}
        </Button>
      </form>
      <Link href="/" className="mt-6 text-sm underline underline-offset-4">
        Voltar à página pública
      </Link>
    </main>
  );
}

const links = [
  { href: "/gestao", label: "Painel" },
  { href: "/gestao/divulgacoes", label: "Divulgações" },
  { href: "/gestao/servicos", label: "Serviços" },
  { href: "/gestao/orcamentos", label: "Orçamentos" },
  { href: "/gestao/perfil", label: "Perfil" },
];

function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { data, logout } = useGestao();
  if (!data) return null;
  return (
    <div className="mx-auto grid w-full min-w-0 max-w-6xl overflow-x-clip md:grid-cols-[13rem_minmax(0,1fr)]">
      <aside className="min-w-0 border-b bg-card md:sticky md:top-0 md:flex md:h-svh md:flex-col md:overflow-y-auto md:border-r md:border-b-0">
        <div className="px-4 py-5">
          <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">
            Gestão
          </p>
          <p className="mt-1 font-heading text-xl tracking-tight">{data.profile.name}</p>
        </div>
        <nav className="flex w-full min-w-0 gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible md:px-3" aria-label="Gestão">
          {links.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "shrink-0 rounded-lg px-3 py-2 text-sm",
                  active ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto hidden gap-2 px-3 pb-5 md:grid">
          <Link href="/" className={cn(buttonVariants({ variant: "outline" }), "h-9")}>
            Ver página pública
          </Link>
          <Button type="button" variant="ghost" onClick={() => void logout()}>
            Sair
          </Button>
        </div>
      </aside>
      <div className="min-w-0 px-4 py-6 sm:px-6">
        <div className="mb-4 flex flex-wrap gap-2 md:hidden">
          <Link href="/" className={cn(buttonVariants({ variant: "outline" }), "h-10")}>
            Página pública
          </Link>
          <Button type="button" variant="ghost" className="h-10" onClick={() => void logout()}>
            Sair
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}
