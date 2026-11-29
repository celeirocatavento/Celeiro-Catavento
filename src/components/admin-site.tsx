"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { adminAction } from "@/app/admin/actions";
import { reportSave } from "@/lib/save-status";

import { Calendar } from "@/components/calendar";
import {
  CATEGORIAS,
  STATUS,
  TIPOS,
  defaultQuote,
  money,
  showDay,
  todayIso,
  type Despesa,
  type Evento,
  type Foto,
  type Status,
} from "@/lib/model";

export type AdminData = {
  usuario: string;
  whatsapp: string;
  mensagem: string;
  endereco: string;
  referencia: string;
  mapa: string;
  ev: Evento[];
  dp: Despesa[];
  fotos: Foto[];
  publishedBusy: string[];
};

type Section = "painel" | "agenda" | "reservas" | "fin" | "fotos" | "local";

export function AdminSite({
  section,
  data,
  dateDefault = "",
}: {
  section: Section;
  data: AdminData;
  dateDefault?: string;
}) {
  const router = useRouter();
  const [armed, setArmed] = useState("");
  const today = todayIso();
  const active = data.ev.filter((event) => event.st !== "canc");
  const onAction = async (body: Record<string, unknown>) => {
    reportSave("start");
    try {
      const result = await adminAction(body);
      const failed = Boolean(result && "error" in result && result.error);
      reportSave(failed ? "error" : "ok");
      router.refresh();
      return result;
    } catch (error) {
      reportSave("error");
      throw error;
    }
  };
  const onUpload = (file: File, key: string, onProgress?: (loaded: number, total: number) => void) => {
    reportSave("start");
    return uploadPhoto(file, key, onProgress)
      .then((result) => {
        if (result?.error) reportSave("error");
        else {
          reportSave("ok");
          router.refresh();
        }
        return result;
      })
      .catch((error: unknown) => {
        reportSave("error");
        throw error;
      });
  };

  function askDelete(id: string, run: () => void) {
    if (armed === id) {
      run();
      return;
    }
    setArmed(id);
    window.setTimeout(() => setArmed((current) => (current === id ? "" : current)), 3500);
  }

  return (
    <div className="adm">
      {section === "painel" ? <Painel data={data} active={active} today={today} onAction={onAction} /> : null}
      {section === "agenda" ? (
        <Agenda active={active} today={today} onOpenReservas={(day) => router.push(`/admin/reservas?dia=${day}`)} />
      ) : null}
      {section === "reservas" ? (
        <Reservas
          events={data.ev}
          active={active}
          dateDefault={dateDefault}
          whatsapp={data.whatsapp}
          mensagem={data.mensagem}
          armed={armed}
          askDelete={askDelete}
          onAction={onAction}
          onAdded={() => router.replace("/admin/reservas")}
        />
      ) : null}
      {section === "fin" ? (
        <Financeiro expenses={data.dp} active={active} armed={armed} askDelete={askDelete} onAction={onAction} />
      ) : null}
      {section === "fotos" ? (
        <Fotos fotos={data.fotos} armed={armed} askDelete={askDelete} onAction={onAction} onUpload={onUpload} />
      ) : null}
      {section === "local" ? <Localizacao data={data} onAction={onAction} /> : null}
    </div>
  );
}

