import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const clientRoot = fileURLToPath(new URL('.', import.meta.url));
const projectRoot = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, projectRoot, 'OSHUB_');
  const clientPort = Number(env.OSHUB_CLIENT_PORT ?? '5173');
  const serverPort = Number(env.OSHUB_SERVER_PORT ?? '3001');

  return {
    root: clientRoot,
    envDir: projectRoot,
    plugins: [react()],
    server: {
      host: '127.0.0.1',
      port: clientPort,
      strictPort: true,
      proxy: {
        '/api': {
          target: `http://127.0.0.1:${serverPort}`,
          ws: true,
        },
      },
    },
  };
});