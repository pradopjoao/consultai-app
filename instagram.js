'use strict';

/**
 * Publicação automática no Instagram.
 *
 * Fica fora do server.js de propósito: é um módulo só seu, com uma linha de
 * acoplamento no arquivo principal. Se der problema, dá para desligar por
 * variável de ambiente sem mexer em código.
 *
 * NASCE DESLIGADO. Só roda com IG_PUBLICAR_ATIVO=true.
 */

const fs = require('fs');
const path = require('path');

const IG_USER_ID = process.env.IG_USER_ID || '';
const IG_ACCESS_TOKEN = process.env.IG_ACCESS_TOKEN || '';
const IG_PUBLICAR_ATIVO = String(process.env.IG_PUBLICAR_ATIVO || '').toLowerCase() === 'true';

// O host depende do tipo de token. Token do "Login do Instagram" usa
// graph.instagram.com e vence em 60 dias. Token de usuario do sistema, criado
// no Gerenciador de Negocios da Meta, nao vence, mas so funciona em
// graph.facebook.com. Na duvida, a verificacao do token (abaixo) mostra no
// /api/health se o par host + token esta funcionando, antes do primeiro post.
const API = process.env.IG_API_BASE || 'https://graph.instagram.com/v23.0';
const PASTA_IMAGENS = path.join(__dirname, 'ig');
const ARQUIVO_FILA = path.join(__dirname, 'fila-instagram.json');

// O domínio público de onde a Meta vai buscar as imagens.
const BASE_PUBLICA = process.env.IG_BASE_PUBLICA || 'https://vemconsultai.com.br';

// Janela de publicação, horário de Brasília (UTC-3 fixo, como no resto do app).
const HORA_INICIO = 9;
const HORA_FIM = 10;
const DIAS_VALIDOS = [1, 3, 5]; // segunda, quarta, sexta
const INTERVALO_MIN_HORAS = 20;
// Correcao 08/12/2026: no maximo 3 tentativas por dia. Antes, um erro da Meta
// fazia a rotina tentar de novo a cada 5 minutos pela janela inteira,
// preparando 10 imagens a cada vez.
const MAX_TENTATIVAS_DIA = 3;

const estado = {
  ligado: IG_PUBLICAR_ATIVO,
  ultimaVarredura: null,
  ultimoPublicado: null,
  proximoDaFila: null,
  ultimoErro: null,
  totalPublicados: 0,
  tentativasHoje: 0,
  token: { valido: null, conta: null, verificadoEm: null, erro: null },
};

// Correcao 08/12/2026: trava de publicacao em andamento. A rotina roda a cada
// 5 minutos, e publicar um carrossel pode levar mais que isso (10 containers,
// ate 36 s de espera cada). Sem a trava, a rodada seguinte comecava com a
// primeira ainda no meio, as duas perguntavam "ja publicou hoje?", as duas
// ouviam "nao", e o post saia duplicado.
let emAndamento = false;
let diaDasTentativas = null;

// ---------------------------------------------------------------- utilidades

function agoraBrasilia() {
  return new Date(Date.now() - 3 * 3600 * 1000);
}

function hojeISO() {
  return agoraBrasilia().toISOString().slice(0, 10);
}

function lerFila() {
  try {
    return JSON.parse(fs.readFileSync(ARQUIVO_FILA, 'utf8'));
  } catch (e) {
    estado.ultimoErro = 'fila ilegível: ' + e.message;
    return [];
  }
}

function primeiraLinha(texto) {
  return String(texto || '').split('\n')[0].trim();
}

async function chamar(url, opcoes) {
  const r = await fetch(url, opcoes);
  const corpo = await r.json().catch(() => ({}));
  if (!r.ok || corpo.error) {
    const msg = (corpo.error && corpo.error.message) || ('HTTP ' + r.status);
    throw new Error(msg);
  }
  return corpo;
}

// ------------------------------------------------------- estado vindo da API

/**
 * O estado não é guardado em lugar nenhum: é perguntado ao Instagram.
 * Isso sobrevive a reinício do Render, a redeploy e a perda de memória,
 * e elimina o risco de republicar o mesmo post.
 */
