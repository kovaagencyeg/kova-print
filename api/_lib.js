// Shared helpers for KOVA Print Studio cloud features.
// Needs two things in Vercel: a Blob store connected to this project (adds BLOB_READ_WRITE_TOKEN)
// and an environment variable STUDIO_KEY (your own password for the studio).
import { put, get, list, del } from '@vercel/blob';

export const ACCESS = process.env.BLOB_ACCESS || 'private';

export const keyOk = (req) =>
  !!process.env.STUDIO_KEY && req.headers['x-studio-key'] === process.env.STUDIO_KEY;

export const bodyText = (req) =>
  typeof req.body === 'string' ? req.body : req.body ? JSON.stringify(req.body) : '';

export async function write(path, data, contentType = 'application/json') {
  return put(path, data, { access: ACCESS, allowOverwrite: true, addRandomSuffix: false, contentType });
}

export async function read(path) {
  try {
    const r = await get(path, { access: ACCESS, useCache: false });
    if (!r || r.statusCode !== 200) return null;
    return await new Response(r.stream).text();
  } catch (e) {
    return null;
  }
}

export async function removePrefix(prefix) {
  try {
    const { blobs } = await list({ prefix });
    if (blobs.length) await del(blobs.map((b) => b.url));
  } catch (e) {
    /* old copies are only clutter, never fail a save for them */
  }
}

// Lets the offline copy of the studio (opened from a file on the laptop) reach the cloud when online.
export function cors(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'content-type, x-studio-key');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') { res.status(204).end(); return true; }
  return false;
}
