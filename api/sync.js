// Cloud save and load for the whole studio (settings, prices, design, jobs, library, orders).
// The browser sends the backup in parts of about 3 MB because Vercel limits one request to 4.5 MB.
import { write, read, keyOk, bodyText, removePrefix, cors } from './_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (cors(req, res)) return;
  if (!process.env.STUDIO_KEY) return res.status(500).json({ error: 'STUDIO_KEY is not set in Vercel yet.' });
  if (!keyOk(req)) return res.status(401).json({ error: 'Wrong studio key.' });
  try {
    const set = String(req.query.set || '').replace(/[^a-z0-9-]/gi, '').slice(0, 40);
    if (req.method === 'POST') {
      const part = parseInt(req.query.part, 10);
      const total = parseInt(req.query.total, 10);
      if (!set || !(part >= 0 && total > 0 && part < total && total < 400)) return res.status(400).json({ error: 'Bad request.' });
      await write(`sync/${set}/part-${String(part).padStart(3, '0')}.txt`, bodyText(req), 'text/plain');
      if (part === total - 1) {
        const old = JSON.parse((await read('sync/manifest.json')) || 'null');
        await write('sync/manifest.json', JSON.stringify({ set, parts: total, saved: new Date().toISOString(), device: String(req.query.device || '').slice(0, 60) }));
        if (old && old.set && old.set !== set) await removePrefix(`sync/${old.set}/`);
      }
      return res.status(200).json({ ok: true });
    }
    const m = JSON.parse((await read('sync/manifest.json')) || 'null');
    if (!m) return res.status(404).json({ error: 'Nothing is saved in the cloud yet.' });
    if (req.query.part != null) {
      const t = await read(`sync/${m.set}/part-${String(parseInt(req.query.part, 10)).padStart(3, '0')}.txt`);
      if (t == null) return res.status(404).json({ error: 'A part of the cloud save is missing. Save again from the main laptop.' });
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.status(200).send(t);
    }
    return res.status(200).json(m);
  } catch (e) {
    return res.status(500).json({ error: 'Cloud storage error. Check that the Blob store is connected to this project.' });
  }
}
