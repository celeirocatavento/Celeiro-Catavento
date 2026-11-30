"use client";

import { useEffect, useState } from "react";

import { LogoMark } from "@/components/logo-mark";
import { PlaceMap } from "@/components/place-map";
import { celeiroAddress, isWhatsapp, quoteMessage } from "@/lib/model";

export type PublicFoto = { id: string; t: string };

export function PublicSite({
  fotos,
  whatsapp,
  mensagem = "",
}: {
  fotos: PublicFoto[];
  whatsapp: string;
  mensagem?: string;
}) {
  const [note, setNote] = useState("");
  const [slide, setSlide] = useState(0);
  const text = quoteMessage("", mensagem);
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
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearInterval(timer);
    };
  }, [fotos.length]);

  function ask(event: React.MouseEvent) {
    if (link) return;
    event.preventDefault();
    setNote("O WhatsApp do Celeiro ainda não foi informado.");
  }

  return (
    <>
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
        <div className="hero-brand">
          <LogoMark />
        </div>
        <div className="hero-copy">
          <h1>Seu evento dentro de um celeiro de verdade.</h1>
          <p>Casamentos, aniversários e encontros de família em um celeiro de madeira cercado de pasto.</p>
          <a className="btn" href="#local">
            Como chegar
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
      <div className="two" id="local">
        <div className="rv">
          <h2>Nossa Localização</h2>
          <div className="place">
            <p>Estamos em um local de fácil acesso para oferecer mais comodidade a você.</p>
            <p>
              Consulte o mapa abaixo para encontrar nosso endereço e planejar sua visita. Caso tenha dúvidas
              sobre como chegar ou precise de mais informações, entre em contato com nossa equipe. Será um prazer
              recebê-lo!
            </p>
            <p className="m">{celeiroAddress}</p>
            <PlaceMap />
          </div>
          {note ? <p className="leg note">{note}</p> : null}
        </div>
      </div>
      <div className="contact-fabs">
        <a
          className="fab ig"
          href="https://www.instagram.com/celeiro.catavento/"
          target="_blank"
          rel="noopener"
          aria-label="Instagram do Celeiro Catavento"
        >
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
            <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
            <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" />
          </svg>
          <span>Instagram</span>
        </a>
        <a
          className="fab"
          href={link || "#local"}
          target={link ? "_blank" : undefined}
          rel={link ? "noopener" : undefined}
          aria-label="Pedir orçamento pelo WhatsApp"
          onClick={ask}
        >
          <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
            <path d="M12.04 2C6.58 2 2.15 6.4 2.15 11.83c0 1.74.46 3.44 1.34 4.94L2 22l5.39-1.41a10 10 0 0 0 4.65 1.16h.01c5.46 0 9.89-4.4 9.89-9.83C21.94 6.4 17.5 2 12.04 2zm5.76 13.89c-.24.68-1.4 1.3-1.93 1.38-.49.07-1.1.1-1.78-.11-.41-.13-.94-.3-1.62-.59-2.85-1.23-4.7-4.1-4.84-4.29-.14-.19-1.15-1.53-1.15-2.92s.73-2.07 1-2.35c.24-.26.64-.38.85-.38h.61c.2 0 .46-.07.72.55.27.64.91 2.22.99 2.38.08.16.13.35.03.56-.1.21-.15.34-.3.52-.14.17-.3.37-.43.5-.14.14-.29.29-.12.56.16.27.73 1.2 1.56 1.95 1.08.96 1.98 1.26 2.26 1.4.28.14.44.12.61-.07.16-.19.7-.82.89-1.1.19-.28.38-.23.64-.14.26.09 1.64.77 1.92.91.28.14.47.21.54.33.07.12.07.68-.17 1.36z" />
          </svg>
          <span>Pedir orçamento</span>
        </a>
      </div>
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
