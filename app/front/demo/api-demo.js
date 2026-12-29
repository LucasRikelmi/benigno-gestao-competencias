// DEMONSTRAÇÃO ESTÁTICA (GitHub Pages). Não vai para o build de produção (build.mjs exclui demo/).
// Responde às chamadas de js/api.js no próprio navegador, com a mesma API fictícia de dev/servidor.mjs.
// O cliente (js/) é o mesmo de produção: nada nele sabe que está em demonstração.
// Limitações: os dados ficam em memória e voltam ao inicial ao recarregar a página; a sessão
// não usa cookie HttpOnly (fica numa variável desta página), porque não há servidor.
import { criarApiFicticia, SENHA_DEV } from './api-ficticia.mjs';

const BASE = (window.APP_CONFIG || {}).API_BASE || '/api';
const API = criarApiFicticia({ janelaAberta: new URLSearchParams(location.search).get('janela') !== 'encerrada' });
let token; // equivale ao cookie de sessão
let emailAtual; // perfil em uso, para o painel marcar e trocar
const fetchOriginal = window.fetch.bind(window);
const espera = ms => new Promise(r => setTimeout(r, ms));

function caminhoDaApi(url) {
  const u = new URL(url, location.href);
  return u.origin === location.origin && u.pathname.startsWith(`${BASE}/`) ? u : null;
}

async function responder(u, metodo, cabecalhos, corpoTexto) {
  let corpo = {};
  if (metodo !== 'GET' && corpoTexto) {
    try { corpo = JSON.parse(corpoTexto); } catch { return { status: 400, corpo: { mensagem: 'JSON inválido.' } }; }
  }
  await espera(120); // latência curta, para os estados de carregamento aparecerem
  const r = await API.atender({ metodo, caminho: u.pathname.slice(BASE.length), consulta: u.searchParams, cabecalhos, corpo, token, origem: 'navegador' });
  if (r.token !== undefined) {
    token = r.token || undefined;
    emailAtual = token ? corpo.email : undefined;
    window.dispatchEvent(new CustomEvent('demo-sessao'));
  }
  return r;
}

window.fetch = async (entrada, opcoes = {}) => {
  const u = caminhoDaApi(typeof entrada === 'string' || entrada instanceof URL ? entrada : entrada.url);
  if (!u) return fetchOriginal(entrada, opcoes);
  const cabecalhos = Object.fromEntries([...new Headers(opcoes.headers || {})].map(([k, v]) => [k.toLowerCase(), v]));
  const r = await responder(u, (opcoes.method || 'GET').toUpperCase(), cabecalhos, opcoes.body);
  if (r.arquivo) return new Response(r.arquivo.conteudo, { status: 200, headers: { 'Content-Type': r.arquivo.tipo } });
  return new Response(JSON.stringify(r.corpo), { status: r.status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...(r.cabecalhos || {}) } });
};

// Links de download para a API (exportação de relatório): sem servidor, gera o arquivo aqui.
document.addEventListener('click', async ev => {
  const a = ev.target.closest && ev.target.closest('a[href]');
  const u = a && caminhoDaApi(a.getAttribute('href'));
  if (!u) return;
  ev.preventDefault();
  const r = await responder(u, 'GET', {}, null);
  if (!r.arquivo) return;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([r.arquivo.conteudo], { type: r.arquivo.tipo }));
  link.download = r.arquivo.nome;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}, true);

// Painel da demonstração: flutua no canto (o cabeçalho do sistema fica em cima) e recolhe num botão
// redondo. A escolha de ocultar fica salva no navegador. Fica fora de #app para não interferir nas telas.
const PERFIS = [
  ['Colaborador', 'ana.souza@empresa.com.br'], ['Gestor', 'rafael.torres@empresa.com.br'], ['RH', 'marina.costa@empresa.com.br'],
  ['Diretoria', 'helena.martins@empresa.com.br'], ['Administração', 'sergio.dias@empresa.com.br']
];
function preencher(email) {
  location.hash = '#entrar';
  const tentar = (n = 0) => {
    const e = document.querySelector('input[type="email"]'), s = document.querySelector('input[type="password"]');
    if (!e || !s) return n < 20 && setTimeout(() => tentar(n + 1), 100);
    for (const [campo, valor] of [[e, email], [s, SENHA_DEV]]) { campo.value = valor; campo.dispatchEvent(new Event('input', { bubbles: true })); }
    e.focus();
  };
  tentar();
}
// Troca direta de perfil com a sessão aberta: sai e entra na API simulada (os dados em memória
// continuam) e avisa a aplicação pelo mesmo evento que ela já trata para sessão encerrada.
// A aplicação então relê a sessão, encontra o novo perfil e abre a primeira tela dele.
async function trocarPara(email) {
  const base = new URL(`${BASE}/`, location.href);
  const csrf = { 'x-requested-with': 'fetch' };
  await responder(new URL('auth/logout', base), 'POST', csrf, '{}');
  const r = await responder(new URL('auth/login', base), 'POST', csrf, JSON.stringify({ email, senha: SENHA_DEV }));
  if (r.status !== 200) return preencher(email);
  window.dispatchEvent(new CustomEvent('sessao-expirada'));
  try { sessionStorage.removeItem('aviso-entrada'); } catch { /* armazenamento indisponível */ }
}

