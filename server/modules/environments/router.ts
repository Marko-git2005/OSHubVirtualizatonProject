import { Router, json, type ErrorRequestHandler } from 'express';
import { createEnvironment, deleteEnvironmentFiles, findEnvironmentContainer, listEnvironments } from './docker.js';
import { findTemplate, labTemplates } from '../../templates/catalog.js';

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

environmentsRouter.get('/templates', (_request, response) => {
  response.json(labTemplates.map(({ id, name }) => ({ id, name })));
});

environmentsRouter.get('/test', (_request, response) => {
  if (process.env.NODE_ENV === 'production') {
    response.sendStatus(404);
    return;
  }
  response.sendFile('server/modules/environments/test-page.html', { root: process.cwd() });
});

environmentsRouter.post('/', json({ limit: '1kb' }), async (request, response) => {
  const template = findTemplate(request.body?.template);
  if (!template) {
    response.status(400).json({ error: `Choose an approved template: ${labTemplates.map(({ id }) => id).join(', ')}.` });
    return;
  }

  response.locals.labImage = template.image;
  const environment = await createEnvironment(template);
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
  await deleteEnvironmentFiles(request.params.id);
  response.status(204).end();
});

const sendError: ErrorRequestHandler = (error, request, response, _next) => {
  const status = error.statusCode ?? error.status;

  if (status === 400 || status === 413) {
    response.status(status).json({ error: 'Invalid or oversized JSON request.' });
  } else if (status === 404 && response.locals.labImage) {
    response.status(503).json({ error: `Lab image missing. Run docker pull ${response.locals.labImage}.` });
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
