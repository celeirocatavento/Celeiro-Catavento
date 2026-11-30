import type { Metadata, Viewport } from "next";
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

export const viewport: Viewport = {
  themeColor: "#82552B",
};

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
        url: "https://celeirocatavento.vercel.app/share.jpg",
        secureUrl: "https://celeirocatavento.vercel.app/share.jpg",
        width: 1200,
        height: 630,
        alt: "Logo do Celeiro Catavento",
        type: "image/jpeg",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Celeiro Catavento",
    description,
    images: [
      {
        url: "/share.jpg",
        width: 1200,
        height: 630,
        alt: "Logo do Celeiro Catavento",
      },
    ],
  },
  applicationName: "Celeiro Catavento",
  appleWebApp: {
    capable: true,
    title: "Celeiro",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${alfa.variable} ${karla.variable}`}>
      <head>
        <link rel="image_src" href="https://celeirocatavento.vercel.app/share.jpg" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
      </head>
      <body>{children}</body>
    </html>
  );
}
