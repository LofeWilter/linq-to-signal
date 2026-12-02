import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // The docs app imports the library by name; tests use its source (a root-relative path).
    alias: { 'linq-to-signal': '/projects/linq-to-signal/src/public-api.ts' },
  },
  test: {
    include: ['projects/**/*.spec.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['projects/linq-to-signal/src/lib/**/*.ts'],
      exclude: ['**/*.spec.ts', '**/index.ts'],
    },
  },
});
