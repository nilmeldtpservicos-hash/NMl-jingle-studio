import { NextResponse, NextRequest } from 'next/server';
import { corsHeaders } from '@/lib/utils';
import { checkStudioToken, studioTokenRequired } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * GET /api/jingle_status
 * Diz se o servidor está configurado, SEM revelar nenhum segredo
 * (só sim/não). Use para testar a instalação antes de gerar.
 */
export async function GET(req: NextRequest) {
  const denied = checkStudioToken(req);
  if (denied) return denied;
  return new NextResponse(
    JSON.stringify({
      ok: true,
      app: 'NilMel Jingle Studio (suno-api)',
      suno_cookie_configured: Boolean(process.env.SUNO_COOKIE),
      twocaptcha_configured: Boolean(process.env.TWOCAPTCHA_KEY),
      studio_token_required: studioTokenRequired(),
      hint: process.env.SUNO_COOKIE
        ? 'Servidor pronto. Gere em /studio ou via POST /api/jingle_generate.'
        : 'Falta SUNO_COOKIE nas variáveis de ambiente do servidor. Veja o README_STUDIO.md.',
    }),
    { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } },
  );
}

export async function OPTIONS() {
  return new Response(null, { status: 200, headers: corsHeaders });
}