function Localizacao({
  data,
  onAction,
}: {
  data: AdminData;
  onAction: (body: Record<string, unknown>) => Promise<{ error?: string; code?: string } | void>;
}) {
  const [address, setAddress] = useState(data.endereco);
  const [note, setNote] = useState(data.referencia);
  const [map, setMap] = useState(data.mapa);
  const [message, setMessage] = useState("");
  return (
    <>
      <h2>Localização</h2>
      <p className="m">O mapa aparece direto na página pública, abaixo do texto de como chegar.</p>
      <form
        className="fm one"
        onSubmit={(event) => {
          event.preventDefault();
          void onAction({ action: "set-local", endereco: address, referencia: note, mapa: map }).then((result) => {
            setMessage(result && "error" in result && result.error ? result.error : "Localização salva.");
          });
        }}
      >
        <label>
          Endereço
          <textarea value={address} onChange={(event) => setAddress(event.target.value)} rows={3} maxLength={240} />
        </label>
        <label>
          Como chegar
          <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={4} maxLength={500} />
        </label>
        <label>
          Link do mapa
          <input
            value={map}
            onChange={(event) => setMap(event.target.value)}
            inputMode="url"
            placeholder="https://maps.google.com/..."
            maxLength={400}
          />
        </label>
        <p className="m">Se o link ficar vazio, o mapa usa o endereço. Sem endereço, abre o ponto do Celeiro Catavento.</p>
        <button className="btn" type="submit">
          Salvar
        </button>
      </form>
      {message ? <p className="m">{message}</p> : null}
    </>
  );
}

function uploadPhoto(file: File, key: string, onProgress?: (loaded: number, total: number) => void) {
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
        let json: { error?: string; duplicate?: boolean } | null = null;
        try {
          json = JSON.parse(xhr.responseText) as { error?: string; duplicate?: boolean };
        } catch {
          json = null;
        }
        if (xhr.status < 200 || xhr.status >= 300) {
          resolve({ error: json?.error || "Falha ao enviar." });
          return;
        }
        resolve({ duplicate: json?.duplicate });
      });
    };
    xhr.onerror = () => finish(() => reject(new Error("falha ao enviar")));
    xhr.onabort = () => finish(() => reject(new DOMException("The operation was aborted due to timeout", "TimeoutError")));
    xhr.send(form);
  });
}

function sum(items: number[]) {
  return items.reduce((total, value) => total + (value || 0), 0);
}

function Painel({
  data,
  active,
  today,
  onAction,
}: {
  data: AdminData;
  active: Evento[];
  today: string;
  onAction: (body: Record<string, unknown>) => Promise<{ error?: string; code?: string } | void>;
}) {
  const month = today.slice(0, 7);
  const upcoming = active
    .filter((event) => event.d >= today && event.st !== "real")
    .sort((a, b) => (a.d < b.d ? -1 : 1));
  const received = sum(active.filter((event) => event.d.slice(0, 7) === month).map((event) => event.pago));
  const spent = sum(data.dp.filter((item) => item.d.slice(0, 7) === month).map((item) => item.v));
  const due = sum(active.map((event) => event.val)) - sum(active.map((event) => event.pago));
  const cats: Record<string, number> = {};
  data.dp.forEach((item) => {
    cats[item.c] = (cats[item.c] || 0) + item.v;
  });
  const max = Math.max(1, ...Object.values(cats));
  const [publishNote, setPublishNote] = useState("");

  return (
    <>
      <div className="grid">
        <Stat label="Próximos eventos" value={String(upcoming.length)} />
        <Stat label="A receber" value={money(due)} />
        <Stat label="Recebido no mês" value={money(received)} />
        <Stat label="Despesas no mês" value={money(spent)} />
        <Stat label="Resultado do mês" value={money(received - spent)} />
      </div>
      <h2>Receitas e despesas, últimos 6 meses</h2>
      <div className="card">
        <Chart events={active} expenses={data.dp} />
      </div>
      <h2>Despesas por categoria</h2>
      <div className="card">
        {data.dp.length === 0 ? <span className="m">Sem despesas registradas.</span> : null}
        {Object.keys(cats).map((name) => (
          <div className="bar" key={name}>
            <span>{name}</span>
            <i style={{ width: `${(cats[name] / max) * 100}%` }} />
            <span>{money(cats[name])}</span>
          </div>
        ))}
      </div>
      <h2>Próximas datas</h2>
      <div className="list">
        {upcoming.length === 0 ? <span className="m">Nenhum evento futuro.</span> : null}
        {upcoming.slice(0, 5).map((event) => (
          <div className="row" key={event.id}>
            <b>
              {showDay(event.d)} · {event.nome}
            </b>
            <span className={`tag ${STATUS[event.st][1]}`}>{STATUS[event.st][0]}</span>
          </div>
        ))}
      </div>
      <h2>Site público</h2>
      <p className="m">
        O calendário do site público mostra as datas ocupadas da última vez que você publicou.
        As fotos entram junto.
      </p>
      <p>
        <a className="lk" href="/" target="_blank" rel="noopener">
          Abrir o site público
        </a>
      </p>
      <p style={{ display: "flex", gap: "0.6rem", alignItems: "center", flexWrap: "wrap" }}>
        <button
          className="btn"
          type="button"
          onClick={() => {
            setPublishNote("Publicando…");
            void onAction({ action: "publish" }).then((result) => {
              setPublishNote(result?.error || "Datas e fotos publicadas.");
            });
          }}
        >
          Atualizar datas ocupadas no site público
        </button>
        <span className="m">{publishNote}</span>
      </p>
    </>
  );
}

