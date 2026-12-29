// Adaptador do painel para o formato da tela TL-06 do front (contrato em app/front/dev/api-ficticia.mjs).
// Não decide acesso: recebe o resultado de PainelService.team, que já autorizou e registrou no log.
const {weekForInstant,mondayOfIsoWeek}=require('./IsoWeek');

const ALERTA={humor_meta_atrasada:'Humor baixo e meta atrasada',meta_vencida:'Meta vencida',meta_em_risco:'Meta em risco',sem_checkin:'Sem resposta há 3 semanas'};
const ORIGEM={validado:'Validado pelo gestor',misto:'Validado em parte pelo gestor',autorrelato:'Informado pelo colaborador'};
const TODOS='Todos os departamentos';

const ddmm=iso=>`${iso.slice(8,10)}/${iso.slice(5,7)}`;
const addDays=(iso,n)=>{const d=new Date(`${iso}T00:00:00Z`);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const media=xs=>xs.length?Math.round(xs.reduce((s,x)=>s+x,0)/xs.length*10)/10:null;
const decimal=x=>x==null?'—':String(x).replace('.',',');

// Segundas das últimas n semanas, da mais antiga para a atual.
function segundas(atual,n){return Array.from({length:n},(_,i)=>addDays(atual,-7*(n-1-i)));}

function montar({team,pessoas,alertas,escopo,rh,agora=new Date(),janelaAberta}){
  const w=weekForInstant(agora);
  const atual=mondayOfIsoWeek(w.year,w.week);
  const porId=new Map(pessoas.map(p=>[p.usuario_id,p]));
  const departamentos=[...new Set(pessoas.map(p=>p.departamento).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const escopos=rh?[TODOS,...departamentos]:[`Minha equipe${departamentos.length===1?` · ${departamentos[0]}`:''}`];
  const filtro=rh&&escopo&&escopo!==TODOS&&departamentos.includes(escopo)?escopo:null;
  const quatro=segundas(atual,4), seis=segundas(atual,6);

  const linhas=team.pessoas.map(p=>{
    const info=porId.get(p.usuario_id)||{};
    const porSemana=new Map(p.semanas.map(s=>[s.semana_inicio,s]));
    const ultima=porSemana.get(atual);
    const comProgresso=p.semanas.find(s=>s.progresso_percentual!=null); // semanas vêm da mais recente para a mais antiga
    const alerta=alertas.find(a=>a.colaborador_id===p.usuario_id);
    const rec=p.carga_pesada_recorrente;
    return {id:p.usuario_id,departamento:info.departamento||'—',nome:info.nome||'—',
      humor:quatro.map(m=>porSemana.get(m)?.humor??null),
      carga:ultima?.carga||'Sem resposta',
      cargaRecorrente:rec?`${rec.ocorrencias} de ${rec.janela_semanas} sem.`:null,
      progresso:comProgresso?Math.round(Number(comProgresso.progresso_percentual)):null,
      origem:comProgresso?ORIGEM[comProgresso.origem_progresso]||'Informado pelo colaborador':'Sem progresso informado',
      alerta:alerta?ALERTA[alerta.tipo]||'Alerta aberto':null,alertaId:alerta?.id||null,
      _semanas:porSemana};
  }).filter(l=>!filtro||l.departamento===filtro).sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));

  const daSemana=m=>linhas.map(l=>l._semanas.get(m)).filter(s=>s&&s.respondeu);
  const agoraResp=daSemana(atual), antes=daSemana(addDays(atual,-7));
  const progressoSemanal=seis.map(m=>{const v=linhas.map(l=>l._semanas.get(m)?.progresso_percentual).filter(x=>x!=null).map(Number);return {semana:weekForInstant(new Date(`${m}T15:00:00Z`)).week,progresso:v.length?Math.round(media(v)):null};});
  const comDado=progressoSemanal.filter(s=>s.progresso!=null);
  return {semana:w.week,periodo:`${ddmm(atual)} a ${ddmm(addDays(atual,4))}`,
    janela:janelaAberta?'janela aberta até sexta, 18:00':'janela encerrada',
    escopos,respondentes:{responderam:agoraResp.length,total:linhas.length},
    progressoSemanal:comDado.length?comDado:null,
    humorMedio:decimal(media(agoraResp.map(s=>Number(s.humor)).filter(Number.isFinite))),
    humorAnterior:decimal(media(antes.map(s=>Number(s.humor)).filter(Number.isFinite))),
    cargaPesada:agoraResp.filter(s=>s.carga==='Pesada').length,
    alertasAbertos:linhas.filter(l=>l.alertaId).length,
    equipe:linhas.map(({_semanas,...l})=>l)};
}
module.exports={montar,TODOS};
