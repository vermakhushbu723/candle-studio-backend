import { randomBytes } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { Upload } from '../models/Upload.js';
import { ApiError } from '../utils/http.js';

const EXTENSIONS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
export const UPLOAD_TYPES = Object.keys(EXTENSIONS);

/** Admin photo upload: the raw image is the request body. Saves it in MongoDB and returns its public URL. */
export async function uploadImage(req: Request, res: Response) {
  const contentType = req.headers['content-type'] ?? '';
  const ext = EXTENSIONS[contentType];
  if (!ext || !Buffer.isBuffer(req.body) || req.body.length === 0) throw new ApiError(400, 'Send a JPG, PNG or WebP image.');

  const month = new Date().toISOString().slice(0, 7);
  const path = `products/${month}/${Date.now().toString(36)}-${randomBytes(4).toString('hex')}.${ext}`;
  await Upload.create({ path, contentType, data: req.body });

  res.status(201).json({ success: true, url: `${req.protocol}://${req.get('host')}/uploads/${path}` });
}

/** GET /uploads/<path> — falls through to the uploads folder for photos that are not in MongoDB. */
export async function serveUpload(req: Request, res: Response, next: NextFunction) {
  const photo = await Upload.findOne({ path: req.path.slice(1) });
  if (!photo) return next();
  res.set({
    'Content-Type': photo.contentType,
    'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable', // file names are never reused
    'X-Content-Type-Options': 'nosniff',
  });
  res.send(photo.data);
}
