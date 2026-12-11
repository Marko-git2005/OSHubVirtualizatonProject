import { createServer } from 'node:http';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { attachLabWebSockets } from './lab-websockets.js';
import { streamMetrics } from './modules/monitoring/websocket.js';
import { createTerminalSessionHandler } from './modules/terminal/websocket.js';

try {
  const { host, port } = loadConfig();

  const server = createServer(createApp());
  attachLabWebSockets(server, { terminal: createTerminalSessionHandler(), monitoring: streamMetrics });

  server.on('error', (error) => {
    console.error(`Could not listen on ${host}:${port}: ${error.message}`);
    process.exitCode = 1;
  });
  server.listen(port, host, () => {
    console.log(`OSHub API listening at http://${host}:${port}`);
  });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
