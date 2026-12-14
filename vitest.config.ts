import path from "path";
import { configDefaults, defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    exclude: [...configDefaults.exclude, "e2e/**", "e2e-integration/**"],
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    // De user-event-drivna formulärtesterna ligger runt 4,5 s när sviten körs
    // parallellt och slår i standardgränsen på 5 s trots att de är gröna
    // enskilt. Gränsen höjs så att resultatet speglar koden, inte maskinlasten.
    testTimeout: 20000,
    restoreMocks: true,
    clearMocks: true,
  },
});
