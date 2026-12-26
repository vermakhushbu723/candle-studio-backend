import { waitUntil } from '@vercel/functions';

/** Fire-and-forget work. On Vercel this keeps the function alive until it finishes; elsewhere it just runs. */
export function background(work: Promise<unknown>) {
  waitUntil(work.catch((e) => console.error('[background]', (e as Error).message)));
}
