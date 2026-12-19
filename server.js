const express = require('express');
const { ExpressPeerServer } = require('peer');
const { WebSocketServer } = require('ws');

const app = express();
const port = process.env.PORT || 9000;

app.get('/turn', async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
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

const httpServer = app.listen(port, () => {
  console.log(`PeerJS + Twilio TURN + Chat WS running on port ${port}`);
});

const chatWss = new WebSocketServer({ noServer: true });
chatWss.on('connection', ws => {
  ws.on('message', raw => {
    const msgStr = raw.toString();
    chatWss.clients.forEach(c => {
      if (c !== ws && c.readyState === 1) c.send(msgStr);
    });
  });
});

httpServer.on('upgrade', (request, socket, head) => {
  if (request.url === '/chat') {
    chatWss.handleUpgrade(request, socket, head, ws => {
      chatWss.emit('connection', ws, request);
    });
  }
});

const peerServer = ExpressPeerServer(httpServer, {
  path: '/',
  allow_discovery: true
});

app.use('/', peerServer);
