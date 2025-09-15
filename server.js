const WebSocket = require('ws');
const express = require('express');
const bodyParser = require('body-parser');

const app = express();
app.use(bodyParser.json());

const TV_IP = '192.168.1.3';       // Change if needed
const TV_PORT = 8002;              // wss:// port
let tvSocket;
let token = null;

// Function to connect to Samsung TV via secure WebSocket
function connectToTV() {
  const wsUrl = `wss://${TV_IP}:${TV_PORT}/api/v2/channels/samsung.remote.control?name=RenderRemote${token ? '&token=' + token : ''}`;
  tvSocket = new WebSocket(wsUrl, { rejectUnauthorized: false }); // ignore self-signed certs

  tvSocket.on('open', () => {
    console.log('Connected to TV!');
  });

  tvSocket.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString());
      if (msg.event === 'ms.channel.token') {
        token = msg.token;
        console.log('Token received:', token);
      } else if (msg.event === 'ms.channel.unauthorized') {
        console.log('Unauthorized, TV rejected connection');
      } else {
        console.log('TV message:', msg);
      }
    } catch (err) {
      console.error('Non-JSON message:', data.toString());
    }
  });

  tvSocket.on('close', () => {
    console.log('TV WebSocket closed. Reconnecting in 5s...');
    setTimeout(connectToTV, 5000);
  });

  tvSocket.on('error', (err) => {
    console.error('TV WebSocket error:', err.message);
  });
}

// Start connection
connectToTV();

// HTTP endpoint for web app to send key commands
app.post('/send', (req, res) => {
  const { key } = req.body;
  if (!tvSocket || tvSocket.readyState !== WebSocket.OPEN) {
    return res.status(500).json({ error: 'TV not connected' });
  }

  const message = {
    method: "ms.remote.control",
    params: {
      Cmd: "Click",
      DataOfCmd: key,
      Option: "false",
      TypeOfRemote: "SendRemoteKey"
    }
  };

  tvSocket.send(JSON.stringify(message));
  res.json({ status: 'sent', key });
});

// Start Express server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Backend listening on port ${PORT}`));
