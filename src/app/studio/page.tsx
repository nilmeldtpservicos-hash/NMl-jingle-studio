'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  STYLES, VOICES, TYPE_LABELS, buildJinglePayload,
  type JingleInput, type JingleType, type VoiceProfile,
} from '@/lib/jingle';

type AudioInfo = {
  id: string; title?: string; image_url?: string; audio_url?: string;
  status?: string; tags?: string; lyric?: string;
};
type HistoryItem = { at: string; title: string; type: string; audios: AudioInfo[]; prompt: string; tags: string };

const PRESETS: { name: string; input: Partial<JingleInput> }[] = [
  {
    name: 'Web Rádio A Única Esperança',
    input: {
      type: 'jingle', brand: 'Web Rádio A Única Esperança',
      slogan: 'Levando muito louvor ao seu coração!',
      text: 'Louvor o dia inteiro, palavra que renova a fé',
      callToAction: 'Peça sua música e envie seu pedido de oração',
      contact: 'Arroba W R ponto A U Esperança',
      style: 'gospel-pop', voice: 'coro', durationSec: 15, bpm: 124, energy: 'alta',
    },
  },
  {
    name: 'Vinheta de programa gospel',
    input: {
      type: 'vinheta', brand: 'Sexta de Adoração', slogan: 'Começando o fim de semana na presença de Deus',
      text: '', callToAction: '', contact: '', style: 'gospel-adoracao', voice: 'feminina',
      durationSec: 10, bpm: 92, energy: 'media',
    },
  },
  {
    name: 'Spot comercial falado',
    input: {
      type: 'spot', brand: 'Sua Loja Aqui', slogan: 'Preço baixo de verdade',
      text: 'Nesta semana, ofertas imperdíveis esperando por você. Venha conferir!',
      callToAction: 'Chame agora no WhatsApp e garanta o seu', contact: '',
      style: 'pop', voice: 'falado', durationSec: 30, bpm: 118, energy: 'alta',
    },
  },
  {
    name: 'Chamada EDM jovem',
    input: {
      type: 'chamada', brand: 'Web Rádio A Única Esperança', slogan: 'Levando muito louvor ao seu coração!',
      text: '', callToAction: '', contact: '', style: 'edm-cristao', voice: 'masculina-jovem',
      durationSec: 10, bpm: 128, energy: 'alta',
    },
  },
];

const DEFAULT_INPUT: JingleInput = {
  type: 'jingle', brand: 'Web Rádio A Única Esperança',
  slogan: 'Levando muito louvor ao seu coração!', text: '', callToAction: '', contact: '',
  style: 'gospel-pop', voice: 'coro', durationSec: 15, bpm: 124, energy: 'alta',
  instrumental: false, model: 'chirp-v3-5',
};

