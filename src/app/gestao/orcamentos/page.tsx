"use client";

import { useState } from "react";

import { ErrorText, PageTitle, useAction } from "@/components/gestao/fields";
import { useGestao } from "@/components/gestao/gate";
import { Button } from "@/components/ui/button";
import {
  formatDay,
  formatPhone,
  formatStamp,
  statusLabels,
  whatsappUrl,
  type QuoteStatus,
} from "@/lib/model";

const filters: Array<QuoteStatus | "todos"> = [
  "todos",
  "novo",
  "respondido",
  "fechado",
];

export default function QuotesPage() {
  const gestao = useGestao();
  const [filter, setFilter] = useState<QuoteStatus | "todos">("todos");
  const { error, pending, run } = useAction();
  if (!gestao.data) return null;
  const { data, save } = gestao;
  const quotes = data.quotes.filter(
    (quote) => filter === "todos" || quote.status === filter,
  );

  return (
    <div>
      <PageTitle
        title="Orçamentos"
        detail="Cada pedido da página pública fica aqui. A resposta segue no WhatsApp da pessoa."
      />
      <div className="flex flex-wrap gap-2">
        {filters.map((item) => (
          <Button
            key={item}
            type="button"
            variant={filter === item ? "default" : "outline"}
            onClick={() => setFilter(item)}
          >
            {item === "todos" ? "Todos" : statusLabels[item]}
          </Button>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
      {quotes.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">
          Nenhum orçamento neste filtro.
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {quotes.map((quote) => {
            const reply = whatsappUrl(
              quote.phone,
              `Olá, ${quote.name}. Recebi seu pedido de orçamento${quote.serviceName ? ` de ${quote.serviceName}` : ""}.`,
            );
            return (
              <li key={quote.id} className="rounded-2xl border bg-card p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-xl tracking-tight">{quote.name}</h2>
                  <p className="text-xs text-muted-foreground">{formatStamp(quote.createdAt)}</p>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatPhone(quote.phone)}
                  {quote.serviceName ? ` · ${quote.serviceName}` : ""}
                  {quote.date ? ` · ${formatDay(quote.date)}` : ""}
                </p>
                <p className="mt-3 text-sm leading-relaxed">{quote.message}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {(["novo", "respondido", "fechado"] as QuoteStatus[]).map((status) => (
                    <Button
                      key={status}
                      type="button"
                      variant={quote.status === status ? "default" : "outline"}
                      disabled={pending}
                      onClick={() =>
                        void run(async () => {
                          await save({
                            action: "set-quote-status",
                            id: quote.id,
                            status,
                          });
                        })
                      }
                    >
                      {statusLabels[status]}
                    </Button>
                  ))}
                  {reply ? (
                    <a
                      className="inline-flex h-8 items-center rounded-lg bg-[#0f766e] px-2.5 text-sm font-medium text-white"
                      href={reply}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Responder no WhatsApp
                    </a>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
