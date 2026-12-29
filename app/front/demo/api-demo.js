// DEMONSTRAÇÃO ESTÁTICA (GitHub Pages). Não vai para o build de produção (build.mjs exclui demo/).
// Responde às chamadas de js/api.js no próprio navegador, com a mesma API fictícia de dev/servidor.mjs.
// O cliente (js/) é o mesmo de produção: nada nele sabe que está em demonstração.
// Limitações: os dados ficam em memória e voltam ao inicial ao recarregar a página; a sessão
// não usa cookie HttpOnly (fica numa variável desta página), porque não há servidor.
import { criarApiFicticia, SENHA_DEV } from './api-ficticia.mjs';

const BASE = (window.APP_CONFIG || {}).API_BASE || '/api';
const API = criarApiFicticia({ janelaAberta: new URLSearchParams(location.search).get('janela') !== 'encerrada' });
let token; // equivale ao cookie de sessão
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
  if (r.token !== undefined) token = r.token || undefined;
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

// Faixa de aviso com os acessos de demonstração. Fica fora de #app para não interferir nas telas.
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
const faixa = document.createElement('aside');
faixa.className = 'demo-faixa';
faixa.setAttribute('aria-label', 'Demonstração');
faixa.innerHTML = '<p><strong>Demonstração</strong> com dados fictícios e API simulada no navegador. Nada é gravado; recarregar a página volta ao início. Para trocar de perfil, use Sair.</p>'
  + `<p class="demo-perfis">Entrar como: ${PERFIS.map(([p, e]) => `<button type="button" data-email="${e}">${p}</button>`).join(' ')} · senha <code>${SENHA_DEV}</code></p>`;
// Os atalhos de login só aparecem na tela de entrada; nas demais a faixa fica em uma linha.
const atualizarFaixa = () => faixa.classList.toggle('demo-faixa-compacta', !/^#?(entrar)?$/.test(location.hash));
window.addEventListener('hashchange', atualizarFaixa); atualizarFaixa();
faixa.addEventListener('click', ev => { const b = ev.target.closest('button[data-email]'); if (b) preencher(b.dataset.email); });
const pular = document.querySelector('.skip-link');
if (pular) pular.after(faixa); else document.body.prepend(faixa);
