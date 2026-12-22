/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // The project's single .env lives at the repo root, one level up, so read
  // VITE_* vars (e.g. VITE_SUPABASE_URL) from there rather than from frontend/.
  envDir: "..",
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:8000",
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    coverage: {
      provider: "v8",
      reporter: ["text", "text-summary"],
      // Unit tests target the pure logic in src/lib and the reusable,
      // logic-bearing components (DataTable, DeleteDialog, DealForm).
      // The pages, charts, board and remaining forms are presentation
      // wired together and are covered by the Playwright e2e suite, so
      // they are not in the unit-coverage denominator.
      include: [
        "src/lib/**/*.{ts,tsx}",
        "src/components/DataTable.tsx",
        "src/components/DeleteDialog.tsx",
        "src/components/forms/DealForm.tsx",
      ],
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/test/**",
        "src/lib/types.ts",
        "src/lib/hooks.ts",
        "src/lib/api.ts",
      ],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
    },
  },
});
