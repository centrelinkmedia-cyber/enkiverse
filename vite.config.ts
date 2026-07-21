import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { AccessToken } from 'livekit-server-sdk';
import dotenv from 'dotenv';

dotenv.config();

// Custom Vite server plugin for secure LiveKit token generation
// Ensures LIVEKIT_API_SECRET is NEVER exposed to the frontend bundle
function livekitTokenServerPlugin() {
  return {
    name: 'livekit-token-server',
    configureServer(server: any) {
      server.middlewares.use('/api/livekit/token', async (req: any, res: any) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end('Method Not Allowed');
          return;
        }

        let body = '';
        req.on('data', (chunk: any) => { body += chunk.toString(); });
        req.on('end', async () => {
          try {
            const data = JSON.parse(body || '{}');
            const { roomName, identity, name } = data;

            if (!roomName || !identity) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'roomName and identity are required' }));
              return;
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
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ token }));
          } catch (e: any) {
            console.error('Error generating LiveKit token on server:', e);
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: e.message || 'Server token generation error' }));
          }
        });
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), livekitTokenServerPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
});
