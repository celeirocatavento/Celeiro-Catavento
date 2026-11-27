"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "cn";

import { buttonVariants } from "@/components/ui/button";
import type { PublicData } from "@/lib/model";

export function usePublicData() {
  const [data, setData] = useState<PublicData | null>(null);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let live = true;
    fetch("/api/public")
      .then(async (response) => {
        const body = (await response.json()) as PublicData & { error?: string };
        if (!response.ok) throw new Error(body.error || "A vitrine não carregou.");
        return body;
      })
      .then((json) => {
        if (!live) return;
        setData(json);
        setError("");
        document.title = json.profile.name;
      })
      .catch((caught) => {
        if (live) {
          setError(caught instanceof Error ? caught.message : "A vitrine não carregou.");
        }
      });
    return () => {
      live = false;
    };
  }, [reloadKey]);

  return {
    data,
    error,
    retry: () => {
      setError("");
      setData(null);
      setReloadKey((value) => value + 1);
    },
  };
}

export function PublicHeader({ name, city }: { name: string; city: string }) {
  return (
    <header className="border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-5">
        <Link href="/" className="min-w-0">
          <span className="block truncate font-heading text-xl tracking-tight">{name}</span>
          {city ? (
            <span className="block text-xs text-muted-foreground">{city}</span>
          ) : null}
        </Link>
        <nav className="flex items-center gap-2 text-sm" aria-label="Pública">
          <Link href="/#divulgacoes" className="hidden px-2 sm:inline">
            Divulgações
          </Link>
          <Link
            href="/orcamento"
            className={cn(buttonVariants({ size: "lg" }), "h-10 bg-[#0f766e] px-4 text-white hover:bg-[#115e59]")}
          >
            Pedir orçamento
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="mt-auto border-t">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-5 py-6 text-sm text-muted-foreground sm:flex-row sm:justify-between">
        <p>Orçamentos seguem no WhatsApp, com o pedido registrado na gestão.</p>
        <Link href="/gestao" className="underline underline-offset-4">
          Área da gestão
        </Link>
      </div>
    </footer>
  );
}
