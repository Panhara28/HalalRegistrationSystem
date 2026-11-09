import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // One throwaway MongoDB for the run (tests/setup/global.ts); files run one
    // at a time because they share it and clear it between tests.
    globalSetup: "tests/setup/global.ts",
    setupFiles: ["tests/setup/env.ts"],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 180_000,
  },
});
