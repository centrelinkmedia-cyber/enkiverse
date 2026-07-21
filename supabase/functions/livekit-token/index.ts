// Supabase Edge Function: livekit-token
// Deployed via `supabase functions deploy livekit-token`
// Generates secure LiveKit JWT tokens without exposing LIVEKIT_API_SECRET to the client

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { AccessToken } from 'npm:livekit-server-sdk@2.0.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { roomName, identity, name } = await req.json();

    if (!roomName || !identity) {
      return new Response(JSON.stringify({ error: 'roomName and identity required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const apiKey = Deno.env.get('LIVEKIT_API_KEY') || Deno.env.get('VITE_LIVEKIT_API_KEY') || 'devkey';
    const apiSecret = Deno.env.get('LIVEKIT_API_SECRET') || Deno.env.get('LIVEKIT_SECRET') || 'secret';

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

    return new Response(JSON.stringify({ token }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message || 'Token generation failed' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
