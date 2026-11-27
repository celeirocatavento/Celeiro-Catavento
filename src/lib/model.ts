export type QuoteStatus = "novo" | "respondido" | "fechado";

export type Profile = {
  name: string;
  slogan: string;
  about: string;
  city: string;
  hours: string;
  whatsapp: string;
  example: boolean;
};

export type Service = {
  id: string;
  name: string;
  description: string;
  priceLabel: string;
  active: boolean;
};

export type Promotion = {
  id: string;
  title: string;
  summary: string;
  priceLabel: string;
  published: boolean;
};

export type Quote = {
  id: string;
  name: string;
  phone: string;
  serviceId: string;
  serviceName: string;
  date: string;
  message: string;
  status: QuoteStatus;
  createdAt: string;
};

export type PublicData = {
  profile: Profile;
  services: Service[];
  promotions: Promotion[];
};

export type AdminData = {
  authenticated: true;
  needsPin: false;
  profile: Profile;
  services: Service[];
  promotions: Promotion[];
  quotes: Quote[];
};

export type GateData =
  | { authenticated: false; needsPin: boolean }
  | AdminData;

export type Store = {
  profile: Profile;
  pinHash: string | null;
  sessions: { hash: string; expiresAt: string }[];
  services: Service[];
  promotions: Promotion[];
  quotes: Quote[];
};

export const statusLabels: Record<QuoteStatus, string> = {
  novo: "Novo",
  respondido: "Respondido",
  fechado: "Fechado",
};

export function seedStore(): Store {
  return {
    profile: {
      name: "Oficina Clara",
      slogan: "Encomenda, visita e evento pequeno. O combinado fecha no WhatsApp.",
      about:
        "A Oficina Clara atende sob medida: a gente entende o pedido, passa o orçamento e só começa quando a data e o valor estão claros. Troque este texto pelo da sua casa.",
      city: "São Paulo",
      hours: "Segunda a sexta, 9h às 18h. Sábado com hora marcada.",
      whatsapp: "",
      example: true,
    },
    pinHash: null,
    sessions: [],
    services: [
      {
        id: "visita",
        name: "Visita para orçamento",
        description:
          "Vamos até o local, medimos o que precisa e devolvemos o valor no mesmo dia útil.",
        priceLabel: "a partir de R$ 150",
        active: true,
      },
      {
        id: "encomenda",
        name: "Encomenda",
        description:
          "Produção sob medida. O prazo entra no orçamento, depois da conversa.",
        priceLabel: "sob consulta",
        active: true,
      },
      {
        id: "evento",
        name: "Evento fechado",
        description:
          "Um encontro de até um dia, com equipe e o espaço combinados antes.",
        priceLabel: "a partir de R$ 2.400",
        active: true,
      },
    ],
    promotions: [
      {
        id: "visita-mes",
        title: "Visita sem taxa neste mês",
        summary:
          "A visita para orçamento sai sem cobrança até o fim do mês. O serviço em si segue com o valor combinado no WhatsApp.",
        priceLabel: "sem taxa",
        published: true,
      },
      {
        id: "fim-de-ano",
        title: "Encomenda de fim de ano",
        summary:
          "Pedidos feitos até o dia 15 entram na fila de dezembro. Depois dessa data, o prazo vai para janeiro.",
        priceLabel: "sob consulta",
        published: true,
      },
      {
        id: "sabado",
        title: "Pacote de sábado",
        summary:
          "Rascunho ainda fora do ar. Publique quando o horário de sábado estiver fechado.",
        priceLabel: "",
        published: false,
      },
    ],
    quotes: [],
  };
}

export function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

export function normalizeWhatsapp(value: string) {
  let digits = digitsOnly(value);
  if (digits.length === 10 || digits.length === 11) digits = `55${digits}`;
  return digits;
}

export function isWhatsappNumber(digits: string) {
  return digits.length >= 12 && digits.length <= 13;
}

export function formatPhone(digits: string) {
  const local = digits.startsWith("55") ? digits.slice(2) : digits;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return digits;
}

export function formatDay(iso: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  return `${Number(match[3])}/${match[2]}/${match[1]}`;
}

export function formatStamp(iso: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso);
  if (!match) return iso;
  return `${Number(match[3])}/${match[2]} às ${match[4]}:${match[5]}`;
}

export function quoteText(input: {
  businessName: string;
  name: string;
  phone: string;
  serviceName: string;
  date: string;
  message: string;
}) {
  return [
    `Olá, ${input.businessName}. Quero um orçamento.`,
    `Nome: ${input.name}`,
    input.phone ? `Telefone: ${formatPhone(normalizeWhatsapp(input.phone))}` : "",
    input.serviceName ? `Serviço: ${input.serviceName}` : "",
    input.date ? `Data: ${formatDay(input.date)}` : "",
    input.message ? `Detalhe: ${input.message}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function whatsappUrl(phone: string, text: string) {
  const digits = normalizeWhatsapp(phone);
  if (!isWhatsappNumber(digits)) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function clip(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}
