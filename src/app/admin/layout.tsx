import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Gestão · Celeiro Catavento",
};

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return children;
}
