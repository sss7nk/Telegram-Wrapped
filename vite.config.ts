import { defineConfig } from 'vitest/config';
export default defineConfig({
  base:'./',worker:{format:'es'},test:{include:['tests/**/*.test.ts']},
  build:{rollupOptions:{onwarn(warning,handler){if(warning.code!=='MODULE_LEVEL_DIRECTIVE'||!warning.message.includes('use client'))handler(warning);}}},
});