const SVG = 'http://www.w3.org/2000/svg';
const el = (tag, atributos = {}, ...filhos) => {
  const n = tag.startsWith('svg:') ? document.createElementNS(SVG, tag.slice(4)) : document.createElement(tag);
  for (const [k, v] of Object.entries(atributos)) n.setAttribute(k, v);
  n.append(...filhos);
  return n;
};
// Frasco de laboratório: ambiente de teste, dados simulados.
const icone = () => el('svg:svg', { viewBox: '0 0 24 24', width: '20', height: '20', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' },
  el('svg:path', { d: 'M9.5 3v6.2L4.6 18.4A1.8 1.8 0 0 0 6.2 21h11.6a1.8 1.8 0 0 0 1.6-2.6L14.5 9.2V3' }),
  el('svg:path', { d: 'M8 3h8' }), el('svg:path', { d: 'M7 15.5h10' }),
  el('svg:circle', { cx: '10.5', cy: '18', r: '.6', fill: 'currentColor', stroke: 'none' }), el('svg:circle', { cx: '14', cy: '17.4', r: '.6', fill: 'currentColor', stroke: 'none' }));

const CHAVE = 'demo-painel-recolhido';
const recolhido = () => { try { return localStorage.getItem(CHAVE) === '1'; } catch { return false; } };
const lembrar = v => { try { localStorage.setItem(CHAVE, v ? '1' : '0'); } catch { /* navegação privada: só não lembra */ } };

const fechar = el('button', { type: 'button', class: 'demo-fechar', 'aria-label': 'Recolher o painel da demonstração' }, 'Ocultar ✕');
const texto = el('p', {});
const rotuloPerfis = el('p', { class: 'demo-rotulo' });
const botoes = PERFIS.map(([p, e]) => { const b = el('button', { type: 'button' }, p); b.dataset.email = e; return b; });
const painel = el('aside', { class: 'demo-painel', 'aria-label': 'Demonstração', id: 'demo-painel' },
  el('div', { class: 'demo-painel-topo' }, el('strong', {}, el('span', { class: 'demo-marca', 'aria-hidden': 'true' }, icone()), 'Demonstração'), fechar),
  texto, rotuloPerfis,
  el('div', { class: 'demo-perfis', role: 'group', 'aria-label': 'Perfis' }, ...botoes),
  el('p', { class: 'demo-senha' }, 'Senha de todos os perfis: ', el('code', {}, SENHA_DEV)));
const abrir = el('button', { type: 'button', class: 'demo-botao', 'aria-controls': 'demo-painel', 'aria-expanded': 'false', 'aria-label': 'Abrir o painel da demonstração', title: 'Demonstração' },
  icone(), el('span', { class: 'demo-botao-texto', 'aria-hidden': 'true' }, 'demo'));

function atualizarPerfis() {
  const logado = Boolean(emailAtual);
  texto.textContent = logado
    ? 'Dados fictícios e API simulada no navegador. Trocar de perfil mantém o que você fez; recarregar a página volta ao início.'
    : 'Dados fictícios e API simulada no navegador. Nada é gravado: recarregar a página volta ao início.';
  rotuloPerfis.textContent = logado ? 'Trocar para:' : 'Entrar como:';
  for (const b of botoes) {
    const atual = b.dataset.email === emailAtual;
    b.setAttribute('aria-pressed', String(atual));
    b.disabled = atual;
  }
}
function mostrar(aberto, focar = false) {
  painel.hidden = !aberto; abrir.hidden = aberto;
  abrir.setAttribute('aria-expanded', String(aberto));
  if (focar) (aberto ? fechar : abrir).focus();
}
fechar.addEventListener('click', () => { lembrar(true); mostrar(false, true); });
abrir.addEventListener('click', () => { lembrar(false); mostrar(true, true); });
painel.addEventListener('keydown', ev => { if (ev.key === 'Escape') { lembrar(true); mostrar(false, true); } });
painel.addEventListener('click', ev => {
  const b = ev.target.closest('button[data-email]');
  if (!b || b.disabled) return;
  if (emailAtual) { mostrar(false); trocarPara(b.dataset.email); } else preencher(b.dataset.email);
});
document.body.append(painel, abrir);
// Aberto na tela de entrada (onde estão os atalhos de login), salvo se a pessoa o ocultou;
// nas demais telas começa recolhido no botão, para não cobrir o conteúdo.
const naEntrada = () => /^#?(entrar)?$/.test(location.hash);
const atualizar = () => mostrar(naEntrada() && !recolhido());
window.addEventListener('hashchange', atualizar);
window.addEventListener('demo-sessao', atualizarPerfis);
atualizarPerfis(); atualizar();
