#!/usr/bin/env node
// Servidor de DESENVOLVIMENTO. Não é o back-end e não vai para produção (build.mjs o exclui).
// Serve os estáticos do front e uma API fictícia na mesma origem, como o Nginx fará (DA13),
// com sessão por cookie HttpOnly e rejeição de escrita sem o cabeçalho X-Requested-With.
// Serve de contrato executável das rotas de js/api.js até o M3 publicar o contrato v2.0 (item 3.10).
//
//   node dev/servidor.mjs                    -> http://127.0.0.1:8080
//   PORTA=9000 JANELA=encerrada node dev/servidor.mjs
//   LIMITE_LOGIN=3 BLOQUEIO_S=60 node dev/servidor.mjs   (simulação do 429 no login, ver abaixo)
//   API_ALVO=http://127.0.0.1:3000 node dev/servidor.mjs  (repassa /api ao back-end real, como o Nginx)
// Os dados e as rotas fictícias ficam em api-ficticia.mjs, compartilhado com a demonstração estática (demo/).
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve, sep, dirname } from 'node:path';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { criarApiFicticia, SENHA_DEV } from './api-ficticia.mjs';

const aqui = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(aqui, '..');
const PORTA = Number(process.env.PORTA || 8080);
const HOST = process.env.HOST || '127.0.0.1';
const janelaAberta = process.env.JANELA !== 'encerrada';
const API = criarApiFicticia({
  janelaAberta,
  limiteLogin: Number(process.env.LIMITE_LOGIN || 5),
  bloqueioS: Number(process.env.BLOQUEIO_S || 900),
  gerarToken: () => randomBytes(24).toString('hex'),
  compararSenha: (x, y) => { const a = Buffer.from(x), b = Buffer.from(y); return a.length === b.length && timingSafeEqual(a, b); }
});

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
const BLOQUEADOS = ['dev', 'demo', 'testes', 'docs', '.git', 'node_modules', 'build.mjs', 'README.md'];

// ---------------- HTTP ----------------
class Erro extends Error { constructor(status, mensagem) { super(mensagem); this.status = status; } }
function lerCorpo(req) {
  return new Promise((ok, falha) => {
    const partes = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > 64 * 1024) { falha(new Erro(413, 'Corpo grande demais.')); req.destroy(); } else partes.push(c); });
    req.on('end', () => { try { ok(partes.length ? JSON.parse(Buffer.concat(partes).toString('utf8')) : {}); } catch { falha(new Erro(400, 'JSON inválido.')); } });
  });
}
const json = (res, status, corpo, extra = {}) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra }); res.end(JSON.stringify(corpo)); };

async function api(req, res, caminho) {
  let corpo = {};
  if (req.method !== 'GET') {
    try { corpo = await lerCorpo(req); } catch (e) { return json(res, e.status || 400, { mensagem: e.message }); }
  }
  const r = await API.atender({
    metodo: req.method, caminho, consulta: new URL(req.url, 'http://x').searchParams, cabecalhos: req.headers, corpo,
    token: /(?:^|;\s*)sid=([a-f0-9]+)/.exec(req.headers.cookie || '')?.[1], origem: req.socket.remoteAddress
  });
  if (r.arquivo) { res.writeHead(200, { 'Content-Type': r.arquivo.tipo, 'Content-Disposition': `attachment; filename="${r.arquivo.nome}"`, 'Cache-Control': 'no-store' }); return res.end(r.arquivo.conteudo); }
  const extra = { ...(r.cabecalhos || {}) };
  if (r.token !== undefined) extra['Set-Cookie'] = r.token ? `sid=${r.token}; HttpOnly; SameSite=Strict; Path=/` : 'sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0';
  json(res, r.status, r.corpo, extra);
}

async function estatico(req, res, caminho) {
  const rel = decodeURIComponent(caminho === '/' ? '/index.html' : caminho);
  const abs = resolve(join(RAIZ, rel));
  const primeiro = abs.slice(RAIZ.length + 1).split(sep)[0];
  if (!abs.startsWith(RAIZ + sep) || BLOQUEADOS.includes(primeiro)) { res.writeHead(404); return res.end('Não encontrado'); }
  try {
    const dados = await readFile(abs);
    res.writeHead(200, { 'Content-Type': MIME[extname(abs)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    res.end(dados);
  } catch { res.writeHead(404); res.end('Não encontrado'); }
}

// Com API_ALVO, /api vai para o back-end real na mesma origem, sem a API fictícia (papel do Nginx, DA13).
const ALVO = process.env.API_ALVO ? new URL(process.env.API_ALVO) : null;
function repassar(req, res) {
  const r = http.request({ host: ALVO.hostname, port: ALVO.port, method: req.method, path: req.url, headers: { ...req.headers, host: ALVO.host } }, resp => {
    res.writeHead(resp.statusCode, resp.headers); resp.pipe(res);
  });
  r.on('error', () => json(res, 502, { mensagem: 'Back-end indisponível.' }));
  req.pipe(r);
}

http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  if (pathname.startsWith('/api/')) return ALVO ? repassar(req, res) : api(req, res, pathname.slice(4));
  return estatico(req, res, pathname);
}).listen(PORTA, HOST, () => {
  console.log(`Servidor de desenvolvimento em http://${HOST}:${PORTA}  (janela do check-in: ${janelaAberta ? 'aberta' : 'encerrada'})`);
  if (ALVO) console.log(`API real em ${ALVO.origin} (a API fictícia está desligada)`);
  else console.log(`Credenciais de desenvolvimento: senha "${SENHA_DEV}" para ${API.emailsAtivos().join(', ')}`);
});
