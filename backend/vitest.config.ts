import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    fileParallelism: false, // Run DB test files sequentially to avoid seed collision
    testTimeout: 30000,
  },
});
