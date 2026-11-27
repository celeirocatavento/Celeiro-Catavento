import { GestaoGate } from "@/components/gestao/gate";

export const instant = false;

export default function GestaoLayout({ children }: LayoutProps<"/gestao">) {
  return <GestaoGate>{children}</GestaoGate>;
}