function Agenda({
  active,
  today,
  onOpenReservas,
}: {
  active: Evento[];
  today: string;
  onOpenReservas: (day: string) => void;
}) {
  const [month, setMonth] = useState(() => new Date());
  const [selected, setSelected] = useState("");
  const dayEvents = active.filter((event) => event.d === selected);
  return (
    <>
      <h2>Verificar disponibilidade</h2>
      <Calendar
        month={month}
        onMonth={setMonth}
        selected={selected}
        today={today}
        allowPast
        mark={(day) => {
          const found = active.filter((event) => event.d === day);
          return { busy: found.length > 0, label: found[0]?.nome || "" };
        }}
        onPick={(day) => setSelected(day)}
      />
      {selected ? (
        <div className="list">
          <b>
            {showDay(selected)}
            {dayEvents.length ? " · ocupado" : " · livre"}
          </b>
          {dayEvents.map((event) => (
            <div className="row" key={event.id}>
              <span>
                {event.nome} · {event.tipo}
              </span>
              <span className={`tag ${STATUS[event.st][1]}`}>{STATUS[event.st][0]}</span>
            </div>
          ))}
          <button className="btn" type="button" onClick={() => onOpenReservas(selected)}>
            Nova reserva neste dia
          </button>
        </div>
      ) : null}
    </>
  );
}

