import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@apple-health/shared": path.resolve(__dirname, "packages/shared/src/index.ts"),
      "@apple-health/shared/": `${path.resolve(__dirname, "packages/shared/src")}/`
    }
  },
  test: {
    globals: true,
    environmentMatchGlobs: [
      ["apps/web/**/*.test.tsx", "jsdom"],
      ["packages/report/**/*.test.ts", "node"],
      ["packages/ingest/**/*.test.ts", "node"]
    ],
    setupFiles: ["./apps/web/src/test/setup.ts"]
  }
});

