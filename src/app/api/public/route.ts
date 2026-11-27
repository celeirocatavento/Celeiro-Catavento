import { openRequest, json } from "@/lib/api-guard";
import { publicView, readStore } from "@/lib/store";

export async function GET() {
  await openRequest();
  return json(publicView(readStore()));
}
