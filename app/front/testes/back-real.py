"""Front contra o BACK-END REAL (app/back) com PostgreSQL, na mesma origem.

Não sobe servidores. Antes de rodar (passo a passo em app/back/README.md, "Teste ponta a ponta"):
  1. PostgreSQL com as 17 migrações aplicadas e `SEED_SENHA=senha-dev-123 npm run db:seed-dev`;
  2. a API: `PUBLIC_ORIGIN=http://127.0.0.1:8095 PORT=3300 npm start` (em app/back);
  3. o front repassando /api: `API_ALVO=http://127.0.0.1:3300 PORTA=8095 node dev/servidor.mjs` (em app/front).

    BASE=http://127.0.0.1:8095 CHROME_PATH=... python3 testes/back-real.py

Grava dados no banco (check-in, meta, pessoa, pergunta, perfil). Use um banco de teste.
Com AGREGAR="comando", roda a rotina do painel (npm run painel:refresh) antes de conferir o painel.
"""
import os, sys, json, time, pathlib, subprocess, urllib.request
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
from comum import navegador, entrar, ir, Resultado, SENHA

BASE = os.environ.get('BASE', 'http://127.0.0.1:8095')
SUFIXO = str(int(time.time()))[-6:]
r = Resultado()

def api(metodo, caminho, corpo=None, cabecalhos=None):
    h = {'Content-Type': 'application/json', **(cabecalhos or {})}
    req = urllib.request.Request(BASE + '/api' + caminho, method=metodo, headers=h, data=json.dumps(corpo).encode() if corpo is not None else None)
    try:
        with urllib.request.urlopen(req, timeout=10) as x: return x.status
    except urllib.error.HTTPError as e: return e.code

def h1(pg): return pg.locator('h1').first.text_content() or ''

