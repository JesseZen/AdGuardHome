import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        environment: 'jsdom',
        include: ['src/__tests__/**', 'src/helpers/__tests__/**'],
    },
});
