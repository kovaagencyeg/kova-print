// Client approval links.
// POST (with studio key): store a quote package, returns an id for approve.html?id=...
// GET ?id=: read the package and any decisions (public, the id is a long random code).
// POST ?id=&decide=1: the client approves or asks for changes.
import crypto from 'node:crypto';
import { write, read, keyOk, bodyText, cors } from './_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (cors(req, res)) return;
  try {
    const id = String(req.query.id || '').replace(/[^a-f0-9]/gi, '').slice(0, 40);
    if (req.method === 'POST' && !req.query.decide) {
      if (!process.env.STUDIO_KEY) return res.status(500).json({ error: 'STUDIO_KEY is not set in Vercel yet.' });
      if (!keyOk(req)) return res.status(401).json({ error: 'Wrong studio key.' });
      const data = bodyText(req);
      if (!data || data.length > 4_200_000) return res.status(413).json({ error: 'The approval package is too large.' });
      JSON.parse(data);
      const nid = crypto.randomBytes(12).toString('hex');
      await write(`shares/${nid}/data.json`, data);
      return res.status(200).json({ id: nid });
    }
    if (!id) return res.status(400).json({ error: 'Missing link code.' });
    const data = await read(`shares/${id}/data.json`);
    if (!data) return res.status(404).json({ error: 'This approval link does not exist or has been removed.' });
    const decisions = JSON.parse((await read(`shares/${id}/decisions.json`)) || '[]');
    if (req.method === 'POST' && req.query.decide) {
      const d = JSON.parse(bodyText(req) || '{}');
      const entry = {
        decision: d.decision === 'approve' ? 'approve' : 'changes',
        name: String(d.name || '').slice(0, 80),
        comment: String(d.comment || '').slice(0, 1500),
        at: new Date().toISOString(),
      };
      if (!entry.name) return res.status(400).json({ error: 'Please add your name.' });
      decisions.push(entry);
      await write(`shares/${id}/decisions.json`, JSON.stringify(decisions.slice(-30)));
      return res.status(200).json({ ok: true, decisions });
    }
    if (req.query.status) return res.status(200).json({ decisions });
    return res.status(200).json({ data: JSON.parse(data), decisions });
  } catch (e) {
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
}
