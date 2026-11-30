import { celeiroMapEmbed, mapLink } from "@/lib/model";

export function PlaceMap() {
  const directions = mapLink("", "");
  return (
    <>
      <iframe
        className="mapframe live"
        title="Mapa do Celeiro Catavento"
        src={celeiroMapEmbed}
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
      <p>
        <a className="lk" href={directions} target="_blank" rel="noopener">
          Abrir no Google Maps
        </a>
      </p>
    </>
  );
}
