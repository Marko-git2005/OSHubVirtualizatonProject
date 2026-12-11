import type { Server } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';

type SessionHandler = (client: WebSocket, id: string) => void;

function isLocalUrl(value: string) {
  try {
    const { protocol, hostname } = new URL(value);
    return ['http:', 'https:'].includes(protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(hostname);
  } catch {
    return false;
  }
}

export function attachLabWebSockets(server: Server, routes: Record<'terminal' | 'monitoring', SessionHandler>) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
  const labPath = /^\/api\/(terminal|monitoring)\/([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i;

  server.on('upgrade', (request, socket, head) => {
    const match = labPath.exec(request.url?.split('?')[0] ?? '');
    if (!match || !isLocalUrl(request.headers.origin ?? '') || !isLocalUrl(`http://${request.headers.host ?? ''}`)) {
      socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
      return;
    }

    const route = match[1].toLowerCase() as keyof typeof routes;
    sockets.handleUpgrade(request, socket, head, (client) => {
      routes[route](client, match[2]);
    });
  });
}
