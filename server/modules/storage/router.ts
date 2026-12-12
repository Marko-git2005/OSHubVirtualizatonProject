import { Router, json, type ErrorRequestHandler } from 'express';
import { findEnvironmentContainer } from '../environments/docker.js';
import { backupExists, createBackup, listBackups, restoreBackup } from './backups.js';
import { canAccessLab, recordLabActivity } from '../environments/ownership.js';

export const backupsRouter = Router();

backupsRouter.use((request, response, next) => {
    if (request.hostname !== '127.0.0.1' && request.hostname !== 'localhost') {
        response.status(403).json({ error: 'Use the local OSHub address.' });
        return;
    }
    
    const origin = request.get('origin');
    if (request.method !== 'GET' && origin !== undefined && origin !== `http://${request.get('host')}`) {
        response.status(403).json({ error: 'Use the local OSHub address.' });
        return;
    }
    
    next();
});

backupsRouter.use('/:id', async (request, response, next) => {
    try {
        if (!(await canAccessLab(request.authUser!.id, request.params.id))) {
            response.status(404).json({ error: 'Environment not found.' });
            return;
        }
        next();
    } catch (error) {
        next(error);
    }
});

backupsRouter.get('/:id', async (request, response) => {
    const container = await findEnvironmentContainer(request.params.id);
    if (!container) {
        response.status(404).json({ error: 'Environment not found.' });
        return;
    }
    
    response.json(await listBackups(request.params.id));
});

backupsRouter.post('/:id', async (request, response) => {
    const container = await findEnvironmentContainer(request.params.id);
    if (!container) {
        response.status(404).json({ error: 'Environment not found.' });
        return;
    }
    
    const backup = await createBackup(request.params.id, container);
    await recordLabActivity(request.authUser!.id, request.params.id, 'backup.create');
    response.status(201).json(backup);
});

backupsRouter.post('/:id/restore', json({ limit: '1kb' }), async (request, response) => {
    const container = await findEnvironmentContainer(request.params.id);
    if (!container) {
        response.status(404).json({ error: 'Environment not found.' });
        return;
    }

  const name = request.body?.name;
  if (typeof name !== 'string' || !(await backupExists(request.params.id, name))) {
    response.status(404).json({ error: 'Backup not found.' });
    return;
  }
  
  await restoreBackup(container, name);
  await recordLabActivity(request.authUser!.id, request.params.id, 'backup.restore');
  response.status(204).end();
});

const sendError: ErrorRequestHandler = (error, _request, response, _next) => {
    const status = error.statusCode ?? error.status;
    
    if (status === 400 || status === 413) {
        response.status(400).json({ error: 'Invalid or oversized JSON request.' });
    } else {
        console.error('Backup operation failed:', error.message);
        response.status(503).json({ error: 'Backup operation failed. Check the Docker daemon.' });
    }
};

backupsRouter.use(sendError);
