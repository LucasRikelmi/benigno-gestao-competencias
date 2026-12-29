#!/usr/bin/env node
// Gera a demonstração estática (GitHub Pages): build normal (build.mjs) + API fictícia no navegador.
//
//   DEMO_DIST=<diretório vazio fora de app/front> node demo/build-demo.mjs
//
// A saída de produção (build.mjs sozinho) não recebe nada de demo/ nem de dev/.
import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const front = resolve(aqui, '..');
const destino = resolve(process.env.DEMO_DIST || '');
if (!process.env.DEMO_DIST) { console.error('Defina DEMO_DIST (diretório vazio fora de app/front).'); process.exit(1); }
if (existsSync(destino) && readdirSync(destino).length) { console.error(`DEMO_DIST não está vazio: ${destino}`); process.exit(1); }

execFileSync(process.execPath, [join(front, 'build.mjs')], { stdio: 'inherit', env: { ...process.env, FRONT_DIST: destino } });

copyFileSync(join(front, 'dev', 'api-ficticia.mjs'), join(destino, 'api-ficticia.mjs'));
copyFileSync(join(aqui, 'api-demo.js'), join(destino, 'api-demo.js'));
copyFileSync(join(aqui, 'demo.css'), join(destino, 'demo.css'));

// api-demo.js precisa rodar antes de js/app.js: módulos executam na ordem do documento.
const indice = join(destino, 'index.html');
let html = readFileSync(indice, 'utf8');
const app = '<script type="module" src="js/app.js"></script>';
if (!html.includes(app)) { console.error('index.html mudou: não achei o script de js/app.js.'); process.exit(1); }
html = html
  .replace(app, `<script type="module" src="api-demo.js"></script>\n  ${app}`)
  .replace('<link rel="stylesheet" href="css/styles.css">', '<link rel="stylesheet" href="css/styles.css">\n  <link rel="stylesheet" href="demo.css">')
  .replace('<title>', '<meta name="robots" content="noindex">\n  <title>Demonstração · ');
writeFileSync(indice, html);
writeFileSync(join(destino, '.nojekyll'), '');
console.log(`Demonstração gerada em ${destino}`);
