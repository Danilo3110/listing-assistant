import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolves the @/ imports from tsconfig.json.
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