async function publicacoesRecentes() {
  const url = `${API}/${IG_USER_ID}/media` +
    `?fields=id,caption,timestamp&limit=25&access_token=${IG_ACCESS_TOKEN}`;
  const r = await chamar(url);
  return Array.isArray(r.data) ? r.data : [];
}

function publicouNasUltimasHoras(posts, horas) {
  if (!posts.length) return false;
  const limite = Date.now() - horas * 3600 * 1000;
  return posts.some((p) => new Date(p.timestamp).getTime() > limite);
}

function jaFoiPublicado(posts, item) {
  const gancho = primeiraLinha(item.legenda);
  if (!gancho) return false;
  return posts.some((p) => primeiraLinha(p.caption) === gancho);
}

// --------------------------------------------------- verificacao do token

/**
 * Correcao 08/12/2026: confere uma vez por dia se o token ainda abre a conta.
 * Pergunta pela propria conta (IG_USER_ID), o que funciona nos dois hosts.
 * O resultado aparece no /api/health como token.valido, com o nome da conta,
 * e assim um token vencido ou do tipo errado aparece antes do dia do post, e
 * nao no meio dele.
 */
async function verificarToken() {
  if (!IG_USER_ID || !IG_ACCESS_TOKEN) return;
  try {
    const r = await chamar(`${API}/${IG_USER_ID}?fields=id,username&access_token=${IG_ACCESS_TOKEN}`);
    estado.token = { valido: true, conta: r.username || r.id || null,
                     verificadoEm: new Date().toISOString(), erro: null };
  } catch (e) {
    estado.token = { valido: false, conta: null,
                     verificadoEm: new Date().toISOString(), erro: e.message };
  }
}

// ------------------------------------------------------------- a publicação

async function esperarContainer(id, tentativas = 12) {
  for (let i = 0; i < tentativas; i++) {
    const r = await chamar(`${API}/${id}?fields=status_code&access_token=${IG_ACCESS_TOKEN}`);
    if (r.status_code === 'FINISHED') return true;
    if (r.status_code === 'ERROR' || r.status_code === 'EXPIRED') {
      throw new Error('container ' + id + ' terminou em ' + r.status_code);
    }
    await new Promise((s) => setTimeout(s, 3000));
  }
  throw new Error('container ' + id + ' não ficou pronto a tempo');
}

