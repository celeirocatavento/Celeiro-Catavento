"use client";

import Link from "next/link";
import { cn } from "cn";

import { buttonVariants } from "@/components/ui/button";
import {
  PublicFooter,
  PublicHeader,
  usePublicData,
} from "@/components/public/chrome";

export default function HomePage() {
  const { data, error, retry } = usePublicData();

  if (error) {
    return (
      <main className="mx-auto max-w-lg px-5 py-20">
        <h1 className="text-3xl tracking-tight">A página não abriu</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          A vitrine não carregou. Tente de novo em alguns segundos.
        </p>
        <button className="mt-5 text-sm underline" type="button" onClick={retry}>
          Tentar de novo
        </button>
      </main>
    );
  }

  if (!data) {
    return (
      <p className="px-5 py-16 text-sm text-muted-foreground">Carregando a página...</p>
    );
  }

  const { profile, services, promotions } = data;

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <PublicHeader name={profile.name} city={profile.city} />
      {profile.example ? (
        <p className="border-b bg-accent px-5 py-3 text-center text-sm">
          Conteúdo de exemplo. Entre na gestão, salve o perfil e o texto desta
          página passa a ser o do seu negócio.
        </p>
      ) : null}
      <main>
        <section className="mx-auto grid max-w-5xl gap-8 px-5 py-14 md:grid-cols-[1.4fr_0.8fr] md:items-end">
          <div>
            <p className="text-xs tracking-[0.18em] text-primary uppercase">
              {profile.city || "Atendimento"}
            </p>
            <h1 className="mt-3 max-w-xl text-5xl leading-[1.05] tracking-tight md:text-6xl">
              {profile.name}
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted-foreground">
              {profile.slogan}
            </p>
          </div>
          <div className="rounded-2xl border bg-card p-5">
            <p className="text-sm leading-relaxed">{profile.about}</p>
            <p className="mt-4 text-sm text-muted-foreground">{profile.hours}</p>
            <Link
              href="/orcamento"
              className={cn(
                buttonVariants({ size: "lg" }),
                "mt-5 h-11 w-full bg-[#0f766e] text-white hover:bg-[#115e59]",
              )}
            >
              Pedir orçamento no WhatsApp
            </Link>
          </div>
        </section>

        <section className="border-t" id="servicos">
          <div className="mx-auto max-w-5xl px-5 py-12">
            <h2 className="text-3xl tracking-tight">Serviços</h2>
            {services.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">
                Nenhum serviço publicado ainda.
              </p>
            ) : (
              <ul className="mt-6 divide-y border-y">
                {services.map((service) => (
                  <li
                    key={service.id}
                    className="grid gap-2 py-5 sm:grid-cols-[1fr_auto] sm:items-baseline"
                  >
                    <div>
                      <h3 className="text-xl tracking-tight">{service.name}</h3>
                      <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                        {service.description}
                      </p>
                    </div>
                    <p className="text-sm font-medium">{service.priceLabel}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="border-t bg-card" id="divulgacoes">
          <div className="mx-auto max-w-5xl px-5 py-12">
            <h2 className="text-3xl tracking-tight">Divulgações</h2>
            {promotions.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">
                Nada no ar neste momento. Quando o negócio publicar uma oferta,
                ela aparece aqui.
              </p>
            ) : (
              <ul className="mt-6 grid gap-4 md:grid-cols-2">
                {promotions.map((promotion) => (
                  <li key={promotion.id} className="rounded-2xl border bg-background p-5">
                    <h3 className="text-2xl tracking-tight">{promotion.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {promotion.summary}
                    </p>
                    {promotion.priceLabel ? (
                      <p className="mt-4 text-sm font-medium">{promotion.priceLabel}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </main>
      <div className="sticky bottom-0 border-t bg-background/95 p-3 sm:hidden">
        <Link
          href="/orcamento"
          className={cn(
            buttonVariants(),
            "h-11 w-full bg-[#0f766e] text-white hover:bg-[#115e59]",
          )}
        >
          Pedir orçamento
        </Link>
      </div>
      <PublicFooter />
    </div>
  );
}