function Reservas({
  events,
  active,
  dateDefault,
  whatsapp,
  mensagem,
  armed,
  askDelete,
  onAction,
  onAdded,
}: {
  events: Evento[];
  active: Evento[];
  dateDefault: string;
  whatsapp: string;
  mensagem: string;
  armed: string;
  askDelete: (id: string, run: () => void) => void;
  onAction: (body: Record<string, unknown>) => Promise<{ error?: string; code?: string } | void>;
  onAdded: () => void;
}) {
  const [notice, setNotice] = useState("");
  const [forceDay, setForceDay] = useState("");
  const [phone, setPhone] = useState(whatsapp);
  const [message, setMessage] = useState(mensagem || defaultQuote);
  const [saved, setSaved] = useState("");
  const sorted = [...events].sort((a, b) => (a.d < b.d ? -1 : 1));
  return (
    <>
      <h2>Nova reserva</h2>
      <form
        key={dateDefault || "nova"}
        className="fm card"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const day = String(form.get("d") || "");
          const nome = String(form.get("nome") || "");
          if (!nome || !day) {
            setNotice("Preencha o nome do cliente e a data.");
            return;
          }
          const taken = active.some((item) => item.d === day) && String(form.get("st")) !== "canc";
          if (taken && forceDay !== day) {
            setForceDay(day);
            setNotice(`Já existe reserva em ${showDay(day)}. Clique em Adicionar reserva de novo para confirmar.`);
            return;
          }
          const formElement = event.currentTarget;
          void onAction({
            action: "add-event",
            nome,
            tipo: form.get("tipo"),
            d: day,
            n: form.get("n"),
            val: form.get("val"),
            pago: form.get("pago"),
            st: form.get("st"),
            force: forceDay === day,
          }).then((result) => {
            if (result?.error) {
              setNotice(result.error);
              return;
            }
            setForceDay("");
            setNotice("");
            onAdded();
            formElement.reset();
          });
        }}
      >
        <Field label="Cliente" name="nome" />
        <Select label="Tipo" name="tipo" options={TIPOS.map((item) => [item, item])} />
        <Field label="Data" name="d" type="date" defaultValue={dateDefault} />
        <Field label="Convidados" name="n" type="number" />
        <Field label="Valor (R$)" name="val" type="number" step="0.01" />
        <Field label="Sinal pago (R$)" name="pago" type="number" step="0.01" />
        <Select
          label="Situação"
          name="st"
          options={(Object.keys(STATUS) as Status[]).map((key) => [key, STATUS[key][0]])}
        />
        <button className="btn" type="submit">
          Adicionar reserva
        </button>
        {notice ? (
          <p className="m" style={{ gridColumn: "1 / -1", color: "var(--red)", margin: 0 }}>
            {notice}
          </p>
        ) : null}
      </form>
      <h2>Todas as reservas</h2>
      <div className="list">
        {sorted.length === 0 ? <span className="m">Nenhuma reserva ainda.</span> : null}
        {sorted.map((event) => (
          <div className="row" key={event.id}>
            <div>
              <b>
                {showDay(event.d)} · {event.nome}
              </b>
              <div className="m">
                {event.tipo}
                {event.n ? ` · ${event.n} convidados` : ""} · {money(event.val)} (pago {money(event.pago)}, falta{" "}
                {money(event.val - event.pago)})
              </div>
            </div>
            <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
              <select
                aria-label="Situação"
                style={{ width: "auto" }}
                value={event.st}
                onChange={(change) => void onAction({ action: "set-status", id: event.id, st: change.target.value })}
              >
                {(Object.keys(STATUS) as Status[]).map((key) => (
                  <option key={key} value={key}>
                    {STATUS[key][0]}
                  </option>
                ))}
              </select>
              <Payment
                onPay={(amount) => void onAction({ action: "add-payment", id: event.id, amount })}
              />
              <button
                className="btn s"
                type="button"
                onClick={() => askDelete(event.id, () => void onAction({ action: "delete-event", id: event.id }))}
              >
                {armed === event.id ? "Confirmar exclusão?" : "Excluir"}
              </button>
            </div>
          </div>
        ))}
      </div>
      <h2>WhatsApp</h2>
      <p className="m">Esse número e essa mensagem são usados no botão de orçamento do site público.</p>
      <form
        className="fm one"
        onSubmit={(event) => {
          event.preventDefault();
          void onAction({ action: "set-whatsapp", whatsapp: phone, mensagem: message }).then((result) => {
            setSaved(result?.error || "Número e mensagem salvos.");
          });
        }}
      >
        <label>
          WhatsApp dos orçamentos
          <input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" />
        </label>
        <label>
          Mensagem do WhatsApp
          <textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={6} maxLength={1000} />
        </label>
        <p className="m">Escreva {"{data}"} no ponto em que a data escolhida no calendário deve aparecer.</p>
        <button className="btn" type="submit">
          Salvar
        </button>
      </form>
      {saved ? <p className="m">{saved}</p> : null}
    </>
  );
}

