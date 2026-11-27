import { Response } from 'express';
import { ActivityEvent } from '../src/types.ts';

const teacherClients = new Set<Response>();

export function registerActivityStreamClient(res: Response) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, time: new Date().toISOString() })}\n\n`);
  teacherClients.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(`: heartbeat ${Date.now()}\n\n`);
    } catch {
      clearInterval(heartbeat);
      teacherClients.delete(res);
    }
  }, 25000);

  res.on('close', () => {
    clearInterval(heartbeat);
    teacherClients.delete(res);
  });
}

export function broadcastActivityEvent(event: ActivityEvent) {
  const payload = `event: activity\ndata: ${JSON.stringify(event)}\n\n`;
  for (const client of teacherClients) {
    try {
      client.write(payload);
    } catch {
      teacherClients.delete(client);
    }
  }
}
