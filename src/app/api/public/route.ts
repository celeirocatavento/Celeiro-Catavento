import { openRequest, json } from "@/lib/api-guard";
import { publicView, readStore } from "@/lib/store";

export async function GET() {
  await openRequest();
  try {
    return json(publicView(await readStore()));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não consegui abrir os dados.";
    return json({ error: message }, 503);
  }
}
