import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Celeiro Catavento",
    short_name: "Celeiro",
    description:
      "Casamentos, aniversários e encontros de família em um celeiro de madeira cercado de pasto.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#82552B",
    theme_color: "#82552B",
    lang: "pt-BR",
    prefer_related_applications: false,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
