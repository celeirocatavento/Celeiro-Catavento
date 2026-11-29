import { PublicSite } from "@/components/public-site";
import { loadPublic } from "@/lib/public-data";

export const instant = false;

export default async function HomePage() {
  const data = await loadPublic();
  return (
    <div className="wrap" id="app">
      <PublicSite
        fotos={data.fotos}
        whatsapp={data.whatsapp}
        mensagem={data.mensagem}
      />
    </div>
  );
}
