// Netlify Serverless Function for Secure LiveKit Token Generation
// Strictly runs server-side on Netlify. LIVEKIT_API_SECRET is never exposed to frontend code.

import type { Handler, HandlerEvent, HandlerContext } from '@netlify/functions';
import { AccessToken } from 'livekit-server-sdk';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export const handler: Handler = async (event: HandlerEvent, _context: HandlerContext) => {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: corsHeaders,
      body: 'ok',
    };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: corsHeaders,
      body: JSON.stringify({ error: 'Method Not Allowed' }),
    };
  }

  try {
    const body = JSON.parse(event.body || '{}');
    const { roomName, identity, name } = body;

    if (!roomName || !identity) {
      return {
        statusCode: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'roomName and identity are required parameters' }),
      };
    }

    const apiKey = process.env.LIVEKIT_API_KEY || process.env.VITE_LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET || process.env.LIVEKIT_SECRET;

    if (!apiKey || !apiSecret) {
      console.error('LIVEKIT_API_KEY or LIVEKIT_API_SECRET not set in server environment');
      return {
        statusCode: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'LiveKit server credentials missing in environment variables' }),
      };
    }

    const at = new AccessToken(apiKey, apiSecret, {
      identity: identity,
      name: name || identity,
    });

    // CRITICAL: Grant canPublish = true, canPublishData = true, canSubscribe = true for all tokens
    // so speaker promotion and microphone activation never hit WebRTC transport rejection.
    at.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    const token = await at.toJwt();

    return {
      statusCode: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    };
  } catch (error: any) {
    console.error('Netlify LiveKit Token Generation Error:', error);
    return {
      statusCode: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: error.message || 'Server token generation error' }),
    };
  }
};
