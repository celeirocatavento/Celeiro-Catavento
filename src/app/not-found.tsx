import Link from "next/link";

export default function NotFound() {
  return (
    <main className="wrap" style={{ padding: "4rem 1.25rem" }}>
      <h1>Página não encontrada</h1>
      <p className="m">Esse endereço não existe no Celeiro Catavento.</p>
      <Link href="/" className="lk">
        Voltar ao site
      </Link>
    </main>
  );
}
