const test=require('node:test');const assert=require('node:assert/strict');
const {montar,TODOS}=require('../src/services/PainelFront');
const agora=new Date('2026-12-29T15:00:00Z'); // terça, semana ISO 53 de 2026 (segunda 28/12)
const semana=(inicio,extra={})=>({semana_inicio:inicio,respondeu:true,humor:4,carga:'Normal',progresso_percentual:null,origem_progresso:null,...extra});
const team={pessoas:[
  {usuario_id:'a',semanas:[semana('2026-12-28',{humor:2,carga:'Pesada',progresso_percentual:'40',origem_progresso:'autorrelato'}),semana('2026-12-21',{humor:3})],carga_pesada_recorrente:{ocorrencias:1,janela_semanas:8}},
  {usuario_id:'b',semanas:[],carga_pesada_recorrente:{ocorrencias:0,janela_semanas:8}}]};
const pessoas=[{usuario_id:'a',nome:'Ana Souza',departamento:'Operações'},{usuario_id:'b',nome:'Bruno Lima',departamento:'Comercial'}];

test('painel do front: totais, humor em 4 semanas e origem do progresso',()=>{
  const d=montar({team,pessoas,alertas:[{id:'x',colaborador_id:'a',tipo:'humor_meta_atrasada'}],rh:false,agora,janelaAberta:true});
  assert.equal(d.semana,53); assert.equal(d.periodo,'28/12 a 01/01');
  assert.deepEqual(d.respondentes,{responderam:1,total:2});
  assert.equal(d.humorMedio,'2'); assert.equal(d.humorAnterior,'3'); assert.equal(d.cargaPesada,1); assert.equal(d.alertasAbertos,1);
  const ana=d.equipe.find(p=>p.nome==='Ana Souza');
  assert.deepEqual(ana.humor,[null,null,3,2]);
  assert.equal(ana.progresso,40); assert.equal(ana.origem,'Informado pelo colaborador');
  assert.equal(ana.alerta,'Humor baixo e meta atrasada'); assert.equal(ana.alertaId,'x');
  const bruno=d.equipe.find(p=>p.nome==='Bruno Lima');
  assert.equal(bruno.progresso,null); assert.equal(bruno.carga,'Sem resposta');
});
test('painel do front: RH filtra por departamento conhecido e ignora escopo inventado',()=>{
  const d=montar({team,pessoas,alertas:[],rh:true,escopo:'Comercial',agora,janelaAberta:true});
  assert.deepEqual(d.escopos,[TODOS,'Comercial','Operações']);
  assert.deepEqual(d.equipe.map(p=>p.nome),['Bruno Lima']);
  assert.equal(montar({team,pessoas,alertas:[],rh:true,escopo:'Qualquer',agora,janelaAberta:true}).equipe.length,2);
});
