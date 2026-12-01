import { Router, json, type ErrorRequestHandler } from 'express';
import { createEnvironment, findEnvironmentContainer, listEnvironments } from './docker.js';
import { ubuntuTemplate } from '../../templates/ubuntu.js';

export const environmentsRouter = Router();

environmentsRouter.use((request, response, next) => {
  if (request.hostname !== '127.0.0.1' && request.hostname !== 'localhost') {
    response.status(403).json({ error: 'Use the local OSHub address.' });
    return;
  }

  next();
});

environmentsRouter.get('/', async (_request, response) => {
  response.json(await listEnvironments());
});

environmentsRouter.post('/', json({ limit: '1kb' }), async (request, response) => {
  if (request.body?.template !== ubuntuTemplate.id) {
    response.status(400).json({ error: 'Use the ubuntu template.' });
    return;
  }

  const environment = await createEnvironment();
  response.status(201).json(environment);
});

for (const action of ['start', 'stop', 'restart'] as const) {
  environmentsRouter.post(`/:id/${action}`, async (request, response) => {
    const origin = request.get('origin');
    if (origin !== undefined && origin !== `http://${request.get('host')}`) {
      response.status(403).json({ error: 'Use the local OSHub address.' });
      return;
    }

    const container = await findEnvironmentContainer(request.params.id);
    if (!container) {
      response.status(404).json({ error: 'Environment not found.' });
      return;
    }

    try {
      if (action === 'start') {
        await container.start();
      } else if (action === 'stop') {
        await container.stop();
      } else {
        await container.restart();
      }
    } catch (error) {
      // Docker returns 304 if the lab is already in the requested state.
      if (!(error instanceof Error && 'statusCode' in error && error.statusCode === 304)) {
        throw error;
      }
    }

    response.status(204).end();
  });
}

environmentsRouter.delete('/:id', async (request, response) => {
  const container = await findEnvironmentContainer(request.params.id);
  if (!container) {
    response.status(404).json({ error: 'Environment not found.' });
    return;
  }

  await container.remove();
  response.status(204).end();
});

const sendError: ErrorRequestHandler = (error, request, response, _next) => {
  const status = error.statusCode ?? error.status;

  if (status === 400 || status === 413) {
    response.status(status).json({ error: 'Invalid or oversized JSON request.' });
  } else if (status === 404 && request.method === 'POST' && request.path === '/') {
    response.status(503).json({ error: `Ubuntu image missing. Run docker pull ${ubuntuTemplate.image}.` });
  } else if (status === 404) {
    response.status(404).json({ error: 'Environment not found.' });
  } else if (status === 409) {
    const message = request.method === 'DELETE'
      ? 'The environment is in use. Stop it before deleting.'
      : 'The environment cannot complete this action in its current state.';
    response.status(409).json({ error: message });
  } else {
    console.error('Environment operation failed:', error.message);
    response.status(503).json({ error: 'Docker operation failed. Check the Docker daemon and socket permissions.' });
  }
};

environmentsRouter.use(sendError);
