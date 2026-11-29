"use client";

import { useEffect, useState } from "react";

import { Calendar } from "@/components/calendar";
import { LogoMark } from "@/components/logo-mark";
import { isWhatsapp, quoteMessage, showDay } from "@/lib/model";

export type PublicFoto = { id: string; t: string };

export function PublicSite({
  busy,
  fotos,
  whatsapp,
  mensagem = "",
}: {
  busy: string[];
  fotos: PublicFoto[];
  whatsapp: string;
  mensagem?: string;
}) {
  const [month, setMonth] = useState(() => new Date());
  const [chosen, setChosen] = useState("");
  const [note, setNote] = useState("");
  const [slide, setSlide] = useState(0);
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const occupied = new Set(busy);
  const text = quoteMessage(chosen, mensagem);
  const link = isWhatsapp(whatsapp)
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`
    : "";

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const items = document.querySelectorAll(".rv");
    if (reduced || !window.IntersectionObserver) {
      items.forEach((item) => item.classList.add("in"));
    } else {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("in");
            observer.unobserve(entry.target);
          });
        },
        { threshold: 0.12 },
      );
      items.forEach((item, index) => {
        (item as HTMLElement).style.transitionDelay = `${(index % 3) * 90}ms`;
        observer.observe(item);
      });
    }
    const onScroll = () => {
      const background = document.querySelector(".hbg") as HTMLElement | null;
      if (background) background.style.transform = `translateY(${Math.min(window.scrollY, 900) * 0.25}px)`;
    };
    if (!reduced) window.addEventListener("scroll", onScroll, { passive: true });
    let timer = 0;
    if (fotos.length > 1 && !reduced) {
      timer = window.setInterval(() => setSlide((current) => (current + 1) % fotos.length), 5500);
    }
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearInterval(timer);
    };
  }, [fotos.length, busy.length]);

  function ask(event: React.MouseEvent) {
    if (link) return;
    event.preventDefault();
    setNote("O WhatsApp do Celeiro ainda não foi informado.");
  }

  return (
    <>
      <div className="top">
        <span className="brand">
          <LogoMark />
          <b>Celeiro Catavento</b>
        </span>
      </div>
      <section className={fotos.length ? "hero hb" : "hero"}>
        {fotos.length ? (
          <div className="hbg">
            {fotos.map((foto, index) => (
              <img
                key={foto.id}
                src={`/api/fotos/${foto.id}`}
                alt=""
                className={index === slide ? "on" : ""}
              />
            ))}
          </div>
        ) : null}
        <div>
          <h1>Seu evento dentro de um celeiro de verdade.</h1>
          <p>Casamentos, aniversários e encontros de família em um celeiro de madeira cercado de pasto.</p>
          <a className="btn" href="#orc">
            Ver datas livres
          </a>
        </div>
        {fotos.length ? null : <Barn />}
      </section>
      <section className="band">
        <div className="wrap">
          <h2>O que você encontra aqui</h2>
          <div className="cols">
            {[
              ["Salão principal", "Vigas aparentes, piso de madeira e pé-direito alto."],
              ["Área externa", "Gramado para cerimônia ao ar livre e estacionamento na propriedade."],
              ["Cozinha de apoio", "Equipada para o seu buffet ou para fornecedores indicados."],
            ].map(([title, text]) => (
              <div className="rv" key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      {fotos.length ? <Gallery fotos={fotos} /> : null}
      <div className="two" id="orc">
        <div className="rv">
          <h2>Datas disponíveis</h2>
          <Calendar
            month={month}
            onMonth={setMonth}
            selected={chosen}
            today={todayKey}
            mark={(day) => ({ busy: occupied.has(day), label: "Ocupado" })}
            onPick={(day, isBusy) => {
              if (isBusy) {
                setNote("Esta data já está ocupada. Escolha outra.");
                return;
              }
              setChosen(day);
              setNote(`Data escolhida: ${showDay(day)}. Toque no botão verde Pedir orçamento para enviar.`);
            }}
          />
          {note ? <p className="leg note">{note}</p> : null}
        </div>
      </div>
      <a
        className="fab"
        href={link || "#orc"}
        target={link ? "_blank" : undefined}
        rel={link ? "noopener" : undefined}
        aria-label="Pedir orçamento pelo WhatsApp"
        onClick={ask}
      >
        <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
          <path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
        </svg>
        <span>Pedir orçamento</span>
      </a>
      <footer>Celeiro Catavento · Instagram @celeiro.catavento</footer>
    </>
  );
}

function Gallery({ fotos }: { fotos: PublicFoto[] }) {
  const seconds = Math.max(24, fotos.length * 6);
  const figures = (hidden: boolean) =>
    fotos.map((foto) => (
      <figure key={`${hidden ? "b" : "a"}-${foto.id}`} aria-hidden={hidden || undefined}>
        <img
          src={`/api/fotos/${foto.id}`}
          alt={hidden ? "" : foto.t || "Foto do Celeiro Catavento"}
          loading="lazy"
        />
        {foto.t ? <figcaption>{foto.t}</figcaption> : null}
      </figure>
    ));
  return (
    <section className="rv in" style={{ padding: "3rem 0 0" }}>
      <h2>Conheça o espaço</h2>
      <div className="mq">
        <div className="trk" style={{ animationDuration: `${seconds}s` }}>
          {figures(false)}
          {figures(true)}
        </div>
      </div>
    </section>
  );
}

function Barn() {
  return (
    <svg className="barn" viewBox="0 0 400 320" role="img" aria-label="Ilustração de um celeiro vermelho com porta em X">
      <rect className="gr" y="285" width="400" height="35" />
      <rect className="w" x="50" y="110" width="300" height="175" />
      <path className="p" d="M80 110v175M110 110v175M140 110v175M170 110v175M200 110v175M230 110v175M260 110v175M290 110v175M320 110v175" />
      <polygon className="r" points="30,115 200,25 370,115 350,125 200,48 50,125" />
      <rect className="t" x="145" y="175" width="110" height="110" />
      <path className="t" d="M145 175l110 110M255 175L145 285" />
    </svg>
  );
}
