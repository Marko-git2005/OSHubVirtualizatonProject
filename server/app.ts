import express from 'express';
import path from 'node:path';
import { environmentsRouter } from './modules/environments/router.js';
import { backupsRouter } from './modules/storage/router.js';
import { authRouter } from './modules/auth/router.js';
import { requireAuth } from './modules/auth/middleware.js';
import { websocketTicketRouter } from './modules/auth/websocket-tickets.js';


export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');
  app.use((_request, response, next) => {
    response.set({
      'Content-Security-Policy': "default-src 'self'; connect-src 'self' https://*.supabase.co wss://*.supabase.co; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
    next();
  });

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok', service: 'oshub' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/websocket-ticket', requireAuth, websocketTicketRouter);
  app.use('/api/environments', requireAuth);
  app.use('/api/environments', environmentsRouter);
  app.use('/api/backups', requireAuth);
  app.use('/api/backups', backupsRouter);

  if (process.env.NODE_ENV === 'production') {
    const clientDirectory = path.resolve('client/dist');
    app.use(express.static(clientDirectory, { index: false, maxAge: '1h' }));
    app.use((request, response, next) => {
      if ((request.method === 'GET' || request.method === 'HEAD') && !request.path.startsWith('/api/')) {
        response.set('Cache-Control', 'no-cache').sendFile('index.html', { root: clientDirectory });
        return;
      }
      next();
    });
  }
  return app;
}
