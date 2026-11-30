import "server-only";

// Não chame isto no pedido da página. O esquema entra pela CLI do Supabase,
// com os arquivos de supabase/migrations, e não com a conexão de produção do app.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { Client } from "pg";

let pending: Promise<void> | null = null;

export function ensureSchema() {
  pending ??= run().catch(() => undefined);
  return pending;
}

async function run() {
  const raw = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL || "";
  if (!raw) return;
  const connectionString = relaxed(raw);
  const dir = join(process.cwd(), "supabase/migrations");
  const files = readdirSync(dir)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });
  await client.connect();
  try {
    for (const file of files) {
      const sql = readFileSync(join(dir, file), "utf8");
      for (const statement of splitSql(sql)) {
        await client.query(statement);
      }
    }
  } finally {
    await client.end();
  }
}

function splitSql(sql: string) {
  const statements: string[] = [];
  let current = "";
  let dollar = false;
  for (const line of sql.split("\n")) {
    const marks = line.split("$$").length - 1;
    if (marks % 2 === 1) dollar = !dollar;
    current += `${line}\n`;
    if (!dollar && line.trim().endsWith(";")) {
      const body = current.replace(/--[^\n]*/g, "").trim();
      if (body) statements.push(current);
      current = "";
    }
  }
  return statements;
}

function relaxed(value: string) {
  try {
    const url = new URL(value);
    url.searchParams.delete("uselibpqcompat");
    url.searchParams.set("sslmode", "no-verify");
    return url.toString();
  } catch {
    return value.replace(/sslmode=[^&]*/g, "sslmode=no-verify");
  }
}
