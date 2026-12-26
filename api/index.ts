import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../src/app.js';
import { connectDB } from '../src/config/db.js';

// Vercel entry point (src/server.ts is used everywhere else). The connection is reused while the instance is warm.
const app = createApp();
let ready: Promise<void> | undefined;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    await (ready ??= connectDB());
  } catch (e) {
    ready = undefined; // try again on the next request
    console.error('MongoDB connection failed:', (e as Error).message);
    res.writeHead(503, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, message: 'Service temporarily unavailable. Please try again.' }));
    return;
  }
  app(req as never, res as never);
}
