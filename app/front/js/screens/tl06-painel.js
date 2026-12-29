// TL-06 Painel da equipe (gestor) / Painel da empresa (RH)
import { h, tabela, cartaoMini, selo, campo } from '../dom.js';
import { api } from '../api.js';
import { barraProgresso } from '../componentes/barra-progresso.js';

// Humor das 4 semanas: texto (com "—" para sem resposta); valores até 2 em destaque, sem depender só da cor.
const humorSeq = (humor, nome) => h('span', { class: 'humor-seq', 'aria-label': `Humor de ${nome}, da mais antiga para a atual: ${humor.map(x => x ?? 'sem resposta').join(', ')}` },
  humor.flatMap((x, i) => [i ? ' · ' : '', x != null && x <= 2 ? h('strong', { class: 'humor-baixo' }, String(x)) : (x ?? '—')]));

// Progresso médio por semana (barras horizontais; o número à direita é a versão textual).
function graficoSemanal(semanas) {
  return h('section', { class: 'cartao', 'aria-labelledby': 'graf-t' },
    h('h2', { id: 'graf-t' }, 'Progresso médio da equipe por semana (%)'),
    h('ul', { class: 'grafico-barras' }, semanas.map(s => h('li', null,
      h('span', null, `Sem. ${s.semana}`),
      barraProgresso(s.progresso, `Semana ${s.semana}: ${s.progresso}%`).firstChild,
      h('span', { class: 'valor' }, `${s.progresso}%`)))),
    h('p', { class: 'nota' }, 'Usa o progresso validado quando existe; senão, o informado pelo colaborador.'));
}

export async function telaPainel(ctx) {
  const d = await api.painel(ctx.params.escopo);
  const rh = ctx.sessao.perfil === 'rh';
  const escopo = campo({ rotulo: 'Escopo', nome: 'escopo', valor: ctx.params.escopo || d.escopos[0], opcoes: d.escopos.map(e => ({ valor: e, texto: e })), marca: false });
  escopo.querySelector('select').addEventListener('change', ev => ctx.navegar(`painel?escopo=${encodeURIComponent(ev.target.value)}`));
  return h('section', null,
    h('div', { class: 'cabecalho-acao' },
      h('div', null, h('h1', null, rh ? 'Painel da empresa' : 'Painel da minha equipe'), h('p', { class: 'sub' }, `Semana ${d.semana} · ${d.periodo} · ${d.janela}`)),
      h('div', null, escopo)),
    h('ul', { class: 'resumo-cartoes' },
      cartaoMini('Responderam na semana', `${d.respondentes.responderam} de ${d.respondentes.total}`, `${d.respondentes.total - d.respondentes.responderam} ainda sem resposta`),
      cartaoMini('Humor médio', d.humorMedio, `escala de 1 a 5 · semana anterior ${d.humorAnterior}`),
      cartaoMini('Carga pesada', String(d.cargaPesada), 'pessoas nesta semana'),
      cartaoMini('Alertas abertos', String(d.alertasAbertos), 'aguardando ação do gestor')),
    h('section', { class: 'cartao', 'aria-labelledby': 'pessoas-t' },
      h('div', { class: 'secao-titulo' }, h('h2', { id: 'pessoas-t' }, rh ? 'Pessoas' : 'Pessoas da equipe'),
        h('p', null, 'Humor das últimas 4 semanas, da mais antiga para a atual. "—" = sem resposta.')),
      tabela({
        legenda: 'Pessoas da equipe',
        colunas: [
          { rotulo: 'Pessoa', celula: p => p.nome },
          { rotulo: 'Humor (4 sem.)', celula: p => humorSeq(p.humor, p.nome) },
          { rotulo: 'Carga atual', celula: p => p.carga },
          { rotulo: 'Carga pesada recorrente', celula: p => p.cargaRecorrente || '—' },
          { rotulo: 'Progresso das metas', celula: p => p.progresso == null ? h('span', { class: 'ajuda' }, p.origem) : h('div', { class: 'barra-origem' }, barraProgresso(p.progresso, `Progresso de ${p.nome}`), selo(p.origem, p.origem.startsWith('Validado') ? 'ok' : 'neutro')) },
          { rotulo: 'Alerta', celula: p => p.alerta ? selo(p.alerta, 'aviso', '⚠') : 'Nenhum' },
          { rotulo: 'Ações', celula: p => [
            p.alertaId && h('a', { class: 'btn btn-alerta', href: `#alerta?id=${p.alertaId}`, 'aria-label': `Ver alerta de ${p.nome}` }, h('span', { 'aria-hidden': 'true' }, '⚠'), 'Ver alerta'),
            !rh && p.origem.startsWith('Informado') && h('a', { class: 'btn btn-secundario', href: '#metas', 'aria-label': `Validar progresso de ${p.nome}` }, h('span', { 'aria-hidden': 'true' }, '✓'), 'Validar')] }
        ],
        linhas: d.equipe
      })),
    d.progressoSemanal && graficoSemanal(d.progressoSemanal),
    h('p', { class: 'nota' }, 'A abertura deste painel registra no log a consulta a dados de terceiros. Outra equipe não aparece nem por URL direta: a resposta é 404.'));
}
