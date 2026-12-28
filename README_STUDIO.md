# NilMel Jingle Studio — jingles, vinhetas e spots de rádio COM VOZ

App web especializado em peças de rádio, usando a API da Suno através do projeto
aberto **suno-api** (arquivos que você enviou, reunidos e melhorados aqui:
código + pasta `public/` com o vídeo do cookie + `.github/ISSUE_TEMPLATE/`).

**Não é só instrumento:** por padrão toda geração vai com `make_instrumental=false`,
ou seja, **com voz cantando/falando** o nome da rádio, o slogan e o texto.
Instrumental é só uma opção desmarcada na tela.

## O que foi melhorado em relação aos arquivos originais

1. **Página `/studio`** — estúdio completo em português: tipo de peça
   (jingle, vinheta, spot falado, chamada, institucional), nome, slogan, texto,
   chamada para ação, contato, estilo musical, perfil de voz, duração alvo
   (5–60s), BPM, energia, presets prontos (inclui a Web Rádio A Única Esperança),
   prévia editável da letra/tags, geração com acompanhamento, player das
   2 versões, download do MP3 e histórico.
2. **Rota `POST /api/jingle_generate`** — monta letra estruturada
   (`[Intro] [Hook] [Spoken] [Outro]`, marca repetida) e tags de estilo/voz
   automaticamente a partir de campos simples.
3. **Rota `GET /api/jingle_status`** — testa a instalação sem revelar segredos.
4. **Proteção por token (`STUDIO_ACCESS_TOKEN`)** — sem isso, qualquer pessoa
   que descobrir a URL do seu servidor gera música gastando **seus** créditos.
   Com o token definido, as rotas que gastam crédito exigem
   `Authorization: Bearer <token>`.
5. **Cookie fora da imagem Docker** — antes o `SUNO_COOKIE` entrava como
   argumento de build e ficava embutido na imagem; agora só em tempo de execução.

## Como funciona (resumo honesto)

A Suno não tem API oficial pública para isso. Este projeto usa a sua conta
Suno logada (cookie) para pedir a geração, como se fosse você no site.
Por isso ele precisa rodar **num servidor seu** (seu PC, Docker ou hospedagem)
com as suas credenciais nas variáveis de ambiente. Cada geração entrega
**2 versões** e consome **10 créditos** da sua conta Suno. A Suno às vezes
pede captcha; o projeto resolve com o serviço pago 2Captcha
(`TWOCAPTCHA_KEY`). A duração é um **alvo aproximado** — a Suno pode entregar
um pouco mais longo; corte o final no editor se precisar.

## Passo 1 — Pegar o cookie da sua conta Suno (o vídeo `public/get-cookie-demo.mp4`)

1. Entre em https://suno.com/create logado na sua conta.
2. Aperte **F12** (Ferramentas do desenvolvedor) e abra a aba **Network** (Rede).
3. Recarregue a página (F5).
4. No filtro, procure a requisição com **`client?__clerk`** no nome e clique nela.
5. Abra a aba **Headers** (Cabeçalhos), desça até **Request Headers** e copie o
   valor inteiro do campo **`Cookie`** (começa com `__client=...`).
6. Esse valor é a chave da sua conta: **não compartilhe, não cole em página
   nenhuma** — ele vai só nas variáveis de ambiente do servidor (passo 3).
   Se vazar ou parar de funcionar, saia e entre de novo na Suno e copie outro.

## Passo 2 — Conta no 2Captcha

Crie conta em https://2captcha.com, coloque um saldo pequeno e copie sua
chave de API. Ela resolve os captchas que a Suno pede de vez em quando.

## Passo 3 — Rodar o servidor

### Opção A: no seu PC
```bash
npm install
cp .env.example .env   # edite o .env com SUNO_COOKIE, TWOCAPTCHA_KEY e STUDIO_ACCESS_TOKEN
npm run dev
```
Abra http://localhost:3000/studio

### Opção B: Docker
```bash
cp .env.example .env   # edite com suas chaves
docker compose up --build
```
Abra http://localhost:3000/studio

### Opção C: Vercel (publicar na internet)
Suba esta pasta para um repositório seu no GitHub, importe na Vercel e cadastre
no painel dela as variáveis: `SUNO_COOKIE`, `TWOCAPTCHA_KEY`,
`STUDIO_ACCESS_TOKEN`, `BROWSER=chromium`, `BROWSER_GHOST_CURSOR=false`,
`BROWSER_LOCALE=en`, `BROWSER_HEADLESS=true`. Depois abra
`https://seu-projeto.vercel.app/studio`.

## Passo 4 — Testar

1. Abra `/api/jingle_status` — deve dizer `"suno_cookie_configured": true`.
2. Na página `/studio`, informe o **token do estúdio** (o mesmo do `.env`),
   clique em **Testar conexão / ver créditos**.
3. Escolha um preset, ajuste o texto e clique em **Gerar agora**.
   Em 1–3 minutos as 2 versões aparecem com player e botão de baixar.

## API do estúdio (para integrar com outros apps)

```bash
curl -X POST https://SEU-SERVIDOR/api/jingle_generate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer SEU_TOKEN" \
  -d '{
    "type": "jingle",
    "brand": "Web Rádio A Única Esperança",
    "slogan": "Levando muito louvor ao seu coração!",
    "style": "gospel-pop",
    "voice": "coro",
    "durationSec": 15,
    "bpm": 124,
    "energy": "alta"
  }'
# Retorna { audios: [ {id, status, audio_url, ...}, {...} ], payload }
# Acompanhe: GET /api/get?ids=ID1,ID2  (com o mesmo token)
```

Tipos: `jingle`, `vinheta`, `spot`, `chamada`, `institucional`.
Vozes: `locutor-grave`, `masculina-jovem`, `feminina`, `coro`, `falado`.
Estilos: `gospel-pop`, `gospel-adoracao`, `edm-cristao`, `pop`, `sertanejo`,
`pagode`, `rock`, `acustico`, `orquestral`, `forro`, `infantil`
(ou texto livre em inglês).

As rotas originais continuam funcionando: `/api/generate`,
`/api/custom_generate`, `/api/get`, `/api/get_limit`, `/api/extend_audio`,
`/api/generate_stems`, `/api/generate_lyrics`, `/api/concat`, `/docs`.
