import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'scripts',
    environment: 'node',
    include: ['**/*.test.ts'],
    // run-all.test.ts spawns `bun` several times; process start-up on Windows is slow (1-4 s each).
    testTimeout: 30_000,
  },
});
