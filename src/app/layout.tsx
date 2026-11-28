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

export const metadata: Metadata = {
  title: "Celeiro Catavento – Eventos no campo",
  description:
    "Casamentos, aniversários e encontros de família em um celeiro de madeira cercado de pasto.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${alfa.variable} ${karla.variable}`}>
      <body>{children}</body>
    </html>
  );
}
