import { describe, expect, it } from "vitest";

import { addDays, endOfMonth, overlaps, reservationError, statusBlocks, weekday } from "@/lib/agenda";
import { amount, isoInTimeZone } from "@/lib/model";

describe("agenda", () => {
  it("atravessa o ano sem mudar o dia civil", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(endOfMonth("2026-12-10")).toBe("2026-12-31");
    expect(weekday("2026-12-31")).toBe(4);
  });

  it("calcula hoje no fuso de São Paulo", () => {
    expect(isoInTimeZone(new Date("2026-01-01T02:30:00Z"))).toBe("2025-12-31");
    expect(isoInTimeZone(new Date("2026-12-31T15:00:00Z"))).toBe("2026-12-31");
  });

  it("deixa a data livre quando a reserva foi cancelada", () => {
    expect(statusBlocks("pre")).toBe(true);
    expect(statusBlocks("conf")).toBe(true);
    expect(statusBlocks("real")).toBe(true);
    expect(statusBlocks("canc")).toBe(false);
    expect(overlaps("2026-12-30", "2027-01-02", "2027-01-01", "2027-01-01")).toBe(true);
    expect(overlaps("2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04")).toBe(false);
  });

  it("traduz a constraint de sobreposição", () => {
    expect(reservationError("23P01", "falhou")).toBe("Data já reservada");
    expect(reservationError("23505", "falhou")).toBe("falhou");
  });

  it("guarda dinheiro em centavos", () => {
    expect(amount("10,2")).toBe(10.2);
    expect(amount(0.1 + 0.2)).toBe(0.3);
    expect(amount("-4")).toBe(0);
  });
});