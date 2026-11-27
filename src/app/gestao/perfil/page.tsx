"use client";

import { useState } from "react";

import {
  ErrorText,
  PageTitle,
  SavedNote,
  SaveButton,
  TextField,
  useAction,
} from "@/components/gestao/fields";
import { useGestao } from "@/components/gestao/gate";
import { formatPhone, normalizeWhatsapp } from "@/lib/model";

export default function ProfilePage() {
  const gestao = useGestao();
  const [profile, setProfile] = useState(() => {
    const source = gestao.data?.profile;
    if (!source) {
      return {
        name: "",
        slogan: "",
        about: "",
        city: "",
        hours: "",
        whatsapp: "",
        example: true,
      };
    }
    return {
      ...source,
      whatsapp: source.whatsapp ? formatPhone(source.whatsapp) : "",
    };
  });
  const { error, pending, saved, run } = useAction();
  if (!gestao.data) return null;
  const { data, save } = gestao;

  return (
    <div>
      <PageTitle
        title="Perfil"
        detail="Este texto é o que a página pública mostra. O WhatsApp é o número que recebe o orçamento."
      />
      {data.profile.example ? (
        <p className="mb-4 rounded-xl bg-accent px-4 py-3 text-sm">
          O perfil ainda é o exemplo do Celeiro Catavento. Salvar troca a página pelo
          que você escrever aqui.
        </p>
      ) : null}
      <form
        className="max-w-xl space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => {
            await save({
              action: "save-profile",
              name: profile.name,
              slogan: profile.slogan,
              about: profile.about,
              city: profile.city,
              hours: profile.hours,
              whatsapp: profile.whatsapp,
            });
            const digits = normalizeWhatsapp(profile.whatsapp);
            if (digits) {
              setProfile((current) => ({ ...current, whatsapp: formatPhone(digits) }));
            }
          });
        }}
      >
        <TextField
          label="Nome do negócio"
          value={profile.name}
          onChange={(name) => setProfile({ ...profile, name })}
        />
        <TextField
          label="Frase de apresentação"
          value={profile.slogan}
          onChange={(slogan) => setProfile({ ...profile, slogan })}
        />
        <TextField
          label="Sobre"
          value={profile.about}
          multiline
          onChange={(about) => setProfile({ ...profile, about })}
        />
        <TextField
          label="Cidade"
          value={profile.city}
          onChange={(city) => setProfile({ ...profile, city })}
        />
        <TextField
          label="Horário"
          value={profile.hours}
          onChange={(hours) => setProfile({ ...profile, hours })}
        />
        <TextField
          label="WhatsApp com DDD"
          value={profile.whatsapp}
          onChange={(whatsapp) => setProfile({ ...profile, whatsapp })}
        />
        <ErrorText>{error}</ErrorText>
        <SavedNote saved={saved} />
        <SaveButton pending={pending}>Salvar perfil</SaveButton>
      </form>
    </div>
  );
}