function Financeiro({
  expenses,
  active,
  armed,
  askDelete,
  onAction,
}: {
  expenses: Despesa[];
  active: Evento[];
  armed: string;
  askDelete: (id: string, run: () => void) => void;
  onAction: (body: Record<string, unknown>) => Promise<{ error?: string; code?: string } | void>;
}) {
  const received = sum(active.map((event) => event.pago));
  const spent = sum(expenses.map((item) => item.v));
  const sorted = [...expenses].sort((a, b) => (a.d < b.d ? 1 : -1));
  return (
    <>
      <div className="grid">
        <Stat label="Total recebido" value={money(received)} />
        <Stat label="Total de despesas" value={money(spent)} />
        <Stat label="Saldo" value={money(received - spent)} />
      </div>
      <h2>Nova despesa</h2>
      <form
        className="fm card"
        onSubmit={(event) => {
          event.preventDefault();
          const formElement = event.currentTarget;
          const form = new FormData(formElement);
          void onAction({
            action: "add-expense",
            t: form.get("t"),
            c: form.get("c"),
            d: form.get("d"),
            v: form.get("v"),
          }).then((result) => {
            if (!result?.error) formElement.reset();
          });
        }}
      >
        <Field label="Descrição" name="t" />
        <Select label="Categoria" name="c" options={CATEGORIAS.map((item) => [item, item])} />
        <Field label="Data" name="d" type="date" defaultValue={todayIso()} />
        <Field label="Valor (R$)" name="v" type="number" step="0.01" />
        <button className="btn" type="submit">
          Adicionar despesa
        </button>
      </form>
      <h2>Despesas</h2>
      <div className="list">
        {sorted.length === 0 ? <span className="m">Nenhuma despesa registrada.</span> : null}
        {sorted.map((item) => (
          <div className="row" key={item.id}>
            <div>
              <b>{item.t}</b>
              <div className="m">
                {showDay(item.d)} · {item.c}
              </div>
            </div>
            <div style={{ display: "flex", gap: "0.6rem", alignItems: "center" }}>
              <b>{money(item.v)}</b>
              <button
                className="btn s"
                type="button"
                onClick={() => askDelete(item.id, () => void onAction({ action: "delete-expense", id: item.id }))}
              >
                {armed === item.id ? "Confirmar exclusão?" : "Excluir"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function Fotos({
  fotos,
  armed,
  askDelete,
  onAction,
  onUpload,
}: {
  fotos: Foto[];
  armed: string;
  askDelete: (id: string, run: () => void) => void;
  onAction: (body: Record<string, unknown>) => Promise<{ error?: string; code?: string } | void>;
  onUpload: (
    file: File,
    key: string,
    onProgress?: (loaded: number, total: number) => void,
  ) => Promise<{ error?: string; duplicate?: boolean } | void>;
}) {
  const [note, setNote] = useState("");
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const sending = useRef(false);

  async function send(files: File[]) {
    if (sending.current) return;
    const images = files.filter(
      (file) => file.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|avif|heic|heif)$/i.test(file.name),
    );
    if (!images.length) {
      setProgress(null);
      setNote(`Nenhuma foto encontrada nessa pasta (${files.length} arquivos lidos).`);
      return;
    }
    sending.current = true;
    setNote("");
    let added = 0;
    let duplicate = 0;
    const failed: string[] = [];
    try {
      for (const file of images) {
        const place = added + duplicate + failed.length + 1;
        setProgress({ current: place, total: images.length, name: file.name, phase: "preparando", ratio: 0 });
        try {
          const shrunk = await shrink(file);
          if (!shrunk && file.size > 1_200_000) {
            failed.push(`${file.name} (muito pesada; envie um JPG menor)`);
            continue;
          }
          setProgress({ current: place, total: images.length, name: file.name, phase: "enviando", ratio: 0 });
          const payload = shrunk ? new File([shrunk], file.name, { type: "image/jpeg" }) : file;
          const result = await onUpload(payload, `${file.name}|${file.size}`, (loaded, total) => {
            setProgress({
              current: place,
              total: images.length,
              name: file.name,
              phase: "enviando",
              ratio: total > 0 ? Math.min(1, loaded / total) : 0,
            });
          });
          if (result?.duplicate) duplicate += 1;
          else if (result?.error) failed.push(`${file.name} (${result.error})`);
          else added += 1;
        } catch (error) {
          const timedOut = error instanceof DOMException && (error.name === "TimeoutError" || error.name === "AbortError");
          const message = timedOut ? "o envio passou de 20 segundos" : error instanceof Error ? error.message : "falha ao enviar";
          failed.push(`${file.name} (${message})`);
        }
      }
    } finally {
      sending.current = false;
      setProgress(null);
    }
    const ignored = files.length - images.length;
    setNote(
      `${added} foto(s) adicionada(s)${duplicate ? `, ${duplicate} já existiam` : ""}${
        failed.length ? `. Falharam ${failed.length}: ${failed.slice(0, 3).join("; ")}` : ""
      }${ignored ? `, ${ignored} arquivo(s) ignorado(s) por não serem fotos` : ""}.`,
    );
  }

  return (
    <>
      <h2>Fotos do site</h2>
      <p className="m">
        As fotos aparecem na página pública depois que você clicar em Atualizar datas ocupadas no site
        público, no Painel.
      </p>
      <label>
        Adicionar fotos
        <input
          type="file"
          accept="image/*"
          multiple
          aria-label="Escolher fotos"
          disabled={progress !== null}
          onChange={(event) => {
            const list = [...(event.target.files || [])];
            event.target.value = "";
            void send(list);
          }}
        />
      </label>
      <label>
        Ou adicionar uma pasta inteira (inclui subpastas)
        <input
          type="file"
          multiple
          disabled={progress !== null}
          aria-label="Escolher pasta"
          ref={(node) => {
            node?.setAttribute("webkitdirectory", "");
          }}
          onChange={(event) => {
            const list = [...(event.target.files || [])].sort((a, b) =>
              (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, undefined, {
                numeric: true,
              }),
            );
            event.target.value = "";
            void send(list);
          }}
        />
      </label>
      {progress ? <UploadBar progress={progress} /> : null}
      {note ? <p className="m">{note}</p> : null}
      <div className="gal" style={{ marginTop: "1rem" }}>
        {fotos.length === 0 ? <span className="m">Nenhuma foto ainda.</span> : null}
        {fotos.map((foto, index) => (
          <figure key={foto.id}>
            <img src={`/api/fotos/${foto.id}`} alt={foto.t || "Foto"} />
            <input
              aria-label="Legenda"
              defaultValue={foto.t}
              placeholder="Legenda (opcional)"
              onBlur={(event) => {
                if (event.target.value !== foto.t) {
                  void onAction({ action: "caption", id: foto.id, t: event.target.value });
                }
              }}
            />
            <div style={{ display: "flex", gap: "0.3rem", marginTop: "0.3rem" }}>
              <button
                className="btn s"
                type="button"
                aria-label="Mover para trás"
                disabled={index === 0}
                onClick={() => void onAction({ action: "move-photo", id: foto.id, dir: -1 })}
              >
                ‹
              </button>
              <button
                className="btn s"
                type="button"
                aria-label="Mover para frente"
                disabled={index === fotos.length - 1}
                onClick={() => void onAction({ action: "move-photo", id: foto.id, dir: 1 })}
              >
                ›
              </button>
              <button
                className="btn s"
                type="button"
                onClick={() => askDelete(foto.id, () => void onAction({ action: "delete-photo", id: foto.id }))}
              >
                {armed === foto.id ? "Confirmar exclusão?" : "Excluir"}
              </button>
            </div>
          </figure>
        ))}
      </div>
    </>
  );
}

function Chart({ events, expenses }: { events: Evento[]; expenses: Despesa[] }) {
  const months: string[] = [];
  for (let index = 5; index >= 0; index -= 1) {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - index);
    months.push(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`);
  }
  const received = months.map((key) =>
    sum(events.filter((event) => event.d.slice(0, 7) === key).map((event) => event.pago)),
  );
  const spent = months.map((key) =>
    sum(expenses.filter((item) => item.d.slice(0, 7) === key).map((item) => item.v)),
  );
  const peak = Math.max(0, ...received, ...spent);
  const max = peak || 1;
  return (
    <svg className="c" viewBox="0 0 600 210" role="img" aria-label="Receitas e despesas dos últimos 6 meses">
      {months.map((key, index) => {
        const x = 30 + index * 92;
        const receivedHeight = (received[index] / max) * 150;
        const spentHeight = (spent[index] / max) * 150;
        return (
          <g key={key}>
            <rect className="ca" x={x} y={170 - receivedHeight} width="34" height={receivedHeight} />
            <rect className="cb" x={x + 36} y={170 - spentHeight} width="34" height={spentHeight} />
            <text x={x + 35} y="190" textAnchor="middle">
              {key.slice(5)}/{key.slice(2, 4)}
            </text>
          </g>
        );
      })}
      <text x="30" y="14">
        Verde: recebido · Vermelho: despesas
        {peak ? ` · máx. ${money(peak)}` : ""}
      </text>
    </svg>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <small>{label}</small>
      <b>{value}</b>
    </div>
  );
}

function Field({
  label,
  name,
  type = "text",
  step,
  defaultValue,
}: {
  label: string;
  name: string;
  type?: string;
  step?: string;
  defaultValue?: string;
}) {
  return (
    <label>
      {label}
      <input name={name} type={type} step={step} defaultValue={defaultValue} />
    </label>
  );
}

function Select({ label, name, options }: { label: string; name: string; options: readonly (readonly [string, string])[] }) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={options[0]?.[0]}>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function Payment({ onPay }: { onPay: (amount: number) => void }) {
  const [value, setValue] = useState("");
  return (
    <span className="pay">
      <input
        type="number"
        step="0.01"
        min="0"
        placeholder="Valor recebido"
        aria-label="Valor recebido"
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <button
        className="btn s"
        type="button"
        onClick={() => {
          const amount = Number(value.replace(",", "."));
          if (amount > 0) {
            onPay(amount);
            setValue("");
          }
        }}
      >
        Registrar pagamento
      </button>
    </span>
  );
}

type UploadProgress = {
  current: number;
  total: number;
  name: string;
  phase: "preparando" | "enviando";
  ratio: number;
};

function UploadBar({ progress }: { progress: UploadProgress }) {
  const done = progress.current - 1 + (progress.phase === "enviando" ? progress.ratio : 0);
  const percent = Math.max(0, Math.min(100, Math.round((done / progress.total) * 100)));
  const label = progress.phase === "preparando" ? "Preparando" : "Enviando";
  return (
    <div className="upload">
      <div className="upload-top">
        <span>
          {label} {progress.current} de {progress.total}
        </span>
        <b>{percent}%</b>
      </div>
      <div
        className={progress.phase === "preparando" ? "upload-track prep" : "upload-track"}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label="Carregamento das fotos"
      >
        <i style={progress.phase === "enviando" ? { width: `${percent}%` } : undefined} />
      </div>
      <p className="upload-name m">{progress.name}</p>
    </div>
  );
}

function shrink(file: File) {
  if (file.type === "image/jpeg" && file.size > 0 && file.size <= 600_000) return Promise.resolve(file);
  return new Promise<Blob | null>((resolve) => {
    const timer = window.setTimeout(() => finish(null), 8000);
    const finish = (blob: Blob | null) => {
      window.clearTimeout(timer);
      resolve(blob);
    };
    prepare(file).then(finish, () => finish(null));
  });
}

async function prepare(file: File) {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file, { resizeWidth: 1400, resizeQuality: "medium" });
    try {
      return draw(bitmap, bitmap.width, bitmap.height);
    } finally {
      bitmap.close();
    }
  }
  const image = await loadImage(file);
  const scale = Math.min(1, 1400 / Math.max(image.width, image.height));
  return draw(image, Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)));
}

function draw(source: CanvasImageSource, width: number, height: number) {
  const canvas = document.createElement("canvas");
  const longest = Math.max(width, height);
  const scale = longest > 1400 ? 1400 / longest : 1;
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext("2d")?.drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob | null>((resolve) => canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.72));
}

function loadImage(file: File) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("formato"));
    };
    image.src = url;
  });
}
