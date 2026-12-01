import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['lib/**/*.test.ts'],
    environment: 'node',
    // Globals instead of importing 'vitest': on Windows a lowercase drive letter
    // (c:\) would otherwise load vitest twice and break every test.
    globals: true,
  },
});
