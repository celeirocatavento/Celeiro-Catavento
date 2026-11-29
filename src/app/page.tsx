"use client";

import { useEffect, useRef, useState } from "react";

import { AdminSite, type AdminData } from "@/components/admin-site";
import { PublicSite, type PublicFoto } from "@/components/public-site";

type PublicData = { busy: string[]; fotos: PublicFoto[]; whatsapp: string };
type Gate = { authenticated: false; needsPin: boolean } | AdminData;

export default function HomePage() {
  const [view, setView] = useState<"pub" | "adm">("pub");
  const [pub, setPub] = useState<PublicData | null>(null);
  const [gate, setGate] = useState<Gate | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pin, setPin] = useState("");
  const [pending, setPending] = useState(false);
  const statusTimer = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (window.location.hash === "#admin") setView("adm");
    }, 0);
    const sync = () => setView(window.location.hash === "#admin" ? "adm" : "pub");
    window.addEventListener("hashchange", sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  useEffect(() => {
    let live = true;
    const url = view === "adm" ? "/api/gestao" : "/api/public";
    fetch(url)
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Não consegui abrir a página.");
        return body;
      })
      .then((body) => {
        if (!live) return;
        if (view === "adm") setGate(body as Gate);
        else setPub(body as PublicData);
        setError("");
      })
      .catch((caught) => {
        if (live) setError(caught instanceof Error ? caught.message : "Não consegui abrir a página.");
      });
    return () => {
      live = false;
    };
  }, [view]);

  function openAdmin() {
    window.location.hash = "admin";
    setView("adm");
  }
  function openPublic() {
    window.location.hash = "";
    setView("pub");
    setPub(null);
  }

  async function send(body: Record<string, unknown>) {
    const response = await fetch("/api/gestao", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await response.json()) as Gate & { error?: string; code?: string };
    if (!response.ok) return { error: json.error, code: json.code };
    if ("authenticated" in json) setGate(json);
    if (body.action === "publish" || body.action === "set-whatsapp") setPub(null);
    window.clearTimeout(statusTimer.current);
    if (body.action === "logout") setStatus("");
    else {
      setStatus("Salvo");
      statusTimer.current = window.setTimeout(() => setStatus(""), 2200);
    }
    return {};
  }

  function upload(file: File, key: string, onProgress?: (loaded: number, total: number) => void) {
    const form = new FormData();
    form.set("file", file);
    form.set("key", key);
    return new Promise<{ error?: string; duplicate?: boolean } | void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      let settled = false;
      const finish = (run: () => void) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        run();
      };
      const timer = window.setTimeout(() => {
        xhr.abort();
        finish(() => reject(new DOMException("The operation was aborted due to timeout", "TimeoutError")));
      }, 20000);
      xhr.open("POST", "/api/gestao/fotos");
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress?.(event.loaded, event.total);
      };
      xhr.onload = () => {
        finish(() => {
          const json = parseUpload(xhr.responseText);
          if (xhr.status < 200 || xhr.status >= 300) {
            resolve({ error: json?.error || "Falha ao enviar." });
            return;
          }
          if (json?.authenticated) setGate(json);
          resolve({ duplicate: json?.duplicate });
        });
      };
      xhr.onerror = () => finish(() => reject(new Error("falha ao enviar")));
      xhr.onabort = () => finish(() => reject(new DOMException("The operation was aborted due to timeout", "TimeoutError")));
      xhr.send(form);
    });
  }

  return (
    <div className="wrap" id="app">
      {error ? (
        <main style={{ padding: "4rem 0" }}>
          <h1>A página não abriu</h1>
          <p className="m">{error}</p>
          <button className="lk" type="button" onClick={() => window.location.reload()}>
            Tentar de novo
          </button>
        </main>
      ) : null}
      {!error && view === "pub" && pub ? (
        <PublicSite busy={pub.busy} fotos={pub.fotos} whatsapp={pub.whatsapp} onAdmin={openAdmin} />
      ) : null}
      {!error && view === "pub" && !pub ? <p className="m">Carregando...</p> : null}
      {!error && view === "adm" && !gate ? <p className="m">Abrindo a gestão...</p> : null}
      {!error && view === "adm" && gate && !gate.authenticated ? (
        <Access
          needsPin={gate.needsPin}
          pin={pin}
          setPin={setPin}
          pending={pending}
          notice={status}
          onSubmit={() => {
            setPending(true);
            void send({ action: gate.needsPin ? "set-pin" : "login", pin }).then((result) => {
              setStatus(result?.error || "");
              setPending(false);
            });
          }}
          onPublic={openPublic}
        />
      ) : null}
      {!error && view === "adm" && gate && gate.authenticated ? (
        <AdminSite data={gate} status={status} onPublic={openPublic} onAction={send} onUpload={upload} />
      ) : null}
    </div>
  );
}

function parseUpload(raw: string) {
  try {
    return JSON.parse(raw) as AdminData & { error?: string; duplicate?: boolean };
  } catch {
    return null;
  }
}

function Access({
  needsPin,
  pin,
  setPin,
  pending,
  notice,
  onSubmit,
  onPublic,
}: {
  needsPin: boolean;
  pin: string;
  setPin: (value: string) => void;
  pending: boolean;
  notice: string;
  onSubmit: () => void;
  onPublic: () => void;
}) {
  return (
    <main style={{ padding: "3rem 0" }}>
      <div className="top">
        <b>Celeiro Catavento · Gestão</b>
        <button type="button" className="lk" onClick={onPublic}>
          Ver site público
        </button>
      </div>
      <div className="card" style={{ maxWidth: 460 }}>
        <b>Acesso restrito</b>
        <p className="m">
          {needsPin
            ? "Crie um PIN de 4 a 8 números. Só quem tem esse PIN entra na gestão."
            : "Digite o PIN da gestão para ver agenda, reservas, financeiro e fotos."}
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <label>
            PIN
            <input
              inputMode="numeric"
              autoComplete={needsPin ? "new-password" : "current-password"}
              value={pin}
              onChange={(event) => setPin(event.target.value)}
            />
          </label>
          {notice ? <p className="m" style={{ color: "var(--red)" }}>{notice}</p> : null}
          <button className="btn" type="submit" disabled={pending} style={{ marginTop: "0.8rem" }}>
            {needsPin ? "Criar e entrar" : "Entrar"}
          </button>
        </form>
      </div>
    </main>
  );
}