export default function StudioPage() {
  const [input, setInput] = useState<JingleInput>(DEFAULT_INPUT);
  const [serverUrl, setServerUrl] = useState(''); // vazio = este mesmo servidor
  const [token, setToken] = useState('');
  const [status, setStatus] = useState('');
  const [credits, setCredits] = useState<any>(null);
  const [audios, setAudios] = useState<AudioInfo[]>([]);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const pollRef = useRef<any>(null);

  const payload = useMemo(() => buildJinglePayload(input), [input]);
  const base = serverUrl.replace(/\/+$/, '');
  const headers = (): Record<string, string> => ({
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  });
  const set = (patch: Partial<JingleInput>) => setInput((i) => ({ ...i, ...patch }));

  useEffect(() => {
    try {
      setServerUrl(localStorage.getItem('jingle-server') || '');
      setHistory(JSON.parse(localStorage.getItem('jingle-history') || '[]'));
    } catch {}
    setToken(sessionStorage.getItem('jingle-token') || '');
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  async function testConnection() {
    setStatus('Testando conexão e créditos…');
    try {
      const r = await fetch(`${base}/api/get_limit`, { headers: headers() });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || `Erro ${r.status}`);
      setCredits(data);
      setStatus(`Conectado! Créditos restantes: ${data.credits_left} (cada geração usa 10 e entrega 2 versões).`);
    } catch (e: any) {
      setStatus(`Não conectou: ${e.message}. Confira a URL do servidor, o token e se SUNO_COOKIE está configurado nele.`);
    }
  }

  async function poll(ids: string[]) {
    let tries = 0;
    pollRef.current = setInterval(async () => {
      tries++;
      try {
        const r = await fetch(`${base}/api/get?ids=${ids.join(',')}`, { headers: headers() });
        const data = await r.json();
        if (Array.isArray(data)) {
          setAudios(data);
          const done = data.every((a) => a.status === 'complete' || a.status === 'streaming' || a.status === 'error');
          setStatus(done ? 'Pronto! Ouça as duas versões e baixe a melhor.' : `Gerando na Suno… status: ${data.map((a) => a.status).join(' / ')}`);
          if (done || tries > 60) {
            clearInterval(pollRef.current); setBusy(false);
            if (done) saveHistory(data);
          }
        }
      } catch { if (tries > 60) { clearInterval(pollRef.current); setBusy(false); } }
    }, 5000);
  }

  function saveHistory(done: AudioInfo[]) {
    const item: HistoryItem = {
      at: new Date().toLocaleString('pt-BR'), title: payload.title,
      type: TYPE_LABELS[input.type], audios: done, prompt: payload.prompt, tags: payload.tags,
    };
    setHistory((h) => {
      const next = [item, ...h].slice(0, 30);
      try { localStorage.setItem('jingle-history', JSON.stringify(next)); } catch {}
      return next;
    });
  }

  async function generate() {
    if (!input.brand.trim()) { setStatus('Informe o nome da rádio/empresa.'); return; }
    setBusy(true); setAudios([]);
    setStatus(input.instrumental ? 'Gerando trilha instrumental…' : 'Gerando com voz na Suno… isso leva de 1 a 3 minutos.');
    try {
      // Servidor remoto (outra URL) usa a rota clássica; este servidor usa a rota do estúdio.
      const url = base ? `${base}/api/custom_generate` : '/api/jingle_generate';
      const body = base ? payload : input;
      const r = await fetch(url, { method: 'POST', headers: headers(), body: JSON.stringify(body) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || `Erro ${r.status}`);
      const list: AudioInfo[] = Array.isArray(data) ? data : data.audios;
      if (!list?.length) throw new Error('A Suno não retornou áudios. Tente de novo.');
      setAudios(list);
      setStatus('Pedido aceito! Acompanhando a geração…');
      poll(list.map((a) => a.id));
    } catch (e: any) {
      setBusy(false);
      setStatus(`Erro ao gerar: ${e.message}`);
    }
  }

  const copy = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text).catch(() => {});
    setStatus(`${label} copiado.`);
  };

  const inputCls = 'w-full rounded-lg bg-white/10 border border-white/15 px-3 py-2 text-white placeholder-white/40 outline-none focus:border-amber-400';
  const labelCls = 'block text-xs font-semibold uppercase tracking-wide text-amber-200/80 mb-1';

  return (
    <div className="w-full min-h-screen bg-neutral-950 text-white">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <header className="text-center mb-8">
          <p className="text-xs uppercase tracking-[0.3em] text-emerald-400">NilMel • Estúdio de rádio</p>
          <h1 className="text-4xl md:text-5xl font-extrabold mt-2">
            Jingle <span className="text-red-500">Studio</span>
          </h1>
          <p className="text-white/70 mt-2">Jingles, vinhetas e spots <b>com voz</b>, gerados pela Suno. Escolha, gere, ouça e baixe.</p>
        </header>

        <div className="flex flex-wrap gap-2 justify-center mb-6">
          {PRESETS.map((p) => (
            <button key={p.name} onClick={() => set(p.input)}
              className="rounded-full border border-amber-400/40 px-4 py-1.5 text-sm hover:bg-amber-400/10">
              {p.name}
            </button>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <section className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-4">
            <div>
              <label className={labelCls}>Tipo de peça</label>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(TYPE_LABELS) as JingleType[]).map((t) => (
                  <button key={t} onClick={() => set({ type: t })}
                    className={`rounded-full px-3 py-1.5 text-sm border ${input.type === t ? 'bg-red-600 border-red-500' : 'border-white/20 hover:bg-white/10'}`}>
                    {TYPE_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>
            <div><label className={labelCls}>Nome da rádio / empresa / programa *</label>
              <input className={inputCls} value={input.brand} onChange={(e) => set({ brand: e.target.value })} /></div>
            <div><label className={labelCls}>Slogan</label>
              <input className={inputCls} value={input.slogan} onChange={(e) => set({ slogan: e.target.value })} /></div>
            <div><label className={labelCls}>Texto principal (letra curta ou roteiro do spot)</label>
              <textarea className={inputCls} rows={3} value={input.text} onChange={(e) => set({ text: e.target.value })}
                placeholder="Ex.: Louvor o dia inteiro, palavra que renova a fé" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className={labelCls}>Chamada para ação</label>
                <input className={inputCls} value={input.callToAction} onChange={(e) => set({ callToAction: e.target.value })} /></div>
              <div><label className={labelCls}>Contato (como falar)</label>
                <input className={inputCls} value={input.contact} onChange={(e) => set({ contact: e.target.value })}
                  placeholder="Arroba W R ponto A U Esperança" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className={labelCls}>Estilo musical</label>
                <select className={inputCls + ' [&>option]:text-black'} value={input.style} onChange={(e) => set({ style: e.target.value })}>
                  {Object.entries(STYLES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select></div>
              <div><label className={labelCls}>Voz</label>
                <select className={inputCls + ' [&>option]:text-black'} value={input.voice} disabled={input.instrumental}
                  onChange={(e) => set({ voice: e.target.value as VoiceProfile })}>
                  {Object.entries(VOICES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select></div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div><label className={labelCls}>Duração alvo</label>
                <select className={inputCls + ' [&>option]:text-black'} value={input.durationSec}
                  onChange={(e) => set({ durationSec: Number(e.target.value) })}>
                  {[5, 10, 15, 30, 60].map((d) => <option key={d} value={d}>{d} segundos</option>)}
                </select></div>
              <div><label className={labelCls}>BPM: {input.bpm}</label>
                <input type="range" min={70} max={160} value={input.bpm} className="w-full accent-red-500"
                  onChange={(e) => set({ bpm: Number(e.target.value) })} /></div>
              <div><label className={labelCls}>Energia</label>
                <select className={inputCls + ' [&>option]:text-black'} value={input.energy}
                  onChange={(e) => set({ energy: e.target.value as JingleInput['energy'] })}>
                  <option value="suave">Suave</option><option value="media">Média</option><option value="alta">Alta</option>
                </select></div>
            </div>
            <label className="flex items-center gap-2 text-sm text-white/80">
              <input type="checkbox" checked={Boolean(input.instrumental)} className="accent-red-500 w-4 h-4"
                onChange={(e) => set({ instrumental: e.target.checked })} />
              Só trilha instrumental (sem voz) — desmarcado = <b>com voz</b>
            </label>
            <button onClick={generate} disabled={busy}
              className="w-full rounded-xl bg-gradient-to-r from-red-600 to-amber-500 py-3.5 text-lg font-bold disabled:opacity-50 hover:brightness-110">
              {busy ? 'Gerando…' : '🎙️ Gerar agora (2 versões)'}
            </button>
            {status && <p className="text-sm text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">{status}</p>}
          </section>

          <section className="space-y-6">
            <div className="rounded-2xl bg-white/5 border border-white/10 p-5">
              <h2 className="font-bold mb-2">Prévia do que vai para a Suno</h2>
              <p className="text-xs text-white/60 mb-1">Letra / roteiro (a voz canta/fala isto):</p>
              <pre className="whitespace-pre-wrap text-sm bg-black/40 rounded-lg p-3">{payload.prompt}</pre>
              <p className="text-xs text-white/60 mt-3 mb-1">Estilo + voz (tags):</p>
              <p className="text-sm bg-black/40 rounded-lg p-3">{payload.tags}</p>
              <div className="flex gap-2 mt-3">
                <button className="rounded-lg border border-white/20 px-3 py-1.5 text-sm" onClick={() => copy(payload.prompt, 'Letra')}>Copiar letra</button>
                <button className="rounded-lg border border-white/20 px-3 py-1.5 text-sm" onClick={() => copy(payload.tags, 'Tags')}>Copiar tags</button>
              </div>
              <p className="text-xs text-white/50 mt-3">A duração é um alvo: a Suno pode entregar um pouco mais longo. Se passar, corte o final no seu editor mantendo a assinatura.</p>
            </div>

            {audios.length > 0 && (
              <div className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-4">
                <h2 className="font-bold">Versões geradas</h2>
                {audios.map((a, i) => (
                  <div key={a.id} className="rounded-xl bg-black/40 p-3">
                    <p className="text-sm font-semibold">Versão {i + 1} — {a.title || payload.title} <span className="text-white/50">({a.status})</span></p>
                    {a.audio_url
                      ? <>
                          <audio controls src={a.audio_url} className="w-full mt-2" />
                          <a href={a.audio_url} download target="_blank" rel="noreferrer"
                            className="inline-block mt-2 rounded-lg bg-emerald-600 px-4 py-1.5 text-sm font-semibold">⬇ Baixar MP3</a>
                        </>
                      : <p className="text-sm text-white/60 mt-1">Aguardando o áudio…</p>}
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-3">
              <h2 className="font-bold">Conexão com o servidor Suno</h2>
              <p className="text-sm text-white/70">Deixe a URL vazia para usar este mesmo servidor. O cookie da Suno fica <b>só nas variáveis de ambiente do servidor</b> — nunca cole o cookie nesta página.</p>
              <div><label className={labelCls}>URL do servidor (opcional)</label>
                <input className={inputCls} value={serverUrl} placeholder="https://meu-servidor.vercel.app"
                  onChange={(e) => { setServerUrl(e.target.value); localStorage.setItem('jingle-server', e.target.value); }} /></div>
              <div><label className={labelCls}>Token do estúdio (se configurado)</label>
                <input className={inputCls} type="password" value={token}
                  onChange={(e) => { setToken(e.target.value); sessionStorage.setItem('jingle-token', e.target.value); }} /></div>
              <button onClick={testConnection} className="rounded-lg border border-amber-400/50 px-4 py-2 text-sm hover:bg-amber-400/10">
                Testar conexão / ver créditos
              </button>
              {credits && <p className="text-sm text-white/70">Créditos: {credits.credits_left} restantes • período {credits.period}</p>}
            </div>

            {history.length > 0 && (
              <div className="rounded-2xl bg-white/5 border border-white/10 p-5">
                <h2 className="font-bold mb-3">Histórico neste aparelho</h2>
                <div className="space-y-3">
                  {history.map((h, i) => (
                    <div key={i} className="rounded-xl bg-black/40 p-3">
                      <p className="text-sm font-semibold">{h.title}</p>
                      <p className="text-xs text-white/50">{h.type} • {h.at}</p>
                      {h.audios.filter((a) => a.audio_url).map((a) => (
                        <audio key={a.id} controls src={a.audio_url} className="w-full mt-2" />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>

        <footer className="text-center text-xs text-white/40 mt-10">
          NilMel Jingle Studio • baseado no projeto aberto suno-api • cada geração entrega 2 versões e consome créditos da sua conta Suno
        </footer>
      </div>
    </div>
  );
}