with sync_playwright() as p:
    b = navegador(p)
    def novo():
        ctx = b.new_context(); pg = ctx.new_page(); erros = []
        # Respostas HTTP esperadas (401 antes do login, 404, 409) aparecem no console como "Failed to load resource"; só conta erro de script.
        pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and erros.append(m.text))
        pg.on('pageerror', lambda e: erros.append(str(e)))
        return pg, erros

    # Login e sessão
    pg, erros = novo()
    entrar(pg, BASE, 'colaborador', senha='senha-errada'); pg.wait_for_selector('[role=alert]')
    r.ok('login com senha errada mostra erro genérico', 'mensagem' not in pg.inner_text('[role=alert]').lower())
    entrar(pg, BASE, 'colaborador'); pg.wait_for_selector('nav')
    r.ok('login real abre o check-in do colaborador', h1(pg).startswith('Check-in da semana'), h1(pg))

    # Check-in gravado no PostgreSQL (numa segunda rodada a semana já foi enviada: edita)
    pg.locator('input[name=humor][value="4"]').check(force=True); pg.locator('input[name=carga][value="Pesada"]').check(force=True)
    r.ok('progresso das metas sem "undefined"', 'undefined' not in pg.inner_text('main'))
    pg.get_by_role('button', name='Atualizar check-in' if pg.get_by_role('button', name='Atualizar check-in').count() else 'Enviar check-in').click()
    pg.wait_for_selector('text=Check-in enviado', timeout=8000)
    r.ok('check-in enviado ao back-end', True)
    pg.reload(); pg.wait_for_selector('h1'); ir(pg, 'checkin', 900)
    r.ok('check-in salvo continua após recarregar', pg.locator('input[name=humor][value="4"]').is_checked())
    ir(pg, 'historico', 900)
    r.ok('histórico lista a semana enviada', 'Pesada' in pg.inner_text('main'), pg.inner_text('main')[:200])
    ir(pg, 'painel', 900)
    r.ok('colaborador no painel recebe 404 (TL-17)', 'não encontrad' in h1(pg).lower() or 'não encontrad' in pg.inner_text('main').lower(), h1(pg))
    r.ok('colaborador sem erros de console', not erros, erros[:2])

    if os.environ.get('AGREGAR'):
        subprocess.run(os.environ['AGREGAR'], shell=True, check=True, stdout=subprocess.DEVNULL)

    # Gestor: painel e meta
    pg, erros = novo(); entrar(pg, BASE, 'gestor'); pg.wait_for_selector('nav'); ir(pg, 'painel', 1200)
    txt = pg.inner_text('main')
    r.ok('painel do gestor lista a equipe real', all(n in txt for n in ['Ana Souza', 'Bruno Lima', 'Diego Rocha']), txt[:300])
    r.ok('painel não mostra pessoa fora da equipe', 'Marina Costa' not in txt)
    if os.environ.get('AGREGAR'):
        r.ok('painel mostra o check-in agregado (1 de 3)', '1 de 3' in txt, txt[:300])
    ir(pg, 'metas-nova', 900); pg.wait_for_selector('form')
    pg.get_by_label('Título da meta').fill(f'Meta real {SUFIXO}'); pg.get_by_label('Responsável').select_option(label='Ana Souza')
    pg.get_by_label('Indicador de acompanhamento').fill('Contratos revisados')
    pg.get_by_label('Data de início').fill('2026-12-28'); pg.get_by_label('Prazo').fill('2027-03-31')
    pg.get_by_role('button', name='Salvar meta').click(); pg.wait_for_timeout(1500)
    r.ok('meta salva no back-end', 'Meta salva' in pg.inner_text('main'), pg.inner_text('main')[:300])
    ir(pg, 'metas', 900)
    r.ok('meta aparece na lista da equipe', f'Meta real {SUFIXO}' in pg.inner_text('main'))
    r.ok('gestor sem erros de console', not erros, erros[:2])

    # RH: cadastro, formulário e parâmetros
    pg, erros = novo(); entrar(pg, BASE, 'rh'); pg.wait_for_selector('nav'); ir(pg, 'cadastro', 900)
    pg.get_by_label('Matrícula').fill(f'T{SUFIXO}'); pg.get_by_label('Nome completo').fill(f'Pessoa Teste {SUFIXO}')
    pg.get_by_label('E-mail corporativo').fill(f'teste.{SUFIXO}@empresa.com.br')
    pg.get_by_label('Cargo').select_option(index=1); pg.get_by_label('Departamento').select_option(index=1); pg.get_by_label('Data de admissão').fill('2026-12-01')
    pg.get_by_role('button', name='Salvar cadastro').click(); pg.wait_for_timeout(1500)
    r.ok('RH cadastra pessoa no back-end', 'Pessoa cadastrada' in pg.inner_text('main'), pg.inner_text('main')[:300])
    pg.get_by_label('Matrícula').fill(f'U{SUFIXO}'); pg.get_by_label('Nome completo').fill('Duplicada')
    pg.get_by_label('E-mail corporativo').fill('ana.souza@empresa.com.br')
    pg.get_by_label('Cargo').select_option(index=1); pg.get_by_label('Departamento').select_option(index=1); pg.get_by_label('Data de admissão').fill('2026-12-01')
    pg.get_by_role('button', name='Salvar cadastro').click(); pg.wait_for_timeout(1500)
    r.ok('e-mail duplicado é recusado (409) com erro no campo', 'Este e-mail já está cadastrado' in pg.inner_text('main') and 'Pessoa cadastrada' not in pg.inner_text('main'))
    ir(pg, 'formulario', 900)
    pg.get_by_label('Texto da pergunta').fill(f'Pergunta real {SUFIXO}?'); pg.get_by_role('button', name='Adicionar pergunta').click(); pg.wait_for_timeout(1500)
    r.ok('RH adiciona pergunta ao formulário', f'Pergunta real {SUFIXO}?' in pg.inner_text('main'), pg.inner_text('main')[:300])
    ir(pg, 'parametros', 900); pg.get_by_role('button', name='Salvar parâmetros').click(); pg.wait_for_timeout(1500)
    r.ok('RH salva parâmetros', 'Parâmetros salvos' in pg.inner_text('main'), pg.inner_text('main')[:300])
    r.ok('RH sem erros de console', not erros, erros[:2])

    # Administração: perfis e log
    pg, erros = novo(); entrar(pg, BASE, 'administracao'); pg.wait_for_selector('nav'); ir(pg, 'perfis', 900)
    caixa = pg.get_by_label('RH: Diego Rocha')
    marcado = caixa.is_checked(); caixa.click()
    dialogo = pg.get_by_role('dialog')
    dialogo.get_by_role('button', name='Remover' if marcado else 'Atribuir').click()
    pg.wait_for_timeout(1500)
    r.ok('Administração altera perfil', 'Perfil alterado' in pg.inner_text('main'), pg.inner_text('main')[:300])
    ir(pg, 'log', 900)
    r.ok('log de acesso mostra registros', pg.locator('table tbody tr').count() > 0)
    r.ok('Administração sem erros de console', not erros, erros[:2])

    # Diretoria: só agregados
    pg, erros = novo(); entrar(pg, BASE, 'diretoria'); pg.wait_for_selector('nav')
    r.ok('Diretoria abre indicadores agregados', 'Indicadores' in h1(pg), h1(pg))
    ir(pg, 'cadastro', 900)
    r.ok('Diretoria no cadastro recebe 404 (TL-17)', 'não encontrad' in pg.inner_text('main').lower(), h1(pg))

# Proteções do servidor (sem navegador)
r.ok('escrita sem X-Requested-With é recusada (403)', api('POST', '/auth/login', {'email': 'ana.souza@empresa.com.br', 'senha': SENHA}) == 403)
r.ok('rota protegida sem sessão responde 401', api('GET', '/painel') == 401)
sys.exit(1 if r.fim() else 0)
