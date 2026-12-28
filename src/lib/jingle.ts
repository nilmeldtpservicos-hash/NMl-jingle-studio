// NilMel Jingle Studio — motor de prompts para jingles, vinhetas e spots de rádio.
// Puro (sem dependências): usado pela página /studio e pela rota /api/jingle_generate.

export type JingleType = 'jingle' | 'vinheta' | 'spot' | 'chamada' | 'institucional';
export type VoiceProfile = 'locutor-grave' | 'masculina-jovem' | 'feminina' | 'coro' | 'falado';

export interface JingleInput {
  type: JingleType;
  brand: string;          // nome da rádio / empresa / programa
  slogan?: string;
  text?: string;          // texto principal (letra curta ou roteiro do spot)
  callToAction?: string;  // ex.: "Peça sua música pelo WhatsApp"
  contact?: string;       // ex.: "@wr.auesperanca" (como deve ser falado/cantado)
  style: string;          // chave de STYLES ou texto livre
  voice: VoiceProfile;
  durationSec: number;    // alvo: 5, 10, 15, 30 ou 60
  bpm: number;
  energy: 'suave' | 'media' | 'alta';
  instrumental?: boolean; // padrão false: COM VOZ
  model?: string;
  negativeTags?: string;
}

export const STYLES: Record<string, { label: string; tags: string }> = {
  'gospel-pop': { label: 'Gospel pop animado', tags: 'uplifting brazilian gospel pop, bright piano, claps, choir backing vocals, radio jingle' },
  'gospel-adoracao': { label: 'Gospel adoração suave', tags: 'soft worship ballad, warm piano, strings, gentle drums, emotional' },
  'edm-cristao': { label: 'EDM cristão / eletrônico', tags: 'modern christian EDM pop, energetic beat, risers, bass drop, synth hooks, radio ident' },
  'pop': { label: 'Pop comercial', tags: 'catchy commercial pop, upbeat, memorable hook, radio jingle' },
  'sertanejo': { label: 'Sertanejo universitário', tags: 'brazilian sertanejo universitario, acoustic guitar, accordion, upbeat country pop' },
  'pagode': { label: 'Pagode / samba pop', tags: 'brazilian pagode, samba pop groove, cavaquinho, percussion, joyful' },
  'rock': { label: 'Rock pop', tags: 'pop rock, electric guitars, driving drums, anthemic hook' },
  'acustico': { label: 'Acústico voz e violão', tags: 'acoustic pop, fingerstyle guitar, warm and intimate, radio spot' },
  'orquestral': { label: 'Orquestral / cinematográfico', tags: 'cinematic orchestral, epic strings, brass hits, timpani, institutional radio ident' },
  'forro': { label: 'Forró / piseiro', tags: 'brazilian forro piseiro, accordion, zabumba, triangle, danceable' },
  'infantil': { label: 'Infantil alegre', tags: 'happy kids pop, playful xylophone, ukulele, cheerful group vocals' },
};

export const VOICES: Record<VoiceProfile, { label: string; tags: string }> = {
  'locutor-grave': { label: 'Locutor masculino grave (voz de rádio)', tags: 'deep powerful male radio announcer voice, clear brazilian portuguese diction' },
  'masculina-jovem': { label: 'Cantor masculino jovem', tags: 'young dynamic male singer, clear brazilian portuguese' },
  'feminina': { label: 'Cantora feminina', tags: 'bright female singer, clear brazilian portuguese, warm and friendly' },
  'coro': { label: 'Coro / grupo cantando', tags: 'group choir singing together, harmonies, clear brazilian portuguese' },
  'falado': { label: 'Falado sobre a trilha (spot)', tags: 'spoken word radio announcer over music bed, confident delivery, clear brazilian portuguese' },
};

export const TYPE_LABELS: Record<JingleType, string> = {
  jingle: 'Jingle cantado',
  vinheta: 'Vinheta de programa',
  spot: 'Spot comercial falado',
  chamada: 'Chamada / anúncio curto',
  institucional: 'Institucional da rádio',
};

const clean = (s?: string) => (s || '').trim().replace(/\s+/g, ' ');

