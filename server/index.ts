import { createServer } from 'node:http';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { attachLabWebSockets } from './lab-websockets.js';
import { startIdleShutdown } from './modules/automation/idle-shutdown.js';
import { streamMetrics } from './modules/monitoring/websocket.js';
import { createTerminalSessionHandler } from './modules/terminal/websocket.js';

try {
  const { host, port, idleTimeoutMs } = loadConfig();

  const server = createServer(createApp());
  const idleShutdown = startIdleShutdown(idleTimeoutMs);
  const terminal = createTerminalSessionHandler({
    onTerminalActivity: (event) => idleShutdown.recordActivity(event.labId, event.timestamp),
  });
  attachLabWebSockets(server, { terminal, monitoring: streamMetrics });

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
