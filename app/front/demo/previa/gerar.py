"""Gera demo/previa/previa.png (prévia do link, 1200x630).

Precisa da demonstração no ar localmente:
    DEMO_DIST=/tmp/site node demo/build-demo.mjs && python3 -m http.server 8097 --directory /tmp/site
    CHROME_PATH=/usr/bin/google-chrome python3 demo/previa/gerar.py
"""
import os, pathlib
from playwright.sync_api import sync_playwright
AQUI = pathlib.Path(__file__).resolve().parent
BASE = os.environ.get('BASE', 'http://127.0.0.1:8097')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME_PATH'), args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1280, 'height': 800}, device_scale_factor=2, reduced_motion='reduce')
    pg.goto(BASE + '/#entrar'); pg.wait_for_selector('button[data-email^=rafael]')
    pg.click('button[data-email^=rafael]'); pg.wait_for_timeout(300); pg.get_by_role('button', name='Entrar').click()
    pg.wait_for_selector('.tabela'); pg.wait_for_timeout(1000)
    pg.evaluate("document.querySelectorAll('.demo-botao,.demo-painel').forEach(e => e.hidden = true)")
    pg.screenshot(path=str(AQUI / 'painel.png'))
    og = b.new_page(viewport={'width': 1200, 'height': 630}, device_scale_factor=1)
    og.goto((AQUI / 'previa.html').as_uri()); og.wait_for_timeout(300)
    og.screenshot(path=str(AQUI / 'previa.png'))
    (AQUI / 'painel.png').unlink()
    b.close()
