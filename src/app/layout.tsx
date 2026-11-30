import type { Metadata } from "next";
import { Alfa_Slab_One, Karla } from "next/font/google";

import "./globals.css";

const alfa = Alfa_Slab_One({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-alfa",
});

const karla = Karla({
  weight: ["400", "600"],
  subsets: ["latin"],
  variable: "--font-karla",
});

const site = new URL("https://celeirocatavento.vercel.app");
const description =
  "Casamentos, aniversários e encontros de família em um celeiro de madeira cercado de pasto.";

export const metadata: Metadata = {
  metadataBase: site,
  title: "Celeiro Catavento – Eventos no campo",
  description,
  openGraph: {
    title: "Celeiro Catavento",
    description,
    url: site,
    siteName: "Celeiro Catavento",
    locale: "pt_BR",
    type: "website",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "Logo do Celeiro Catavento",
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Celeiro Catavento",
    description,
    images: ["/og.png"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${alfa.variable} ${karla.variable}`}>
      <body>{children}</body>
    </html>
  );
}
