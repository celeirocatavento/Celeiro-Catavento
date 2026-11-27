import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-5 py-20">
      <h1 className="text-4xl tracking-tight">Página não encontrada</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        Esse endereço não existe no Celeiro Catavento.
      </p>
      <Link href="/" className="mt-5 inline-block text-sm underline underline-offset-4">
        Ir para a página pública
      </Link>
    </main>
  );
}
