"use client";

const WEEK = ["D", "S", "T", "Q", "Q", "S", "S"];

function iso(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function Calendar({
  month,
  onMonth,
  selected,
  today,
  mark,
  allowPast,
  onPick,
}: {
  month: Date;
  onMonth: (next: Date) => void;
  selected: string;
  today: string;
  mark: (day: string) => { busy: boolean; label: string };
  allowPast?: boolean;
  onPick: (day: string, busy: boolean) => void;
}) {
  const year = month.getFullYear();
  const mo = month.getMonth();
  const first = new Date(year, mo, 1).getDay();
  const count = new Date(year, mo + 1, 0).getDate();
  const raw = month.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const title = raw.charAt(0).toUpperCase() + raw.slice(1);
  const cells = [];
  for (let index = 0; index < first; index += 1) cells.push(<div key={`e${index}`} />);
  for (let day = 1; day <= count; day += 1) {
    const key = iso(new Date(year, mo, day));
    const info = mark(key);
    const past = key < today;
    cells.push(
      <button
        key={key}
        type="button"
        className={`d${info.busy ? " busy" : ""}${past && !allowPast ? " past" : ""}${selected === key ? " sel" : ""}`}
        aria-label={`${day} de ${month.toLocaleDateString("pt-BR", { month: "long" })}${info.busy ? ", ocupado" : ", livre"}`}
        onClick={() => {
          if (past && !allowPast) return;
          onPick(key, info.busy);
        }}
      >
        {day}
        <small>{info.busy ? info.label : ""}</small>
      </button>,
    );
  }

  return (
    <div className="cal">
      <div className="ch">
        <button type="button" className="btn s" onClick={() => onMonth(new Date(year, mo - 1, 1))}>
          ‹ Anterior
        </button>
        <b>{title}</b>
        <button type="button" className="btn s" onClick={() => onMonth(new Date(year, mo + 1, 1))}>
          Próximo ›
        </button>
      </div>
      <div className="g">
        {WEEK.map((label, index) => (
          <span key={`${label}${index}`}>{label}</span>
        ))}
        {cells}
      </div>
      <p className="leg">Vermelho: ocupado. Sem cor: livre.</p>
    </div>
  );
}
