import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { localStoreAllowed } from "@/lib/local-store";

describe("armazenamento local", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("fica desligado em produção mesmo com a variável", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_LOCAL_STORE", "1");
    expect(localStoreAllowed()).toBe(false);
  });

  it("só liga fora de produção quando a variável pede", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("ALLOW_LOCAL_STORE", "1");
    expect(localStoreAllowed()).toBe(true);
    vi.stubEnv("ALLOW_LOCAL_STORE", "");
    expect(localStoreAllowed()).toBe(false);
  });

  it("não chama a migração no caminho do pedido", () => {
    const hits = walk("src").filter((file) => !file.endsWith(".test.ts") && readFileSync(file, "utf8").includes("ensureSchema("));
    expect(hits).toEqual([path.join("src", "lib", "supabase", "migrate.ts")]);
  });
});

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) return walk(file);
    return file.endsWith(".ts") || file.endsWith(".tsx") ? [file] : [];
  });
}
