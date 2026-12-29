// Dados de DESENVOLVIMENTO para testar o front contra a API real (pessoas, perfis, lotação e equipe).
// Mesmas pessoas e e-mails do servidor fictício do front (app/front/dev/api-ficticia.mjs).
// Recusa rodar com NODE_ENV=production. Idempotente: pode rodar de novo sem duplicar.
//
//   SEED_SENHA="uma-senha-local" npm run db:seed-dev
require('dotenv').config();
const { createPool } = require('../src/config/database');
const { PasswordHasher } = require('../src/services/PasswordHasher');

const PESSOAS = [
  // email, nome, departamento, cargo, perfis além de Colaborador, gestor (email)
  ['ana.souza@empresa.com.br', 'Ana Souza', 'Operações', 'Analista de operações', [], 'rafael.torres@empresa.com.br'],
  ['bruno.lima@empresa.com.br', 'Bruno Lima', 'Operações', 'Analista de operações', [], 'rafael.torres@empresa.com.br'],
  ['diego.rocha@empresa.com.br', 'Diego Rocha', 'Operações', 'Assistente', [], 'rafael.torres@empresa.com.br'],
  ['rafael.torres@empresa.com.br', 'Rafael Torres', 'Operações', 'Coordenador', ['Gestor'], 'helena.martins@empresa.com.br'],
  ['marina.costa@empresa.com.br', 'Marina Costa', 'Pessoas', 'Analista de RH', ['RH'], 'helena.martins@empresa.com.br'],
  ['helena.martins@empresa.com.br', 'Helena Martins', 'Diretoria', 'Diretora', ['Diretoria'], null],
  ['sergio.dias@empresa.com.br', 'Sérgio Dias', 'TI', 'Administrador', ['Administracao'], 'helena.martins@empresa.com.br']
];

async function main() {
  if (process.env.NODE_ENV === 'production') throw Error('seed-dev não roda em produção');
  const senha = process.env.SEED_SENHA;
  if (!senha || senha.length < 8) throw Error('defina SEED_SENHA com 8 caracteres ou mais');
  const pool = createPool();
  const hash = await new PasswordHasher().hash(senha);
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const id = {};
    for (const [i, [email, nome, dep, cargo]] of PESSOAS.entries()) {
      const u = await c.query(`INSERT INTO usuario (login, senha_hash, acompanhamento_inicio) VALUES ($1, $2, CURRENT_DATE - 120)
        ON CONFLICT (login) DO UPDATE SET senha_hash = EXCLUDED.senha_hash, ativo = true RETURNING id`, [email, hash]);
      id[email] = u.rows[0].id;
      await c.query(`INSERT INTO cadastro_pessoa (usuario_id, nome, matricula, admissao, contrato) VALUES ($1, $2, $3, DATE '2024-03-01', 'CLT')
        ON CONFLICT (usuario_id) DO UPDATE SET nome = EXCLUDED.nome`, [id[email], nome, String(4801 + i)]);
      await c.query('INSERT INTO departamento (nome) VALUES ($1) ON CONFLICT (nome) DO NOTHING', [dep]);
      await c.query('INSERT INTO cargo (nome) VALUES ($1) ON CONFLICT (nome) DO NOTHING', [cargo]);
    }
    for (const [email, , dep, cargo, perfis, gestor] of PESSOAS) {
      const u = id[email];
      for (const p of ['Colaborador', ...perfis]) {
        await c.query(`INSERT INTO atribuicao_perfil (usuario_id, perfil, inicio_em) SELECT $1, $2, now() - interval '120 days'
          WHERE NOT EXISTS (SELECT 1 FROM atribuicao_perfil WHERE usuario_id = $1 AND perfil = $2 AND fim_em IS NULL)`, [u, p]);
      }
      await c.query(`INSERT INTO lotacao (usuario_id, departamento_id, cargo_id, gestor_id, inicio)
        SELECT $1, (SELECT id FROM departamento WHERE nome = $2), (SELECT id FROM cargo WHERE nome = $3), $4, CURRENT_DATE - 120
        WHERE NOT EXISTS (SELECT 1 FROM lotacao WHERE usuario_id = $1 AND fim IS NULL)`, [u, dep, cargo, gestor ? id[gestor] : null]);
      if (gestor) {
        await c.query(`INSERT INTO vinculo_gestor (gestor_id, colaborador_id, inicio_em) SELECT $1, $2, now() - interval '120 days'
          WHERE NOT EXISTS (SELECT 1 FROM vinculo_gestor WHERE gestor_id = $1 AND colaborador_id = $2 AND fim_em IS NULL)`, [id[gestor], u]);
      }
    }
    await c.query('COMMIT');
    console.log(`Seed de desenvolvimento aplicado: ${PESSOAS.length} pessoas.`);
  } catch (e) {
    await c.query('ROLLBACK'); throw e;
  } finally {
    c.release(); await pool.end();
  }
}
main().catch(e => { console.error('Falha no seed:', e.message); process.exitCode = 1; });
