import { randomBytes } from 'node:crypto';
import { Router, json } from 'express';
import { canAccessLab } from '../environments/ownership.js';

export type WebSocketScope = 'terminal' | 'monitoring';
type Ticket = { userId: string; labId: string; scope: WebSocketScope; expiresAt: number };
const tickets = new Map<string, Ticket>();
const ticketLifetimeMs = 30_000;
const idPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export const websocketTicketRouter = Router();
websocketTicketRouter.post('/', json({ limit: '1kb' }), async (request, response) => {
  const { labId, scope } = request.body ?? {};
  if (typeof labId !== 'string' || !idPattern.test(labId)
    || (scope !== 'terminal' && scope !== 'monitoring')) {
    response.status(400).json({ error: 'Choose a valid lab and WebSocket scope.' });
    return;
  }
  if (!(await canAccessLab(request.authUser!.id, labId))) {
    response.status(404).json({ error: 'Environment not found.' });
    return;
  }

  const now = Date.now();
  for (const [key, ticket] of tickets) {
    if (ticket.expiresAt <= now) tickets.delete(key);
  }
  const token = randomBytes(32).toString('base64url');
  tickets.set(token, { userId: request.authUser!.id, labId, scope, expiresAt: now + ticketLifetimeMs });
  response.set('Cache-Control', 'no-store').json({ ticket: token, expiresInSeconds: ticketLifetimeMs / 1000 });
});

export function consumeWebSocketTicket(token: string, labId: string, scope: WebSocketScope) {
  const ticket = tickets.get(token);
  tickets.delete(token);
  if (!ticket || ticket.expiresAt <= Date.now() || ticket.labId !== labId || ticket.scope !== scope) return undefined;
  return ticket;
}
