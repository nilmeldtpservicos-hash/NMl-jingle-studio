import { NextResponse, NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { sunoApi } from '@/lib/SunoApi';
import { corsHeaders } from '@/lib/utils';
import { checkStudioToken } from '@/lib/auth';
import { buildJinglePayload, validateJingleInput } from '@/lib/jingle';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

/**
 * POST /api/jingle_generate
 * Gera jingle/vinheta/spot de rádio COM VOZ (make_instrumental=false por padrão).
 * Corpo: { type, brand, slogan, text, callToAction, contact, style, voice,
 *          durationSec, bpm, energy, instrumental, model }
 * Retorna { audios: AudioInfo[2], payload } — acompanhe com GET /api/get?ids=...
 */
export async function POST(req: NextRequest) {
  const denied = checkStudioToken(req);
  if (denied) return denied;
  try {
    const body = await req.json().catch(() => null);
    const validated = validateJingleInput(body);
    if (!validated.ok) {
      return new NextResponse(JSON.stringify({ error: validated.error }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }
    const payload = buildJinglePayload(validated.input);
    const audios = await (await sunoApi((await cookies()).toString())).custom_generate(
      payload.prompt,
      payload.tags,
      payload.title,
      payload.make_instrumental,
      payload.model,
      payload.wait_audio,
      payload.negative_tags,
    );
    return new NextResponse(JSON.stringify({ audios, payload }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  } catch (error: any) {
    console.error('Error generating jingle:', error);
    return new NextResponse(
      JSON.stringify({ error: error.response?.data?.detail || error.toString() }),
      {
        status: error.response?.status || 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      },
    );
  }
}

export async function OPTIONS() {
  return new Response(null, { status: 200, headers: corsHeaders });
}
