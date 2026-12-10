import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    // Dates are computed in the app's time zone; pin it so results don't depend on the machine.
    env: { APP_TIMEZONE: "Asia/Dhaka" },
  },
});
