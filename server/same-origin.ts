import type { Request } from 'express';

export function hasSameOrigin(request: Request) {
  const origin = request.get('origin');
  if (origin === undefined) return true;
  try {
    const parsed = new URL(origin);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:')
      && parsed.host === request.get('host');
  } catch {
    return false;
  }
}
