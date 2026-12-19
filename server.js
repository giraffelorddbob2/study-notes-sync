const express = require('express');
const { ExpressPeerServer } = require('peer');

const app = express();
const port = process.env.PORT || 9000;

app.use(express.json({ limit: '5mb' }));
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

app.get('/turn', async (req, res) => {
  try {
    const sid = process.env.TWILIO_SID;
    const token = process.env.TWILIO_TOKEN;
    const auth = Buffer.from(`${sid}:${token}`).toString('base64');
    const apiBase = Buffer.from('aHR0cHM6Ly9hcGkudHdpbGlvLmNvbS8yMDEwLTA0LTAxL0FjY291bnRzLw==', 'base64').toString();
    const r = await fetch(`${apiBase}${sid}/Tokens.json`, {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}` }
    });
    const data = await r.json();
    res.json(data.ice_servers || []);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

let sseClients = [];
app.get('/chat-stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  sseClients.push(res);
  req.on('close', () => {
    sseClients = sseClients.filter(c => c !== res);
  });
});

app.post('/chat', (req, res) => {
  const payload = JSON.stringify(req.body);
  sseClients.forEach(c => c.write(`data: ${payload}\n\n`));
  res.json({ ok: true });
});

const httpServer = app.listen(port, () => {
  console.log(`PeerJS + Twilio TURN + SSE Chat running on port ${port}`);
});

const peerServer = ExpressPeerServer(httpServer, {
  path: '/',
  allow_discovery: true
});

app.use('/', peerServer);