async function publicarCarrossel(item) {
  const filhos = [];

  // 1. um container por slide
  for (let n = 1; n <= item.slides; n++) {
    const imagem = `${BASE_PUBLICA}/ig/c${item.carrossel}/slide-${n}.jpg`;
    const r = await chamar(`${API}/${IG_USER_ID}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image_url: imagem,
        is_carousel_item: true,
        access_token: IG_ACCESS_TOKEN,
      }),
    });
    filhos.push(r.id);
  }

  for (const id of filhos) await esperarContainer(id);

  // 2. o container pai
  const pai = await chamar(`${API}/${IG_USER_ID}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      media_type: 'CAROUSEL',
      children: filhos.join(','),
      caption: item.legenda,
      access_token: IG_ACCESS_TOKEN,
    }),
  });
  await esperarContainer(pai.id);

  // 3. publica
  const pub = await chamar(`${API}/${IG_USER_ID}/media_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ creation_id: pai.id, access_token: IG_ACCESS_TOKEN }),
  });

  return pub.id;
}

// ------------------------------------------------------------- a rotina

async function rodarPublicacao() {
  estado.ultimaVarredura = new Date().toISOString();

  if (!IG_PUBLICAR_ATIVO) return;
  if (!IG_USER_ID || !IG_ACCESS_TOKEN) {
    estado.ultimoErro = 'IG_USER_ID ou IG_ACCESS_TOKEN ausentes';
    return;
  }

  const b = agoraBrasilia();
  if (!DIAS_VALIDOS.includes(b.getUTCDay())) return;
  if (b.getUTCHours() < HORA_INICIO || b.getUTCHours() >= HORA_FIM) return;

  const fila = lerFila();
  const hoje = hojeISO();
  const item = fila.find((f) => f.data === hoje);

  estado.proximoDaFila = (fila.find((f) => f.data >= hoje) || {}).carrossel || null;

  if (!item) return;                       // hoje não tem post marcado
  if (!item.pronto) {                      // marcado, mas o material não subiu
    estado.ultimoErro = `carrossel ${item.carrossel} marcado para hoje e não está pronto`;
    return;
  }

  // trava 0: uma publicacao por vez
  if (emAndamento) return;

  // trava 0b: no maximo MAX_TENTATIVAS_DIA tentativas por dia
  if (diaDasTentativas !== hoje) { diaDasTentativas = hoje; estado.tentativasHoje = 0; }
  if (estado.tentativasHoje >= MAX_TENTATIVAS_DIA) {
    estado.ultimoErro = `carrossel ${item.carrossel}: ${MAX_TENTATIVAS_DIA} tentativas sem sucesso hoje, desisti ate amanha. ` +
      'Ultimo erro: ' + (estado.ultimoErroDaMeta || 'desconhecido');
    return;
  }

  emAndamento = true;
  try {
    const posts = await publicacoesRecentes();

    // trava 1: nada se já publicou nas últimas 20 horas
    if (publicouNasUltimasHoras(posts, INTERVALO_MIN_HORAS)) return;

    // trava 2: nada se esta legenda já está no ar
    if (jaFoiPublicado(posts, item)) return;

    // so conta como tentativa quando de fato vai criar containers na Meta
    estado.tentativasHoje++;
    const id = await publicarCarrossel(item);

    estado.ultimoPublicado = {
      carrossel: item.carrossel,
      tema: item.tema,
      em: new Date().toISOString(),
      idDoPost: id,
    };
    estado.totalPublicados++;
    estado.ultimoErro = null;
    console.log(`[instagram] publicado carrossel ${item.carrossel}, post ${id}`);
  } catch (e) {
    estado.ultimoErro = e.message;
    estado.ultimoErroDaMeta = e.message;
    console.error('[instagram] erro: ' + e.message);
  } finally {
    emAndamento = false;
  }
}

// ------------------------------------------------------------- acoplamento

function estadoInstagram() {
  const fila = lerFila();
  const hoje = hojeISO();
  return {
    ...estado,
    naFila: fila.length,
    prontosNaFila: fila.filter((f) => f.pronto).length,
    faltamPreparar: fila.filter((f) => !f.pronto && f.data >= hoje).map((f) => f.carrossel),
    token: IG_ACCESS_TOKEN ? 'preenchido' : 'VAZIO',
    tokenFunciona: estado.token.valido === null ? 'ainda nao verificado'
      : (estado.token.valido ? 'sim, conta ' + estado.token.conta : 'NAO: ' + estado.token.erro),
    tokenVerificadoEm: estado.token.verificadoEm,
    host: API.replace(/\/v[0-9.]+$/, ''),
    conta: IG_USER_ID || 'VAZIO',
  };
}

function montarInstagram(app, express) {
  // as imagens que a Meta vai buscar, em cache longo porque nunca mudam
  app.use('/ig', express.static(PASTA_IMAGENS, {
    maxAge: '30d',
    setHeaders: (res) => res.setHeader('Cache-Control', 'public, max-age=2592000'),
  }));

  setInterval(rodarPublicacao, 5 * 60 * 1000);
  setTimeout(rodarPublicacao, 30 * 1000);

  // o token e conferido ao subir e depois uma vez por dia, mesmo com a
  // publicacao desligada, para o problema aparecer antes do primeiro post
  setTimeout(verificarToken, 20 * 1000);
  setInterval(verificarToken, 24 * 3600 * 1000);

  console.log('[instagram] módulo montado, publicação ' +
    (IG_PUBLICAR_ATIVO ? 'ATIVA' : 'desligada'));
}

module.exports = { montarInstagram, estadoInstagram, rodarPublicacao, verificarToken };
