// Standalone Secure LiveKit Token Backend Server for ENKI Platform
// Ensures LIVEKIT_API_SECRET is kept strictly server-side

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { AccessToken } from 'livekit-server-sdk';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.post('/api/livekit/token', async (req, res) => {
  try {
    const { roomName, identity, name } = req.body;

    if (!roomName || !identity) {
      return res.status(400).json({ error: 'roomName and identity are required' });
    }

    const apiKey = process.env.LIVEKIT_API_KEY || process.env.VITE_LIVEKIT_API_KEY || 'devkey';
    const apiSecret = process.env.LIVEKIT_API_SECRET || process.env.LIVEKIT_SECRET || 'secret';

    const at = new AccessToken(apiKey, apiSecret, {
      identity: identity,
      name: name || identity,
    });

    at.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    const token = await at.toJwt();
    res.json({ token });
  } catch (error) {
    console.error('Secure Token Generation Error:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error generating token' });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`🔒 ENKI Secure LiveKit Token Server running on port ${PORT}`);
});
