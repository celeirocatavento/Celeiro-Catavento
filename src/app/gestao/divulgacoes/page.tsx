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
import type { Promotion } from "@/lib/model";

const blank: Promotion = {
  id: "",
  title: "",
  summary: "",
  priceLabel: "",
  published: false,
};

export default function PromotionsPage() {
  const gestao = useGestao();
  const [draft, setDraft] = useState<Promotion | null>(null);
  const { error, pending, saved, run } = useAction();
  if (!gestao.data) return null;
  const { data, save } = gestao;

  return (
    <div>
      <PageTitle
        title="Divulgações"
        detail="Só entra na página pública o que estiver marcado como publicado."
      />
      <Button type="button" className="h-10" onClick={() => setDraft({ ...blank })}>
        Nova divulgação
      </Button>
      {data.promotions.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">Nenhuma divulgação ainda.</p>
      ) : (
        <ul className="mt-6 divide-y border-y">
          {data.promotions.map((item) => (
            <li key={item.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="font-medium">{item.title}</p>
                <p className="mt-1 max-w-xl text-sm text-muted-foreground">{item.summary}</p>
                <p className="mt-2 text-xs tracking-wide text-muted-foreground uppercase">
                  {item.published ? "No ar" : "Rascunho"}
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
                      await save({ action: "delete-promotion", id: item.id });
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
              await save({ action: "save-promotion", ...draft });
              setDraft(null);
            });
          }}
        >
          <TextField
            label="Título"
            value={draft.title}
            onChange={(title) => setDraft({ ...draft, title })}
          />
          <TextField
            label="O que está valendo"
            value={draft.summary}
            multiline
            onChange={(summary) => setDraft({ ...draft, summary })}
          />
          <TextField
            label="Preço ou condição"
            value={draft.priceLabel}
            onChange={(priceLabel) => setDraft({ ...draft, priceLabel })}
          />
          <CheckField
            label="Publicar na página"
            checked={draft.published}
            onChange={(published) => setDraft({ ...draft, published })}
          />
          <ErrorText>{error}</ErrorText>
          <div className="flex gap-2">
            <SaveButton pending={pending}>Salvar divulgação</SaveButton>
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
