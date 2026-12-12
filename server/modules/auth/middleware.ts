import type { NextFunction, Request, Response } from 'express';
import type { User } from '@supabase/supabase-js';
import { getSupabaseAuthClient } from './supabase.js';

declare global {
  namespace Express {
    interface Request {
      authUser?: User;
      accessToken?: string;
    }
  }
}

export async function requireAuth(request: Request, response: Response, next: NextFunction) {
  const authorization = request.get('authorization');
  if (!authorization?.startsWith('Bearer ')) {
    response.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = authorization.slice('Bearer '.length).trim();
  if (!token) {
    response.status(401).json({ error: 'Authentication required.' });
    return;
  }

  try {
    const { data, error } = await getSupabaseAuthClient().auth.getUser(token);
    if (error || !data.user) {
      response.status(401).json({ error: 'Your session is invalid or expired.' });
      return;
    }
    request.authUser = data.user;
    request.accessToken = token;
    next();
  } catch (error) {
    console.error('Authentication verification failed:', error instanceof Error ? error.message : error);
    response.status(503).json({ error: 'Authentication service unavailable.' });
  }
}
