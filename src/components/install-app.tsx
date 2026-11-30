"use client";

import { useEffect, useRef, useState } from "react";

type Platform = "ios" | "android" | "other";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function runningInstalled() {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || Boolean(nav.standalone);
}

export function InstallApp() {
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState(true);
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<Platform>("other");
  const [inApp, setInApp] = useState(false);
  const promptRef = useRef<InstallPromptEvent | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ua = navigator.userAgent;
    const ios =
      /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const android = /Android/i.test(ua);
    setPlatform(ios ? "ios" : android ? "android" : "other");
    setInApp(/Instagram|FBAN|FBAV|FB_IAB|WhatsApp|Line\/|TikTok|Snapchat/i.test(ua));
    setHidden(runningInstalled());
    setReady(true);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const onPrompt = (event: Event) => {
      event.preventDefault();
      promptRef.current = event as InstallPromptEvent;
    };
    const onInstalled = () => {
      setHidden(true);
      setOpen(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    cardRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function install() {
    const prompt = promptRef.current;
    if (prompt) {
      try {
        await prompt.prompt();
        const choice = await prompt.userChoice;
        promptRef.current = null;
        if (choice.outcome === "accepted") setHidden(true);
        return;
      } catch {
        promptRef.current = null;
      }
    }
    setOpen(true);
  }

  if (!ready || hidden) return null;

  const showIos = platform !== "android";
  const showAndroid = platform !== "ios";

  return (
    <>
      <button type="button" className="btn line" onClick={install}>
        Instalar
      </button>
      {open ? (
        <div className="install-back" onClick={() => setOpen(false)}>
          <div
            className="install-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-title"
            tabIndex={-1}
            ref={cardRef}
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="install-title">Instalar o Celeiro Catavento</h2>
            {inApp ? (
              <p>
                Abra este link no Safari, no iPhone, ou no Chrome, no Android. O navegador de dentro do WhatsApp e
                do Instagram não coloca o site na tela de início.
              </p>
            ) : (
              <p>O ícone da logo fica na tela inicial e o site abre como um aplicativo.</p>
            )}
            {showIos ? (
              <>
                <h3>iPhone</h3>
                <ol>
                  <li>No Safari, toque em Compartilhar, o quadrado com a seta para cima.</li>
                  <li>Toque em Adicionar à Tela de Início.</li>
                  <li>Toque em Adicionar.</li>
                </ol>
              </>
            ) : null}
            {showAndroid ? (
              <>
                <h3>Android</h3>
                <ol>
                  <li>No Chrome, toque nos três pontos do menu.</li>
                  <li>Toque em Instalar app ou Adicionar à tela inicial.</li>
                  <li>Confirme.</li>
                </ol>
              </>
            ) : null}
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              Entendi
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
