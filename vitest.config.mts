import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts"],
    // Tarih testleri makinenin saat diliminden bağımsız olmalı: kasıtlı olarak farklı bir dilim.
    env: { TZ: "America/Los_Angeles" },
  },
});
