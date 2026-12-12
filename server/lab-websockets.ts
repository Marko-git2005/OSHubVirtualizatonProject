import type { Server } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { consumeWebSocketTicket } from './modules/auth/websocket-tickets.js';

type SessionHandler = (client: WebSocket, id: string) => void;

function isAllowedOrigin(origin: string, host: string) {
  try {
    const value = new URL(origin);
    return ['http:', 'https:'].includes(value.protocol) && value.host === host;
  } catch {
    return false;
  }
}

export function attachLabWebSockets(server: Server, routes: Record<'terminal' | 'monitoring', SessionHandler>) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
  const labPath = /^\/api\/(terminal|monitoring)\/([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i;

  server.on('upgrade', (request, socket, head) => {
    const requestUrl = new URL(request.url ?? '/', 'http://oshub.invalid');
    const match = labPath.exec(requestUrl.pathname);
    const host = request.headers.host ?? '';
    if (!match || !isAllowedOrigin(request.headers.origin ?? '', host)) {
      socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
      return;
    }

    const route = match[1].toLowerCase() as keyof typeof routes;
    const ticket = consumeWebSocketTicket(requestUrl.searchParams.get('ticket') ?? '', match[2], route);
    if (!ticket) {
      socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
      return;
    }
    sockets.handleUpgrade(request, socket, head, (client) => {
      routes[route](client, match[2]);
    });
  });
}
