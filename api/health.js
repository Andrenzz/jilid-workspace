export default function handler(req, res) {
  res.status(200).json({ ok: true, service: 'jilid-vercel', version: '1.3.0' });
}
