"use client";

import Link from "next/link";

import { PageTitle } from "@/components/gestao/fields";
import { useGestao } from "@/components/gestao/gate";
import { formatStamp, statusLabels } from "@/lib/model";

export default function PainelPage() {
  const gestao = useGestao();
  if (!gestao.data) return null;
  const { data } = gestao;
  const novos = data.quotes.filter((quote) => quote.status === "novo").length;
  const noAr = data.promotions.filter((item) => item.published).length;
  const ativos = data.services.filter((item) => item.active).length;
  const recentes = data.quotes.slice(0, 4);

  return (
    <div>
      <PageTitle
        title="Painel"
        detail="O que está no ar e os pedidos que ainda precisam de resposta."
      />
      <p className="mb-6 text-sm text-muted-foreground">
        {data.storage === "supabase"
          ? "Os dados do Celeiro Catavento estão no Supabase."
          : "Os dados ainda estão no arquivo deste servidor. Na Vercel, eles passam para o Supabase quando a conexão estiver feita."}
      </p>
      <ul className="grid gap-3 sm:grid-cols-3">
        <Stat label="Orçamentos novos" value={String(novos)} href="/gestao/orcamentos" />
        <Stat label="Divulgações no ar" value={String(noAr)} href="/gestao/divulgacoes" />
        <Stat label="Serviços ativos" value={String(ativos)} href="/gestao/servicos" />
      </ul>
      <section className="mt-8">
        <h2 className="text-xl tracking-tight">Últimos pedidos</h2>
        {recentes.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Ainda não chegou nenhum orçamento pela página pública.
          </p>
        ) : (
          <ul className="mt-3 divide-y border-y">
            {recentes.map((quote) => (
              <li key={quote.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 text-sm">
                <span className="min-w-0">
                  <span className="font-medium">{quote.name}</span>
                  <span className="text-muted-foreground">
                    {" "}
                    · {quote.serviceName || "sem serviço"} · {formatStamp(quote.createdAt)}
                  </span>
                </span>
                <span>{statusLabels[quote.status]}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      {!data.profile.whatsapp ? (
        <p className="mt-6 text-sm">
          O WhatsApp ainda está vazio.{" "}
          <Link href="/gestao/perfil" className="underline underline-offset-4">
            Informe o número no perfil
          </Link>{" "}
          para o visitante cair direto na conversa.
        </p>
      ) : null}
    </div>
  );
}

function Stat({
  label,
  value,
  href,
}: {
  label: string;
  value: string;
  href: string;
}) {
  return (
    <li>
      <Link href={href} className="block rounded-2xl border bg-card p-4 hover:bg-accent">
        <p className="font-heading text-3xl tracking-tight">{value}</p>
        <p className="mt-1 text-sm text-muted-foreground">{label}</p>
      </Link>
    </li>
  );
}
