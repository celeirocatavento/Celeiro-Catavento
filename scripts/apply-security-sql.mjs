import { readFileSync } from "node:fs";

import { Client } from "pg";

const files = [
  "supabase/migrations/20261130010000_rls_storage.sql",
  "supabase/migrations/20261130020000_agenda_token.sql",
];

const raw = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL || "";
if (!raw) {
  console.error("A conexão do banco não está disponível neste build.");
  process.exit(1);
}

const client = new Client({ connectionString: relaxed(raw), ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  for (const file of files) {
    const sql = readFileSync(file, "utf8");
    await client.query("begin");
    try {
      await client.query(sql);
      await client.query("commit");
      console.log(`aplicado: ${file}`);
    } catch (error) {
      await client.query("rollback").catch(() => undefined);
      const message = error instanceof Error ? error.message : "falha ao aplicar o SQL";
      console.error(`falhou: ${file}`);
      console.error(message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[conexão]"));
      process.exit(1);
    }
  }
} finally {
  await client.end();
}

function relaxed(value) {
  try {
    const url = new URL(value);
    url.searchParams.delete("uselibpqcompat");
    url.searchParams.set("sslmode", "no-verify");
    return url.toString();
  } catch {
    return value.replace(/sslmode=[^&]*/g, "sslmode=no-verify");
  }
}
