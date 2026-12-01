import express from 'express';
import { environmentsRouter } from './modules/environments/router.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok', service: 'oshub' });
  });

  app.use('/api/environments', environmentsRouter);

  return app;
}
