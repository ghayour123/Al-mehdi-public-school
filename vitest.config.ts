import path from "node:path";
import { defineConfig } from "vitest/config";
export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src"), "server-only": path.resolve(__dirname, "tests/unit/empty.ts") } },
  test: { include: ["tests/unit/**/*.test.ts"], env: { DATABASE_URL: "postgresql://almehdi@127.0.0.1:5439/almehdi_test" }, fileParallelism: false },
});
