"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  PublicFooter,
  PublicHeader,
  usePublicData,
} from "@/components/public/chrome";

type Fields = {
  name: string;
  phone: string;
  serviceId: string;
  date: string;
  message: string;
};

const empty: Fields = {
  name: "",
  phone: "",
  serviceId: "",
  date: "",
  message: "",
};

function problems(fields: Fields) {
  const next: Partial<Record<keyof Fields, string>> = {};
  if (fields.name.trim().length < 2) next.name = "Escreva seu nome.";
  if (fields.phone.replace(/\D/g, "").length < 10) {
    next.phone = "Informe o telefone com DDD.";
  }
  if (fields.message.trim().length < 8) {
    next.message = "Conte o que você precisa, em uma frase.";
  }
  return next;
}

export default function QuotePage() {
  const { data, error, retry } = usePublicData();
  const [fields, setFields] = useState<Fields>(empty);
  const [attempted, setAttempted] = useState(false);
  const [pending, setPending] = useState(false);
  const [serverError, setServerError] = useState("");
  const [done, setDone] = useState<{ url: string | null } | null>(null);

  if (error) {
    return (
      <main className="mx-auto max-w-lg px-5 py-20">
        <h1 className="text-3xl tracking-tight">O formulário não abriu</h1>
        <p className="mt-3 text-sm text-muted-foreground">{error}</p>
        <button className="mt-5 text-sm underline" type="button" onClick={retry}>
          Tentar de novo
        </button>
      </main>
    );
  }
  if (!data) {
    return (
      <p className="px-5 py-16 text-sm text-muted-foreground">Carregando o orçamento...</p>
    );
  }

  const issues = attempted ? problems(fields) : {};

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setAttempted(true);
    setServerError("");
    if (Object.keys(problems(fields)).length > 0) return;
    setPending(true);
    try {
      const response = await fetch("/api/quotes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(fields),
      });
      const body = (await response.json()) as {
        error?: string;
        whatsappUrl?: string | null;
      };
      if (!response.ok) throw new Error(body.error || "Não foi possível enviar.");
      setDone({ url: body.whatsappUrl ?? null });
      if (body.whatsappUrl) {
        window.open(body.whatsappUrl, "_blank", "noopener,noreferrer");
      }
    } catch (caught) {
      setServerError(caught instanceof Error ? caught.message : "Falhou.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <PublicHeader name={data.profile.name} city={data.profile.city} />
      <main className="mx-auto w-full max-w-xl flex-1 px-5 py-12">
        <h1 className="text-4xl tracking-tight">Pedir orçamento</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          O pedido fica registrado em {data.profile.name}. Se o WhatsApp do
          negócio estiver configurado, a conversa abre já com o texto pronto.
        </p>
        {done ? (
          <div className="mt-8 rounded-2xl border bg-card p-5">
            <h2 className="text-2xl tracking-tight">Pedido registrado</h2>
            {done.url ? (
              <>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  O WhatsApp deve ter aberto em outra aba. Se o navegador
                  bloqueou, use o link abaixo.
                </p>
                <a
                  className="mt-4 inline-flex h-11 items-center rounded-lg bg-[#0f766e] px-4 text-sm font-medium text-white"
                  href={done.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Abrir WhatsApp
                </a>
              </>
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                O pedido foi salvo, mas o WhatsApp deste negócio ainda não foi
                informado. A gestão vê o pedido e responde quando o número
                estiver no perfil.
              </p>
            )}
            <Link href="/" className="mt-4 block text-sm underline underline-offset-4">
              Voltar à página
            </Link>
          </div>
        ) : (
          <form className="mt-8 space-y-4" onSubmit={submit} noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="name">Nome</Label>
              <Input
                id="name"
                className="h-11"
                value={fields.name}
                aria-invalid={Boolean(issues.name)}
                onChange={(event) =>
                  setFields({ ...fields, name: event.target.value })
                }
              />
              {issues.name ? <p className="text-sm text-destructive">{issues.name}</p> : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Telefone com DDD</Label>
              <Input
                id="phone"
                className="h-11"
                inputMode="tel"
                value={fields.phone}
                aria-invalid={Boolean(issues.phone)}
                onChange={(event) =>
                  setFields({ ...fields, phone: event.target.value })
                }
              />
              {issues.phone ? (
                <p className="text-sm text-destructive">{issues.phone}</p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="service">Serviço</Label>
              <select
                id="service"
                className="h-11 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
                value={fields.serviceId}
                onChange={(event) =>
                  setFields({ ...fields, serviceId: event.target.value })
                }
              >
                <option value="">Ainda não sei</option>
                {data.services.map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="date">Data, se já tiver</Label>
              <Input
                id="date"
                type="date"
                className="h-11"
                value={fields.date}
                onChange={(event) =>
                  setFields({ ...fields, date: event.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="message">O que você precisa</Label>
              <Textarea
                id="message"
                rows={5}
                value={fields.message}
                aria-invalid={Boolean(issues.message)}
                onChange={(event) =>
                  setFields({ ...fields, message: event.target.value })
                }
              />
              {issues.message ? (
                <p className="text-sm text-destructive">{issues.message}</p>
              ) : null}
            </div>
            {serverError ? (
              <p className="text-sm text-destructive" role="alert">
                {serverError}
              </p>
            ) : null}
            <Button
              type="submit"
              className="h-11 w-full bg-[#0f766e] text-white hover:bg-[#115e59]"
              disabled={pending}
            >
              {pending ? "Enviando..." : "Enviar pedido"}
            </Button>
          </form>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