/** Monta a letra/roteiro estruturado que a Suno canta/fala (campo prompt do custom mode). */
export function buildLyrics(input: JingleInput): string {
  const brand = clean(input.brand);
  const slogan = clean(input.slogan);
  const text = (input.text || '').trim();
  const cta = clean(input.callToAction);
  const contact = clean(input.contact);
  const short = input.durationSec <= 10;
  const lines: string[] = [];

  if (input.instrumental) {
    // Sem voz: o prompt vira descrição da trilha.
    return `[Instrumental radio ident, ${input.durationSec} seconds, ${input.bpm} BPM, short intro hit, memorable melodic hook, clean ending sting, no vocals]`;
  }

  if (input.type === 'spot' || input.voice === 'falado') {
    lines.push('[Intro: short musical hit, then music bed low under the voice]');
    lines.push('[Spoken announcer]');
    if (text) lines.push(text);
    else lines.push(`${brand}! ${slogan}`.trim());
    if (cta) lines.push(cta);
    if (contact) lines.push(contact);
    lines.push('[Outro: musical sting, voice tag]');
    lines.push(brand + (slogan ? ` — ${slogan}` : ''));
    return lines.join('\n');
  }

  // Cantado: estrutura curta de jingle, marca repetida (é o que fixa na cabeça do ouvinte).
  lines.push(short ? '[Intro: quick musical hit]' : '[Intro: short instrumental hook]');
  lines.push('[Hook]');
  lines.push(brand + '!');
  if (slogan) lines.push(slogan);
  if (text) {
    lines.push(input.durationSec >= 30 ? '[Verse]' : '[Hook 2]');
    lines.push(text);
  }
  if (cta) lines.push(cta);
  if (contact && input.durationSec >= 15) lines.push(contact);
  lines.push('[Outro: final sting, all voices together]');
  lines.push(brand + (slogan ? ` — ${slogan}` : '') + '!');
  return lines.join('\n');
}

/** Monta as tags de estilo/voz (campo tags do custom mode). */
export function buildTags(input: JingleInput): string {
  const style = STYLES[input.style]?.tags || clean(input.style);
  const voice = input.instrumental ? 'instrumental, no vocals' : VOICES[input.voice].tags;
  const energy = input.energy === 'alta' ? 'high energy' : input.energy === 'suave' ? 'soft and warm' : 'medium energy';
  return [
    style,
    voice,
    `${input.bpm} bpm`,
    energy,
    `very short radio ${input.type === 'spot' ? 'spot' : 'jingle'}, about ${input.durationSec} seconds`,
    'catchy memorable hook, clean radio production, punchy ending',
  ].filter(Boolean).join(', ');
}

export function buildNegativeTags(input: JingleInput): string {
  const base = 'long intro, long song, fade out, mumbling, unclear pronunciation, english lyrics, distorted, lo-fi, silence';
  return input.negativeTags ? `${base}, ${clean(input.negativeTags)}` : base;
}

export interface JinglePayload {
  prompt: string;
  tags: string;
  title: string;
  make_instrumental: boolean;
  model: string;
  wait_audio: boolean;
  negative_tags: string;
}

export function buildJinglePayload(input: JingleInput): JinglePayload {
  const brand = clean(input.brand) || 'Rádio';
  return {
    prompt: buildLyrics(input),
    tags: buildTags(input),
    title: `${TYPE_LABELS[input.type]} — ${brand} (${input.durationSec}s)`.slice(0, 80),
    make_instrumental: Boolean(input.instrumental), // padrão: false = COM VOZ
    model: input.model || 'chirp-v3-5',
    wait_audio: false, // retorna na hora; o app acompanha por /api/get
    negative_tags: buildNegativeTags(input),
  };
}

export function validateJingleInput(body: any): { ok: true; input: JingleInput } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Corpo da requisição inválido.' };
  const brand = clean(body.brand);
  if (!brand) return { ok: false, error: 'Informe o nome da rádio/empresa (brand).' };
  const types: JingleType[] = ['jingle', 'vinheta', 'spot', 'chamada', 'institucional'];
  const voices = Object.keys(VOICES) as VoiceProfile[];
  const durationSec = [5, 10, 15, 30, 60].includes(Number(body.durationSec)) ? Number(body.durationSec) : 15;
  const bpm = Math.min(180, Math.max(60, Number(body.bpm) || 120));
  return {
    ok: true,
    input: {
      type: types.includes(body.type) ? body.type : 'jingle',
      brand: brand.slice(0, 80),
      slogan: clean(body.slogan).slice(0, 140),
      text: String(body.text || '').slice(0, 1200),
      callToAction: clean(body.callToAction).slice(0, 200),
      contact: clean(body.contact).slice(0, 120),
      style: clean(body.style) || 'gospel-pop',
      voice: voices.includes(body.voice) ? body.voice : 'locutor-grave',
      durationSec,
      bpm,
      energy: ['suave', 'media', 'alta'].includes(body.energy) ? body.energy : 'alta',
      instrumental: Boolean(body.instrumental),
      model: clean(body.model) || undefined,
      negativeTags: clean(body.negativeTags).slice(0, 300),
    },
  };
}
