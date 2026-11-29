import type { IncomingMessage, ServerResponse } from 'node:http';
import type express from 'express';
import { createApiApp } from '../server/app.ts';
import { normalizeVercelApiUrl } from '../server/vercelHelpers.ts';

let appPromise: Promise<express.Express> | null = null;

function getApp(): Promise<express.Express> {
  if (!appPromise) {
    appPromise = createApiApp().catch((err) => {
      appPromise = null;
      throw err;
    });
  }
  return appPromise;
}

export default async function handler(
  req: IncomingMessage & { url?: string; query?: Record<string, unknown> },
  res: ServerResponse
): Promise<void> {
  try {
    req.url = normalizeVercelApiUrl(req.url, req.query);
    const app = await getApp();
    await new Promise<void>((resolve, reject) => {
      res.once('finish', resolve);
      res.once('close', resolve);
      app(req as never, res as never, (err?: unknown) => {
        if (err) {
          reject(err);
        } else if (!res.writableEnded) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'API endpoint not found' }));
          resolve();
        } else {
          resolve();
        }
      });
    });
  } catch (err) {
    console.error('Vercel API handler error:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error: err instanceof Error ? err.message : 'Internal server error',
        })
      );
    }
  }
}
