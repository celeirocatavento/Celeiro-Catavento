"use client";

import { useState } from "react";

import {
  CheckField,
  ErrorText,
  PageTitle,
  SavedNote,
  SaveButton,
  TextField,
  useAction,
} from "@/components/gestao/fields";
import { useGestao } from "@/components/gestao/gate";
import { Button } from "@/components/ui/button";
import type { Service } from "@/lib/model";

const blank: Service = {
  id: "",
  name: "",
  description: "",
  priceLabel: "",
  active: true,
};

export default function ServicesPage() {
  const gestao = useGestao();
  const [draft, setDraft] = useState<Service | null>(null);
  const { error, pending, saved, run } = useAction();
  if (!gestao.data) return null;
  const { data, save } = gestao;

  return (
    <div>
      <PageTitle
        title="Serviços"
        detail="Os ativos aparecem na página e na lista do pedido de orçamento."
      />
      <Button type="button" className="h-10" onClick={() => setDraft({ ...blank })}>
        Novo serviço
      </Button>
      {data.services.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">Nenhum serviço cadastrado.</p>
      ) : (
        <ul className="mt-6 divide-y border-y">
          {data.services.map((item) => (
            <li key={item.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="font-medium">{item.name}</p>
                <p className="mt-1 max-w-xl text-sm text-muted-foreground">{item.description}</p>
                <p className="mt-2 text-xs tracking-wide text-muted-foreground uppercase">
                  {item.active ? "Ativo" : "Oculto"}
                  {item.priceLabel ? ` · ${item.priceLabel}` : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setDraft(item)}>
                  Editar
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    void run(async () => {
                      await save({ action: "delete-service", id: item.id });
                    })
                  }
                >
                  Apagar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {draft ? (
        <form
          className="mt-6 space-y-3 rounded-2xl border bg-card p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void run(async () => {
              await save({ action: "save-service", ...draft });
              setDraft(null);
            });
          }}
        >
          <TextField
            label="Nome"
            value={draft.name}
            onChange={(name) => setDraft({ ...draft, name })}
          />
          <TextField
            label="Descrição"
            value={draft.description}
            multiline
            onChange={(description) => setDraft({ ...draft, description })}
          />
          <TextField
            label="Preço mostrado"
            value={draft.priceLabel}
            onChange={(priceLabel) => setDraft({ ...draft, priceLabel })}
          />
          <CheckField
            label="Mostrar na página"
            checked={draft.active}
            onChange={(active) => setDraft({ ...draft, active })}
          />
          <ErrorText>{error}</ErrorText>
          <div className="flex gap-2">
            <SaveButton pending={pending}>Salvar serviço</SaveButton>
            <Button type="button" variant="ghost" onClick={() => setDraft(null)}>
              Cancelar
            </Button>
          </div>
        </form>
      ) : (
        <>
          <ErrorText>{error}</ErrorText>
          <SavedNote saved={saved} />
        </>
      )}
    </div>
  );
}
