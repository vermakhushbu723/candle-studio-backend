import { Schema, model } from 'mongoose';

/** Product photo stored in MongoDB and served at /uploads/<path>. */
const uploadSchema = new Schema(
  {
    path: { type: String, required: true, unique: true }, // e.g. products/2026-12/abc.jpg
    contentType: { type: String, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true },
);

export const Upload = model('Upload', uploadSchema);
