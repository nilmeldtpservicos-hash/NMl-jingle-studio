import { NextRequest, NextResponse } from 'next/server';
import { corsHeaders } from './utils';

/**
 * Proteção opcional do servidor.
 * Se STUDIO_ACCESS_TOKEN estiver definido nas variáveis de ambiente,
 * as rotas que gastam créditos da conta Suno exigem esse token
 * (Authorization: Bearer <token> ou header x-studio-token).
 * Sem a variável, o comportamento original é mantido.
 * IMPORTANTE: sem token, qualquer pessoa que descobrir a URL do seu
 * servidor pode gerar músicas gastando os SEUS créditos.
 */
export function studioTokenRequired(): boolean {
  return Boolean(process.env.STUDIO_ACCESS_TOKEN);
}

export function checkStudioToken(req: NextRequest): NextResponse | null {
  const expected = process.env.STUDIO_ACCESS_TOKEN;
  if (!expected) return null;
  const auth = req.headers.get('authorization') || '';
  const bearer = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
  const provided = bearer || req.headers.get('x-studio-token') || '';
  if (provided && provided === expected) return null;
  return new NextResponse(
    JSON.stringify({ error: 'Token de acesso inválido ou ausente. Configure o token do estúdio.' }),
    { status: 401, headers: { 'Content-Type': 'application/json', ...corsHeaders } },
  );
}
