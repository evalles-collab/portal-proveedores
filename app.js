{
const DATA={docs:[],rates:{}};
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=(n,d=2)=>Number(n||0).toLocaleString('es-VE',{minimumFractionDigits:d,maximumFractionDigits:d});
const money=n=>'USD '+nf(n);
const r4=v=>Math.round(+v*1e4)/1e4;
const bs=n=>'Bs. '+nf(n);
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>ymd(new Date());
const addDays=(n,from)=>{const d=from?new Date(from+'T12:00'):new Date();d.setDate(d.getDate()+n);return ymd(d)};
const fd=s=>s?String(s).slice(0,10).split('-').reverse().join('/'):'';
const dleft=f=>Math.round((new Date(f+'T12:00')-new Date(today()+'T12:00'))/864e5);
const days=(a,b)=>Math.max(0,Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5));
const num=t=>{const v=parseFloat(String(t).replace(',','.').replace('+',''));return isNaN(v)?null:v};
const fmtN=n=>n==null||n===''?'—':Number(n).toLocaleString('es-VE',{maximumFractionDigits:1});
const nextId=p=>p+'-'+(Date.now().toString(36)+Math.random().toString(36).slice(2,5)).toUpperCase().slice(-7);
const pill=(t,c)=>`<span class="pill ${c}">${esc(t)}</span>`;
let RK=[];
function rateOn(d){let r=null;for(const k of RK){if(k<=d)r={d:k,v:DATA.rates[k]};else break}return r}

let S={role:'prov',prov:'',tab:'inicio',incF:'activas',expF:'con',q:'',fc:'',fe:'',fs:'',so:'',aq:'',af:'',provs:[],recs:[],rels:[],sols:[],nds:[],cas:[],mins:[],pags:[],kf:'pend',fk:'',incs:[],cfg:{razon:'GRUPO NUEVE ONCE, C.A.',rif:'',cc:'',firma:'Cuentas por pagar · Grupo Nueve Once'}};
const P=id=>S.provs.find(p=>p.id===id);
/* ---------- Conexión con Supabase ---------- */
const TBL={provs:'proveedores',recs:'recaudos',rels:'relaciones',sols:'solicitudes',nds:'notas_debito',incs:'incidencias',cas:'casos',mins:'minutas',pags:'pagos'};
const idOf=(k,x)=>k==='recs'?x.uid:x.id,provOf=(k,x)=>k==='provs'?x.id:x.prov;
let SB=null,ME=null,SESSION=null,synced={},catSynced='',syncing=false,pending=false,UP={},MP='';
const authH=()=>({'Content-Type':'application/json',Authorization:'Bearer '+(SESSION&&SESSION.access_token)});
async function fnSb(name,body){const {data,error}=await SB.functions.invoke(name,{body});if(error){let msg=error.message;const st=error.context&&error.context.status;try{const j=await error.context.json();msg=j.error||msg}catch(_){if(st===546||st===504)msg='el servicio tardó demasiado en responder; intenta de nuevo';else if(st)msg='error '+st+' del servicio'}throw new Error(msg)}return data}
/* Todas las funciones del portal corren en Supabase (Edge Functions). */
async function fn(name,body){return fnSb(name,body)}
function screen(id){['loading','login','recovery','noaccess','app'].forEach(s=>{const el=document.getElementById('s-'+s);if(el)el.hidden=s!==id})}
async function boot(){screen('loading');
 try{const cfg=window.PORTAL_CFG||{};if(!cfg.url||!cfg.anon)throw new Error('Falta config.js');SB=supabase.createClient(cfg.url,cfg.anon)}
 catch(e){$('#loadmsg').textContent='No se pudo conectar: '+e.message;return}
 SB.auth.onAuthStateChange((ev,s)=>{SESSION=s;if(ev==='PASSWORD_RECOVERY')screen('recovery');if(ev==='SIGNED_OUT'){ME=null;screen('login')}});
 const {data:{session}}=await SB.auth.getSession();SESSION=session;if(/type=recovery/.test(location.hash))return screen('recovery');if(!session)return screen('login');await start()}
async function start(){screen('loading');$('#loadmsg').textContent='Cargando tus datos…';
 try{const {data:per,error}=await SB.from('perfiles').select('*').eq('user_id',SESSION.user.id).maybeSingle();if(error)throw error;
  if(!per){$('#noaccess-mail').textContent=SESSION.user.email;return screen('noaccess')}
  ME={...per,email:SESSION.user.email};await loadAll();
  if(ME.rol==='proveedor'){S.role='prov';S.prov=ME.prov_id}else{S.role='emp';S.tab='res';if(!P(S.prov))S.prov=([...S.provs].sort((a,b)=>a.name.localeCompare(b.name))[0]||{}).id}
  document.body.dataset.rol=ME.rol;$('#me').textContent=ME.nombre||ME.email;screen('app');render()}
 catch(e){$('#loadmsg').textContent='No se pudieron cargar los datos: '+(e.message||e)}}
async function fetchAll(t){let out=[],from=0;for(;;){const {data,error}=await SB.from(t).select('id,data').range(from,from+999);if(error)throw error;out=out.concat(data);if(data.length<1000)break;from+=1000}return out}
async function loadAll(){const res=await Promise.all(Object.entries(TBL).map(async([k,t])=>[k,await fetchAll(t)]));synced={};
 for(const [k,rows] of res){S[k]=rows.map(r=>{const d=r.data||{};if(k==='recs'&&!d.uid)d.uid=r.id;if(k==='provs'){d.evals=d.evals||[];d.sem=d.sem||[]}if(k==='rels')d.casos=d.casos||[];return d});synced[k]=Object.fromEntries(rows.map((r,i)=>[r.id,JSON.stringify(S[k][i])]))}
 const {data:cat,error}=await SB.from('catalogo').select('*').not('id','in','(mapave,parroquias)');if(error)throw error;
 for(const c of cat||[]){if(c.id==='docs')DATA.docs=c.data;if(c.id==='tasas')DATA.rates=c.data;if(c.id==='cfg')S.cfg=c.data;if(c.id==='cobsync')DATA.cobsync=c.data;if(c.id==='expsync')DATA.expsync=c.data;if(c.id==='medsync')DATA.medsync=c.data}
 RK=Object.keys(DATA.rates).sort();catSynced=JSON.stringify({cfg:S.cfg,rates:DATA.rates})}
function setSync(st,msg){const el=$('#sync');if(!el)return;el.dataset.st=st;el.textContent=st==='saving'?'Guardando…':st==='err'?'Error al guardar':'Guardado';el.title=msg||''}
const save=()=>{if(!ME)return;pending=true;clearTimeout(save.t);save.t=setTimeout(flush,300)};
async function flush(){if(syncing){save();return}if(!SB||!ME)return;syncing=true;pending=false;setSync('saving');
 try{for(const [k,t] of Object.entries(TBL)){const prev=synced[k]||{},cur={};
   for(const x of S[k]){const id=idOf(k,x);if(!id)continue;const js=JSON.stringify(x);cur[id]=js;if(prev[id]===js)continue;
    const {error}=id in prev?await SB.from(t).update({data:x}).eq('id',id):await SB.from(t).insert({id,prov_id:provOf(k,x),data:x});if(error)throw error;prev[id]=js}
   if(ME.rol==='gno')for(const id of Object.keys(prev))if(!(id in cur)){const {error}=await SB.from(t).delete().eq('id',id);if(error)throw error;delete prev[id]}
   synced[k]=prev}
  if(ME.rol==='gno'){const c=JSON.stringify({cfg:S.cfg,rates:DATA.rates});if(c!==catSynced){const {error}=await SB.from('catalogo').upsert([{id:'cfg',data:S.cfg},{id:'tasas',data:DATA.rates}]);if(error)throw error;catSynced=c}}
  setSync('ok')}
 catch(e){console.error(e);setSync('err',e.message);toast('No se pudo guardar: '+(e.message||'error')+'. Se recargan los datos.');try{await loadAll();render()}catch(_){}}
 finally{syncing=false;if(pending)save()}}
async function refresh(){if(!ME||syncing||pending||$('#ov').classList.contains('on')||document.hidden)return;try{await loadAll();render()}catch(e){}}
setInterval(refresh,120000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
async function uploadFiles(f){const up={};let prov=(f.querySelector('[name=prov]')||{}).value||f.dataset.prov||(ME.rol==='proveedor'?ME.prov_id:'')||'gno';if(prov.startsWith('*'))prov='comun';
 for(const i of f.querySelectorAll('input[type=file]')){const fl=i.files[0];if(!fileOK(fl))continue;const safe=fl.name.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.\-]+/g,'_');
  const path=`${prov}/${today()}/${Date.now().toString(36)}-${safe}`;const {error}=await SB.storage.from('documentos').upload(path,fl,{contentType:fl.type||undefined});if(error)throw error;up[i.name]=path}return up}
const fileLink=(name,path)=>path?`<button type="button" class="linkbtn" data-act="open" data-path="${esc(path)}">${esc(name)}</button>`:esc(name);
const genPass=()=>{const c='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';const a=new Uint32Array(10);crypto.getRandomValues(a);return Array.from(a,x=>c[x%c.length]).join('')+'#'+(a[0]%90+10)};

const mine=a=>a.filter(x=>x.prov===S.prov);
const provCell=id=>{const p=P(id);return `${esc(p?p.name:id)}<div class="mut small">${esc(p?p.rif:'')}</div>`};
const ejTag=x=>x&&x.ej?' <span class="ej">ejemplo</span>':'';

/* ---------- Clasificación y evaluación ---------- */
const AREAS=['Disponibilidad','Disponibilidad en la mañana','Rapidez de respuesta','Seguimiento del caso','Envío de la bio','Entrega del informe','Calidad del informe','Zonas de cobertura'];
/* Zonas de cobertura: nota proporcional a las parroquias llenadas; sin hoja o sin llenar = 0 */
const cobTot=p=>{const l=(p&&p.cob)||[];return{t:l.reduce((a,e)=>a+e.parroquias,0),c:l.reduce((a,e)=>a+e.completadas,0)}};
const cobScore=p=>{const{t,c}=cobTot(p);if(!t||!c)return 0;return c>=t?5:Math.max(1,Math.floor(5*c/t))};
const cobTxt=p=>{const{t,c}=cobTot(p);return !t?'No llenó la hoja de zonas de cobertura':!c?'Tiene hoja pero no llenó ninguna parroquia':`${c} de ${t} parroquias llenadas (${Math.round(c/t*100)} %)`};
const COBN={'24':'24 horas','D':'Diurno (7 am – 7 pm)','N':'Nocturno (7 pm – 7 am)'};
function cobDetail(p,open){const l=p.cob||[];return `${l.map(x=>`<details ${open||l.length===1?'open':''} style="margin-bottom:10px"><summary><b>${esc(x.estado)}</b> · ${x.completadas} de ${x.parroquias} parroquias${x.fecha?' · última edición '+esc(x.fecha):''}${x.src==='portal'?' · llenada en el portal':''}</summary>
 ${(z=>z.length?`<p class="small mut" style="margin:8px 0 4px">${z.length} parroquias con cobertura (las marcadas sin cobertura no se listan).</p><table class="stack"><thead><tr><th>Municipio</th><th>Parroquia</th><th>Cobertura</th><th>Ambulancia</th><th>Observaciones</th></tr></thead><tbody>${z.map(([m,r])=>`<tr><td>${esc(m)}</td><td>${esc(r[0]||'(sin parroquias)')}</td><td>${pill(COBN[r[1]]||r[1],r[1]==='24'?'p-ok':'p-warn')}</td><td>${r[2]==='S'?'Sí':r[2]==='N'?'No':'—'}</td><td class="small">${esc(r[3]||'')}</td></tr>`).join('')}</tbody></table>`:'<p class="mut">No marcó parroquias con cobertura en este estado.</p>')(Object.entries(x.z||{}).flatMap(([m,l])=>l.map(r=>[m,r])))}
 ${x.hoja?`<p class="small"><a href="${esc(x.hoja)}" target="_blank" rel="noopener">Abrir la hoja en Google</a></p>`:''}</details>`).join('')}`}
/* Planilla de zonas de cobertura en el portal (29/12). El proveedor elige los estados donde trabaja y llena cada parroquia.
   Se guarda en p.cobP[estado] = {f:'dd/mm/aaaa', r:{'municipio|parroquia':[cob,punto,amb,obs]}} (cob: No/D/N/24; punto y amb: S/N)
   y se refleja de inmediato en p.cob (lo que ven el equipo, el mapa y la evaluación). La sincronización horaria con la hoja de
   Google respeta lo llenado aquí. Lista de parroquias: catalogo 'parroquias' ({estado:[[municipio,[parroquias]]]}; '' = municipio sin parroquias). */
let PARR=null;
async function parrCargar(){if(PARR)return PARR;const {data,error}=await SB.from('catalogo').select('data').eq('id','parroquias').maybeSingle();if(error)throw error;PARR=(data&&data.data)||{};return PARR}
const ESTADOS_VE=['Amazonas','Anzoátegui','Apure','Aragua','Barinas','Bolívar','Carabobo','Cojedes','Delta Amacuro','Distrito Capital','Falcón','Guárico','La Guaira','Lara','Mérida','Miranda','Monagas','Nueva Esparta','Portuguesa','Sucre','Táchira','Trujillo','Yaracuy','Zulia'];
const COBOPC=[['','—'],['No','No cobertura'],['D','Diurno (7am-7pm)'],['N','Nocturno (7pm-7am)'],['24','24 Horas']],SNOPC=[['','—'],['S','Sí'],['N','No']];
const dmyHoy=()=>today().split('-').reverse().join('/');
function cobDesdePortal(est,x,lista){const r=x.r||{},z={};let total=0,llenas=0;
 for(const [mun,pars] of lista||[])for(const par of pars){total++;const v=r[mun+'|'+par];if(!v||!v[0])continue;llenas++;
  if(v[0]==='24'||v[0]==='D'||v[0]==='N'){const f=[par,v[0],v[2]||''];if(v[3])f.push(v[3]);(z[mun]=z[mun]||[]).push(f)}}
 return{estado:est,parroquias:total,completadas:llenas,hoja:'',fecha:x.f||'',src:'portal',z}}
// Lo ya cargado desde la hoja de Google sirve de punto de partida para la planilla del portal.
function cobPrevio(p,est,lista){const e=(p.cob||[]).find(x=>x.estado===est);if(!e)return{};const r={},puesto=new Set();
 for(const [mun,l] of Object.entries(e.z||{}))for(const f of l){r[mun+'|'+(f[0]||'')]=[f[1],'',f[2]||'',f[3]||''];puesto.add(mun+'|'+(f[0]||''))}
 if(e.completadas>=e.parroquias)for(const [mun,pars] of lista||[])for(const par of pars){const k=mun+'|'+par;if(!puesto.has(k))r[k]=['No','','','']}
 return r}
async function cobEdAbrir(){const p=P(S.prov);try{await parrCargar()}catch(e){toast('No se pudo cargar la lista de parroquias: '+(e.message||e));return}
 const cp=p.cobP||{},sel=[...new Set([...Object.keys(cp),...(p.cob||[]).map(x=>x.estado)])].filter(e=>PARR[e]),r={};
 for(const e of sel)r[e]=JSON.parse(JSON.stringify(cp[e]?cp[e].r||{}:cobPrevio(p,e,PARR[e])));
 S.cobEd={sel,r,ab:sel[0]||''};render();window.scrollTo(0,0)}
const cobEdCuenta=e=>{const l=(PARR&&PARR[e])||[],r=(S.cobEd.r[e])||{};let t=0,c=0;for(const [m,ps] of l)for(const q of ps){t++;if((r[m+'|'+q]||[])[0])c++}return{t,c}};
const cobSel=(v,opc,attrs)=>`<select ${attrs}>${opc.map(([k,t])=>`<option value="${k}" ${v===k?'selected':''}>${t}</option>`).join('')}</select>`;
function cobEdEstado(e){const l=PARR[e]||[],r=S.cobEd.r[e]||(S.cobEd.r[e]={}),{t,c}=cobEdCuenta(e);
 return `<details class="panel" data-cobdet="${esc(e)}" ${S.cobEd.ab===e?'open':''} style="margin-bottom:12px"><summary style="cursor:pointer"><b>${esc(e)}</b> &nbsp;·&nbsp; <span data-cobcta="${esc(e)}">${c} de ${t} parroquias llenadas</span> <span data-cobpill="${esc(e)}">${c>=t?pill('Completa','p-ok'):pill('Incompleta','p-warn')}</span></summary>
 <p class="small mut" style="margin:8px 0">Para cada parroquia indica si la cubres y en qué horario, si tienes punto de encuentro nocturno y si llegas con ambulancia. Si todo un municipio es igual, usa «Todo el municipio».</p>
 <div class="scroll"><table class="stack"><thead><tr><th>Parroquia</th><th>Cobertura</th><th>Punto de encuentro nocturno</th><th>Ambulancia</th><th>Observaciones</th></tr></thead><tbody>
 ${l.map(([m,ps])=>`<tr style="background:var(--soft,#f3f6fa)"><td><b>${esc(m)}</b></td><td>${cobSel('',[['','Todo el municipio…'],...COBOPC.slice(1)],`data-cobmun="0" data-ce="${esc(e)}" data-cm="${esc(m)}" aria-label="Cobertura de todo el municipio ${esc(m)}"`)}</td><td>${cobSel('',[['','Todo el municipio…'],...SNOPC.slice(1)],`data-cobmun="1" data-ce="${esc(e)}" data-cm="${esc(m)}" aria-label="Punto nocturno de todo el municipio ${esc(m)}"`)}</td><td>${cobSel('',[['','Todo el municipio…'],...SNOPC.slice(1)],`data-cobmun="2" data-ce="${esc(e)}" data-cm="${esc(m)}" aria-label="Ambulancia en todo el municipio ${esc(m)}"`)}</td><td></td></tr>
  ${ps.map(q=>{const k=m+'|'+q,v=r[k]||['','','',''],a=`data-ce="${esc(e)}" data-ck="${esc(k)}"`;return `<tr><td style="padding-left:22px">${esc(q||'(todo el municipio)')}</td><td>${cobSel(v[0]||'',COBOPC,a+' data-ci="0" aria-label="Cobertura en '+esc(q||m)+'"')}</td><td>${cobSel(v[1]||'',SNOPC,a+' data-ci="1" aria-label="Punto nocturno en '+esc(q||m)+'"')}</td><td>${cobSel(v[2]||'',SNOPC,a+' data-ci="2" aria-label="Ambulancia en '+esc(q||m)+'"')}</td><td><input ${a} data-ci="3" value="${esc(v[3]||'')}" placeholder="Opcional" aria-label="Observaciones en ${esc(q||m)}"></td></tr>`}).join('')}`).join('')}
 </tbody></table></div></details>`}
function cobEditor(){const p=P(S.prov),ed=S.cobEd,tot=ed.sel.reduce((a,e)=>{const x=cobEdCuenta(e);return{t:a.t+x.t,c:a.c+x.c}},{t:0,c:0});
 return `<div class="head"><div><h2>Mi planilla de zonas de cobertura</h2><p class="mut small" style="margin:6px 0 0">Marca los estados donde trabajas y llena cada parroquia. Puedes guardar y seguir después: lo que guardes se ve de inmediato en tus zonas de cobertura y en el mapa del equipo de Grupo Nueve Once.</p></div>
 <div class="btns"><button class="btn" data-act="cobEdCerrar">Cancelar</button><button class="btn pri" data-act="cobEdGuardar">Guardar planilla</button></div></div>
 <div class="panel" style="margin-bottom:16px"><h3>1. ¿En qué estados trabajas?</h3><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:4px 14px;margin-top:8px">${ESTADOS_VE.map(e=>`<label class="chk"><input type="checkbox" data-cobest value="${esc(e)}" ${ed.sel.includes(e)?'checked':''}><span>${esc(e)}</span></label>`).join('')}</div></div>
 <h3 style="margin:0 0 10px">2. Llena cada estado ${ed.sel.length?`<span class="small mut" style="font-weight:400" data-cobtot>· ${tot.c} de ${tot.t} parroquias llenadas</span>`:''}</h3>
 ${ed.sel.length?[...ed.sel].sort((a,b)=>a.localeCompare(b,'es')).map(cobEdEstado).join(''):'<p class="mut">Marca arriba al menos un estado.</p>'}
 ${ed.sel.length?`<div class="btns" style="justify-content:flex-end;margin-top:8px"><button class="btn" data-act="cobEdCerrar">Cancelar</button><button class="btn pri" data-act="cobEdGuardar">Guardar planilla</button></div>`:''}`}
function cobEdCta(e){const {t,c}=cobEdCuenta(e),n=$(`[data-cobcta="${CSS.escape(e)}"]`),pl=$(`[data-cobpill="${CSS.escape(e)}"]`),tt=$('[data-cobtot]');if(n)n.textContent=`${c} de ${t} parroquias llenadas`;if(pl)pl.innerHTML=c>=t?pill('Completa','p-ok'):pill('Incompleta','p-warn');
 if(tt){const x=S.cobEd.sel.reduce((a,e)=>{const y=cobEdCuenta(e);return{t:a.t+y.t,c:a.c+y.c}},{t:0,c:0});tt.textContent=`· ${x.c} de ${x.t} parroquias llenadas`}}
document.addEventListener('change',ev=>{const t=ev.target;if(!t.matches||!S.cobEd)return;
 if(t.matches('[data-cobest]')){const e=t.value,ed=S.cobEd;if(t.checked){if(!ed.sel.includes(e))ed.sel.push(e);if(!ed.r[e])ed.r[e]=cobPrevio(P(S.prov),e,PARR[e]);ed.ab=e}else ed.sel=ed.sel.filter(x=>x!==e);render();return}
 if(t.matches('[data-ck]')){const e=t.dataset.ce,k=t.dataset.ck,i=+t.dataset.ci,r=S.cobEd.r[e]||(S.cobEd.r[e]={});const v=r[k]||(r[k]=['','','','']);v[i]=t.value;if(i===0)cobEdCta(e);return}
 if(t.matches('[data-cobmun]')){const e=t.dataset.ce,m=t.dataset.cm,i=+t.dataset.cobmun,val=t.value;if(!val)return;const r=S.cobEd.r[e]||(S.cobEd.r[e]={});
  for(const q of ((PARR[e]||[]).find(x=>x[0]===m)||[,[]])[1]){const k=m+'|'+q,v=r[k]||(r[k]=['','','','']);v[i]=val;const s=$(`[data-ce="${CSS.escape(e)}"][data-ck="${CSS.escape(k)}"][data-ci="${i}"]`);if(s)s.value=val}
  t.value='';if(i===0)cobEdCta(e)}});
document.addEventListener('input',ev=>{const t=ev.target;if(!S.cobEd||!t.matches||!t.matches('input[data-ck]'))return;const e=t.dataset.ce,k=t.dataset.ck,r=S.cobEd.r[e]||(S.cobEd.r[e]={});(r[k]||(r[k]=['','','','']))[3]=t.value});
document.addEventListener('toggle',ev=>{const d=ev.target;if(S.cobEd&&d.matches&&d.matches('[data-cobdet]')&&d.open)S.cobEd.ab=d.dataset.cobdet},true);
const expSyncTxt=()=>{const x=DATA.expsync;if(!x||!x.fecha)return ' <br>Los expedientes aún no se sincronizan con el Drive (falta instalar el script).';const f=new Date(x.fecha).toLocaleString('es-VE',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
 return ` <br>Sincronizado con la carpeta «Expedientes proveedores» del Drive el ${f} (se actualiza solo cada hora): ${x.carpetas} carpetas, ${x.proveedores} proveedores.${x.sinCasar&&x.sinCasar.length?` <details style="display:inline"><summary style="display:inline;cursor:pointer">${x.sinCasar.length} carpeta(s) sin proveedor en el portal</summary><span>${x.sinCasar.map(esc).join(' · ')}</span></details>`:''}`};
const cobFecha=()=>DATA.cobsync&&DATA.cobsync.fecha?`Actualizado desde la hoja de Google el ${new Date(DATA.cobsync.fecha).toLocaleString('es-VE',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})}. Se actualiza solo cada hora.`:'Se actualiza solo cada hora desde la hoja de Google.';
function cobPanel(p,emp){const l=p.cob||[],{t,c}=cobTot(p),pct=t?Math.round(c/t*100):0;
 return `<div class="panel"><h3>Zonas de cobertura</h3><p class="mut small" style="margin:4px 0 0">${cobFecha()}</p>${l.length?`<p style="margin:10px 0 0"><b>${c} de ${t} parroquias llenadas</b> (${pct} %)</p><div class="prog"><i style="width:${pct}%"></i></div>
 <ul class="list">${l.map(e=>`<li><span>${esc(e.estado)} · ${e.completadas} de ${e.parroquias} ${e.completadas<e.parroquias?pill('Incompleta','p-warn'):pill('Completa','p-ok')}</span>${e.hoja?`<a class="btn" href="${esc(e.hoja)}" target="_blank" rel="noopener">Abrir hoja</a>`:''}</li>`).join('')}</ul>
 ${emp?`<button class="btn" data-act="verCob" data-id="${esc(p.id)}">Ver detalle por parroquia</button>`:`<button class="btn" data-act="tab" data-v="cob">Ver mis zonas de cobertura</button>`}`
 :`<p class="mut">${emp?'Este proveedor no ha llenado':'Todavía no has llenado'} la hoja de zonas de cobertura. Mientras no la llene${emp?'':'s'}, esa área de la evaluación queda en 0.</p>`}</div>`}
const NIV=['','Muy bajo','Bajo','Regular','Bueno','Muy bueno'];
const last=p=>p.evals[p.evals.length-1];
const noteColor=n=>n>=4?'var(--ok)':n>=3?'var(--sl)':n>=2?'var(--warn)':'var(--red)';
const SEMC={verde:['Expediente completo','p-ok','#1d7a46'],amarillo:['Expediente parcial','p-warn','#c98a00'],rojo:['Expediente incompleto','p-bad','#e3120b'],gris:['Contrato rescindido','p-sl','#8a8f98']};
const semOf=p=>{const c=(p.sem||[]).map(x=>x.c);return c.includes('rojo')?'rojo':c.includes('amarillo')?'amarillo':c.includes('verde')?'verde':c.includes('gris')?'gris':''};
const semTag=p=>{const s=semOf(p);return s?`<span class="pill ${SEMC[s][1]}"><span class="dot" style="background:${SEMC[s][2]}"></span>${SEMC[s][0]}</span>`:''};
const claseTag=c=>c?`<span class="pill ${c==='A'?'p-ok':c==='B'?'p-sl':'p-warn'}">Tipo ${esc(c)}</span>`:`<span class="pill" style="color:var(--mut)">Sin tipo</span>`;
const statTag=s=>s?pill(s==='ACTIVO'?'Activo':s==='EN PROCESO'?'En proceso':s,s==='ACTIVO'?'p-ok':'p-warn'):'';
function rankOf(p,e){e=e||last(p);if(!e)return null;if(e.rank)return e.rank;const same=S.provs.map(x=>(x.evals||[]).find(y=>y.per===e.per)).filter(x=>x&&x.nota!=null);return[1+same.filter(x=>x.nota>e.nota).length,same.length]}
const areaRows=e=>e.areas.filter(a=>!/^Bono/.test(a.a)).map(a=>{const n=num(a.n);return `<div class="row"><span>${esc(a.a)}</span><div class="meter"><i style="width:${n?n/5*100:0}%;background:${noteColor(n)}"></i></div><b class="num">${esc(a.n)}</b></div>`}).join('');
/* ---------- Certificado de logro: meses con nota global de 4 o más ("Bueno" o "Muy bueno") ---------- */
const LOGRO=4;
const logros=p=>(p.evals||[]).filter(e=>e.nota!=null&&+e.nota>=LOGRO).sort((a,b)=>claOrd(b.per).localeCompare(claOrd(a.per)));
const MEDALLA=`<svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><path d="M20 4h10l6 18h-10zM44 4H34l-6 18h10z" fill="#1f9fcf"/><circle cx="32" cy="40" r="19" fill="#e8661f"/><circle cx="32" cy="40" r="14" fill="none" stroke="#fff" stroke-width="2"/><path d="m32 30 3 6.2 6.8 1-4.9 4.8 1.2 6.8L32 45.6l-6.1 3.2 1.2-6.8-4.9-4.8 6.8-1z" fill="#fff"/></svg>`;
function certCard(p,e){const r=rankOf(p,e);
 return `<section class="panel" style="margin-top:18px;display:flex;gap:18px;align-items:center;flex-wrap:wrap;background:linear-gradient(135deg,#fff7f1,#eaf2fa);border:1px solid #f3c7a8">
 <div style="flex:0 0 auto">${MEDALLA}</div><div style="flex:1;min-width:240px"><div class="mut small">Certificado de logro · ${esc(e.per)}</div>
 <h3 style="margin:4px 0 6px">¡Felicitaciones! Tu desempeño de ${esc(e.per.toLowerCase())} fue ${+e.nota>=4.5?'muy bueno':'bueno'}</h3>
 <p class="small" style="margin:0">Nota global <b>${fmtN(e.nota)} / 5</b>${r?` · puesto ${r[0]} de ${r[1]}`:''}. Grupo Nueve Once reconoce tu compromiso con la red.</p></div>
 <button class="btn pri" data-act="certPrint" data-per="${esc(e.per)}">Descargar certificado</button></section>`}
function certVer(p,per){const e=(p.evals||[]).find(x=>x.per===per);if(!e||+e.nota<LOGRO)return;const r=rankOf(p,e),logo=(document.querySelector('.logo-fig')||{}).outerHTML||'';
 const w=window.open('','_blank');if(!w){toast('Permite las ventanas emergentes para descargar el certificado');return}
 w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Certificado de logro · ${esc(p.name)} · ${esc(e.per)}</title><style>
 @page{size:A4 landscape;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Calibri,'Segoe UI',Arial,sans-serif;color:#052651;background:#fff}
 .c{width:297mm;height:210mm;padding:16mm;display:flex}.b{flex:1;border:3px solid #052651;outline:1px solid #e8661f;outline-offset:-10px;border-radius:6px;padding:16mm 20mm;display:flex;flex-direction:column;align-items:center;text-align:center;justify-content:space-between}
 .logo{display:flex;align-items:center;gap:10px;font-size:22px;font-weight:700}.logo svg{width:44px;height:44px}h1{font-size:40px;margin:6px 0 0;letter-spacing:1px}h1 small{display:block;font-size:16px;color:#e8661f;letter-spacing:4px;font-weight:600;margin-bottom:6px}
 .n{font-size:34px;font-weight:700;margin:6px 0}.t{font-size:17px;max-width:200mm;line-height:1.5;color:#121212}.k{display:flex;gap:26mm;margin-top:4mm}.k b{display:block;font-size:30px;color:#e8661f}.k span{font-size:13px;color:#56626b}
 .f{display:flex;justify-content:space-between;width:100%;font-size:13px;color:#56626b;align-items:flex-end}.f .s{border-top:1px solid #052651;padding-top:4px;min-width:70mm;color:#052651}
 @media screen{body{background:#eaf2fa}.c{margin:10px auto;background:#fff;box-shadow:0 2px 12px #0002}}</style></head><body><div class="c"><div class="b">
 <div class="logo">${logo}<span>nueveonce</span></div>
 <div><h1><small>CERTIFICADO DE LOGRO</small>Reconocimiento al desempeño</h1></div>
 <div><div class="t">Grupo Nueve Once otorga el presente reconocimiento a</div><div class="n">${esc(p.name)}</div>
 <div class="t">por su desempeño ${+e.nota>=4.5?'muy bueno':'bueno'} como proveedor de la red durante <b>${esc(e.per.toLowerCase())}</b>, según la evaluación mensual de disponibilidad, rapidez de respuesta, seguimiento, informes y cobertura.</div>
 <div class="k" style="justify-content:center"><div><b>${fmtN(e.nota)} / 5</b><span>Nota global</span></div>${r?`<div><b>${r[0]} de ${r[1]}</b><span>Puesto en la red</span></div>`:''}${e.tipo||p.clase?`<div><b>Tipo ${esc(e.tipo||p.clase)}</b><span>Clasificación</span></div>`:''}</div></div>
 <div class="f"><span>Emitido el ${fd(today())}</span>${MEDALLA}<span class="s">Coordinación de proveedores<br>Grupo Nueve Once</span></div>
 </div></div><script>setTimeout(()=>print(),400)<\/script></body></html>`);w.document.close()}
function evalDetail(p,e,emp){const r=rankOf(p,e),bono=e.areas.find(a=>/^Bono/.test(a.a));
 const L=(t,a)=>a&&a.length?`<div><h3 style="margin-bottom:6px">${t}</h3><ul class="ul">${a.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:'';
 return `<div class="evhead"><div><div class="mut small">Evaluación de desempeño · ${esc(e.per)}</div><div class="score" style="color:${noteColor(e.nota)}">${fmtN(e.nota)}<span class="mut" style="font-size:18px"> / 5</span></div>
 ${r?`<div style="font-weight:600">Puesto ${r[0]} de ${r[1]} proveedores</div>`:''}${e.zona?`<div class="small mut" style="margin-top:4px">Zona: ${esc(e.zona)}</div>`:''}</div>
 <div class="crit">${areaRows(e)}${bono?`<div class="row"><span>${esc(bono.a)}</span><span class="small mut">${esc(bono.lv)}</span><b class="num">${esc(bono.n)}</b></div>`:''}</div></div>
 ${e.sol||e.atend?`<div class="stats">${[['Solicitudes que cuentan',e.sol&&e.sol[0]],['Aceptadas',e.acep&&`${e.acep[0]} (${e.acep[1]})`],['Casos atendidos',e.atend&&e.atend[0]],['Respuesta (mediana)',e.resp],['Informe a tiempo',e.inf]].filter(x=>x[1]&&x[1]!=='—').map(([k,v])=>`<div><b>${esc(v)}</b><span>${k}</span></div>`).join('')}</div>`:''}
 ${e.resumen?`<p style="margin:16px 0">${esc(e.resumen)}</p>`:''}
 <div class="grid3">${L('Lo que hizo bien',e.bien)}${L('En qué falló',e.fallo)}${L('Compromisos propuestos',e.comp)}</div>
 ${e.casos&&e.casos.length?`<details style="margin-top:16px"><summary>Casos para revisar en la reunión (${e.casos.length})</summary><ul class="ul">${e.casos.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></details>`:''}
 ${emp&&e.drive?`<p class="small" style="margin-top:14px"><a href="https://drive.google.com/file/d/${encodeURIComponent(e.drive)}/view" target="_blank" rel="noopener">Abrir el documento de evaluación en Drive</a>${e.matriz?` · tipo según matriz de baremos (${esc(e.matriz)})`:''}</p>`:''}`}

/* ---------- Expediente ---------- */
const DST={rechazado:['Rechazado','p-bad'],vencido:['Vencido','p-bad'],faltante:['Faltante','p-bad'],porvencer:['Por vencer','p-warn'],revision:['En revisión','p-sl'],noaplica:['No aplica','p-sl'],opcional:['Opcional','p-sl'],vigente:['Vigente','p-ok'],recibido:['Recibido','p-ok']};
const DORD=Object.keys(DST),ACCION=['rechazado','vencido','porvencer','faltante'],SECS=['Empresa','Salud','Flota'];
/* Reglas del expediente (catalogo «docs»): vence=false → la fecha de vencimiento no cuenta; cond 'amb' / 'sede' → solo aplica
   si el proveedor tiene ambulancia/unidades o sede física (proveedores.data.amb / .sede; si no está marcado, se asume que sí). */
const docDef=id=>DATA.docs.find(d=>d.id===id)||{};
/* Recaudos que aplican a cada proveedor: la Red de urgencias (clínicas) solo lleva los marcados ru:true en el catálogo
   (documentos legales de la empresa, permiso sanitario, desechos, sede y contrato); no lleva personal de ambulancia ni flota. */
const docsDe=id=>{const p=S.provs.find(x=>x.id===id);return isRU(p)?DATA.docs.filter(d=>d.ru):DATA.docs.filter(d=>!d.soloRU)};
const provTiene=(id,c)=>{const p=S.provs.find(x=>x.id===id);return !p||(c==='amb'?p.amb!==false:c==='sede'?p.sede!==false:true)};
const noAplica=r=>{const c=docDef(r.doc).cond;return !!c&&!provTiene(r.prov,c)};
function dst(r){if(r.rev==='pendiente')return'revision';if(r.rev==='rechazado')return'rechazado';if(noAplica(r))return'noaplica';if(!r.rec)return docDef(r.doc).opt?'opcional':'faltante';if(r.fven&&docDef(r.doc).vence!==false){const d=dleft(r.fven);return d<0?'vencido':d<=30?'porvencer':'vigente'}return'recibido'}
const secOf=r=>r.sec||(DATA.docs.find(d=>d.id===r.doc)||{}).sec||'Empresa';
const recsOf=id=>{const ok=new Set(docsDe(id).map(d=>d.id));return S.recs.filter(r=>r.prov===id&&ok.has(r.doc))};
/* Expediente marcado completo en Drive (semáforo verde) y sin detalle en el portal: todos los recaudos cuentan como recibidos */
const drvOK=id=>{const p=S.provs.find(x=>x.id===id);return !!p&&semOf(p)==='verde'};
/* Documentos del catálogo que el proveedor aún no tiene registrados se muestran como virtuales (p. ej. uno agregado después,
   como el certificado de salud opcional). Con expediente completo en Drive, los obligatorios cuentan como recibidos. */
const expOf=id=>{const l=recsOf(id),ok=!l.length&&drvOK(id),virt=d=>({uid:'V',prov:id,doc:d.id,name:d.name,rec:ok&&!d.opt,drive:ok&&!d.opt,fdoc:'',fven:'',rev:''});
 const D=docsDe(id),ex=extrasOf(id);if(!l.length)return D.map(virt).concat(ex);const have=new Set(l.map(r=>r.doc));return l.concat(D.filter(d=>!have.has(d.id)).map(virt)).concat(ex)};
// Documentos adicionales que carga el proveedor (o el equipo) fuera de la lista del catálogo: doc 'EXTRA-…', con su nombre y sección.
function extrasOf(id){return S.recs.filter(r=>r.prov===id&&r.extra)}
const sortExp=l=>[...l].sort((a,b)=>SECS.indexOf(secOf(a))-SECS.indexOf(secOf(b))||DORD.indexOf(dst(a))-DORD.indexOf(dst(b)));
function expStat(id){const l=recsOf(id).length||drvOK(id)?expOf(id):[],c={};DORD.forEach(k=>c[k]=0);l.forEach(r=>c[dst(r)]++);c.total=l.length;c.ok=c.vigente+c.recibido+c.porvencer+c.noaplica+c.opcional;c.pct=l.length?Math.round(c.ok/l.length*100):0;c.has=l.length>0;return c}
function materialize(id){if(!recsOf(id).length){const ok=drvOK(id);docsDe(id).forEach(d=>S.recs.push({uid:'N'+id+d.id,prov:id,doc:d.id,name:d.name,rec:ok,drive:ok,fdoc:'',fven:'',rev:''}))}}
const venceTxt=r=>{if(noAplica(r))return '<span class="mut">No aplica</span>';if(docDef(r.doc).vence===false)return r.rec?'<span class="mut">No vence</span>':'—';if(!r.fven)return r.drive?'<span class="mut">Según carpeta en Drive</span>':r.rec?'<span class="mut">No aplica</span>':'—';const d=dleft(r.fven);return `${fd(r.fven)}<div class="small ${d<0?'p-bad':d<=30?'p-warn':'mut'}">${d<0?`venció hace ${-d} días`:d===0?'vence hoy':`en ${d} días`}</div>`};
/* Ver el documento: el archivo cargado en el portal o, si el expediente está completo en Drive, la sección de su carpeta
   (Empresa / Salud / Flota; sem[].sub viene de las subcarpetas del Drive). Abrirlo en Drive requiere acceso a la carpeta. */
function drvFolder(prov,sec){const p=P(prov),all=(p.sem||[]).filter(x=>x.id),f=all.filter(x=>x.c==='verde').length?all.filter(x=>x.c==='verde'):all;if(!f.length)return null;const x=f.find(y=>y.sub&&y.sub[sec])||f[0];return 'https://drive.google.com/drive/folders/'+encodeURIComponent((x.sub&&x.sub[sec])||x.id)}
/* Archivo del Drive que corresponde a cada documento, por palabras del nombre dentro de su sección (sem[].arch lo envía
   el Apps Script de expedientes). Si no se encuentra, se abre la carpeta de la sección. */
const DOCKW={'DOC-01':/registro\s*mercantil|mercantil|constitutiv/,'DOC-02':/acta|asamblea|modificaci/,'DOC-03':/rif(?!.*(represent|legal|socio|accionista))/,'DOC-04':/cedula|c\.\s?i\b|\bci\b/,'DOC-05':/rif.*(represent|legal)|(represent|legal).*rif/,'DOC-06':/banc|cheque/,'DOC-07':/factura/,'DOC-08':/declaraci|jurada|fondos/,'DOC-09':/curricul|sintesis|\bcv\b|resumen/,'DOC-10':/paramed/,'DOC-11':/titulo|fondo\s*negro/,'DOC-12':/articulo\s*n?\W*8|art\W*8|culminaci/,'DOC-13':/deontolog/,'DOC-14':/colegio/,'DOC-15':/desecho|biolog/,'DOC-16':/titulo|propiedad|registro\s*vehic|carnet\s*de\s*circ/,'DOC-17':/rcv|poliza|seguro/,'DOC-18':/licencia|vial|conducir|certificado\s*medico/,'DOC-19':/foto|resena|imagen|\.(jpe?g|png|heic)$/,'DOC-20':/foto|sede|local/,'DOC-21':/sanitari/,'DOC-22':/contrato/,'DOC-23':/certificado\s*de\s*salud/};
const drvArch=(prov)=>(P(prov).sem||[]).flatMap(x=>(x.arch||[]).map(a=>({...a,c:x.c})));
function drvDoc(r){const kw=DOCKW[r.doc];if(!kw)return null;const sec=secOf(r),n=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const l=drvArch(r.prov).filter(a=>(!a.s||n(a.s)===n(sec)||!['empresa','salud','flota'].includes(n(a.s)))&&kw.test(n(a.n))).sort((a,b)=>String(b.f).localeCompare(String(a.f)));return l.length?l:null}
function verDoc(r){if(r.archPath)return fileLink('Ver documento',r.archPath);const st=dst(r);if(st==='noaplica')return '';
 const m=drvDoc(r);if(m)return `<a class="btn" href="https://drive.google.com/file/d/${encodeURIComponent(m[0].id)}/view" target="_blank" rel="noopener" title="${esc(m[0].n)}${m.length>1?` (y ${m.length-1} archivo(s) más)`:''}">Ver archivo${m.length>1?` (${m.length})`:''}</a>`;
 if(r.drive||(P(r.prov).sem||[]).some(x=>x.id)){const u=drvFolder(r.prov,secOf(r));if(u)return `<a class="btn" href="${u}" target="_blank" rel="noopener" title="Abre la carpeta ${esc(secOf(r))} del expediente en Drive">Ver en Drive</a>`}return ''}
function drvLista(p){const fs=(p.sem||[]).filter(x=>(x.arch||[]).length);if(!fs.length)return '';
 return fs.map(f=>{const g={};f.arch.forEach(a=>{(g[a.s||'Otros']=g[a.s||'Otros']||[]).push(a)});
  return `<details style="margin:0 0 12px"><summary>Archivos en Drive · ${esc(f.t)} (${f.arch.length})</summary>${Object.entries(g).map(([sec,l])=>`<div style="margin:6px 0"><b class="small">${esc(sec)}</b><ul class="ul small" style="margin:4px 0">${l.map(a=>`<li><a href="https://drive.google.com/file/d/${encodeURIComponent(a.id)}/view" target="_blank" rel="noopener">${esc(a.n)}</a> <span class="mut">${a.f?fd(a.f):''}</span></li>`).join('')}</ul></div>`).join('')}</details>`}).join('')}
function expTable(l,emp){let cur='';return `<div class="scroll"><table class="stack"><thead><tr><th>Documento</th><th>Emitido</th><th>Vence</th><th>Estado</th><th></th></tr></thead><tbody>${l.map(r=>{const st=dst(r),sec=secOf(r);
 const head=sec!==cur?(cur=sec,`<tr class="sec"><td colspan="5">${sec}</td></tr>`):'';
 const extra=st==='rechazado'&&r.motivo?`<div class="why" style="margin-top:6px"><b>Motivo:</b> ${esc(r.motivo)}</div>`:st==='revision'&&r.nuevo?`<div class="small mut">Nuevo archivo: ${fileLink(r.nuevo.arch,r.nuevo.archPath)} · emitido ${fd(r.nuevo.fdoc)}${r.nuevo.fven?' · vence '+fd(r.nuevo.fven):''}</div>`:'';
 const act=emp?(st==='revision'?`<div class="btns"><button class="btn ok" data-act="docOk" data-uid="${esc(r.uid)}">Aprobar</button><button class="btn bad" data-act="docNo" data-uid="${esc(r.uid)}">Rechazar</button></div>`:'')
  :(st==='revision'?'':`<button class="btn ${['faltante','vencido','rechazado'].includes(st)?'pri':''}" data-act="upDoc" data-uid="${esc(r.uid)}" data-prov="${esc(r.prov)}" data-doc="${esc(r.doc)}">${st==='faltante'?'Cargar':'Actualizar'}</button>`);
 return head+`<tr><td>${esc(r.name)}${extra}</td><td>${r.fdoc?fd(r.fdoc):'—'}</td><td>${venceTxt(r)}</td><td>${pill(...DST[st])}</td><td><div class="btns">${verDoc(r)}${act}</div></td></tr>`}).join('')}</tbody></table></div>`}

/* ---------- Relaciones, facturas y notas de débito ---------- */
const CST={aprobado:['Aprobado','p-ok'],pendiente:['Pendiente','p-warn'],no_aprobado:['No aprobado','p-bad'],'':['Por revisar','p-sl']};
const RST={recibida:['Recibida','p-sl'],revision:['En revisión','p-warn'],devuelta:['Devuelta al proveedor','p-bad'],revisada:['Revisada','p-ok']};
const isG=s=>s&&s.tipo==='guardia';
const gTxt=s=>'Guardia de prevención'+(s.gdesc?' · '+s.gdesc:'')+(s.gfecha?' · '+fd(s.gfecha):'');
const guardiasDe=id=>S.sols.filter(x=>x.prov===id&&isG(x)).sort((a,b)=>(b.gfecha||b.fecha||'').localeCompare(a.gfecha||a.fecha||''));
function guardiasPanel(p){const l=guardiasDe(p.id),tot=l.reduce((t,x)=>t+x.monto,0),pag=l.filter(x=>x.estado==='pagada');
 return `<div class="panel"><h3>Guardias de prevención</h3>${l.length?`<p style="margin:10px 0 0"><b>${l.length} guardia${l.length>1?'s':''}</b> por ${money(tot)} · ${pag.length} pagada${pag.length===1?'':'s'}</p>
 <div class="scroll"><table class="stack"><thead><tr><th>Fecha</th><th>Descripción</th><th class="num">Monto</th><th>Estado</th></tr></thead><tbody>${l.map(x=>`<tr><td>${x.gfecha?fd(x.gfecha):'<span class="mut">—</span>'}<div class="mut small">${esc(x.id)}</div></td><td>${esc(x.gdesc||'—')}</td><td class="num">${money(x.monto)}</td><td>${pill(...SST[x.estado])}${x.fac?`<div class="mut small">Factura ${esc(x.fac.num)}</div>`:''}${x.estado!=='pagada'?`<div style="margin-top:6px">${delBtn('sols',x.id)}</div>`:''}</td></tr>`).join('')}</tbody></table></div>`
 :'<p class="mut">Este proveedor no tiene guardias de prevención registradas.</p>'}</div>`}
const delBtn=(k,id,g)=>S.role==='emp'?`<button class="btn bad" data-act="borrar" data-k="${k}" ${g?`data-g="${esc(g)}"`:`data-id="${esc(id)}"`}>Eliminar</button>`:'';
const SST={pendiente:['Por facturar','p-sl'],enviada:['Factura en revisión','p-warn'],validada:['Factura lista · por pagar','p-ok'],pagada:['Pagada','p-ok'],rechazada:['Factura rechazada','p-bad']};
const payTag=x=>x.estado==='pagada'?pill(`Pagada · ${fd(x.pago.fecha)}`,'p-ok'):x.fac?pill('No pagada','p-warn'):'';
const NST={solicitada:['Por emitir','p-warn'],enviada:['Enviada · en revisión','p-sl'],recibida:['Recibida','p-ok'],rechazada:['Rechazada','p-bad']};
const relTot=r=>{const t={n:r.casos.length,m:0};['aprobado','pendiente','no_aprobado',''].forEach(k=>{const c=r.casos.filter(x=>x.st===k);t[k||'sin']={n:c.length,m:c.reduce((s,x)=>s+(+x.monto||0),0)}});t.m=r.casos.reduce((s,x)=>s+(+x.monto||0),0);if(!r.casos.length&&r.manual){t.n=r.manual.n;t.m=r.manual.m}return t};
function casesTable(r,edit){return `<div class="scroll"><table class="stack casos"><thead><tr><th>Fecha</th><th>N.º caso</th><th>Servicio</th><th>Ciudad</th><th class="num">Monto</th><th>Resultado</th><th>Observación</th></tr></thead><tbody>${r.casos.map((c,i)=>`<tr><td>${fd(c.fecha)}</td><td>${esc(c.caso)}</td><td>${esc(c.tipo)}<div class="mut small">${esc(c.turno)} · ${esc(c.dist)}</div></td><td>${esc(c.ciudad)}</td><td class="num">${money(c.monto)}</td>
 <td>${edit?`<select data-ci="${i}" data-f="st" aria-label="Resultado del caso ${esc(c.caso)}">${Object.entries(CST).filter(([k])=>k).map(([k,[t]])=>`<option value="${k}" ${c.st===k?'selected':''}>${t}</option>`).join('')}</select>`:pill(...CST[c.st||''])}</td>
 <td>${edit?`<input data-ci="${i}" data-f="obs" value="${esc(c.obs)}" aria-label="Observación del caso ${esc(c.caso)}">`:esc(c.obs)}</td></tr>`).join('')}</tbody></table></div>`}
const ndCalc=n=>!n.te||!n.tp?`<div class="info">Sin cálculo automático: la factura ${esc(n.fac||'')} no fue pagada por el portal. Monto indicado: <b>${bs(n.montoEnv??n.bs)}</b>.</div>`:`<div class="calc"><div><span>Monto de la factura</span><b>${money(n.usd)}</b></div><div><span>Tasa BCV emisión (${fd(n.femi)})</span><b>${nf(n.te,4)}</b></div><div><span>Tasa BCV pago (${fd(n.fpag)})</span><b>${nf(n.tp,4)}</b></div><div><span>Bs. a tasa de emisión</span><b>${bs(n.usd*n.te)}</b></div><div><span>Bs. pagados</span><b>${bs(n.usd*n.tp)}</b></div><div class="tot"><span>Monto de la nota de débito</span><b>${bs(n.bs)}</b></div></div>`;

/* ---------- Incidencias ---------- */
const IST={abierta:['Nueva','p-bad'],proceso:['En proceso','p-sl'],esperando:['Esperando respuesta del proveedor','p-warn'],resuelta:['Resuelta','p-ok']};
const ICAT=['Pago','Factura','Nota de débito','Relación de servicio','Expediente','Calidad del servicio','Acceso al portal','Otro'];
const RESP=['Cuentas por pagar','Compras','Operaciones médicas','Despacho','Sistemas'];
const prio=p=>`<span class="prio pr-${esc(p)}">${p==='alta'?'Alta':p==='media'?'Media':'Baja'}</span>`;
function incList(a){const f=S.incF;return [...a].filter(i=>f==='todas'||(f==='activas'?i.estado!=='resuelta':i.estado===f)).sort((a,b)=>({alta:0,media:1,baja:2}[a.prio]-{alta:0,media:1,baja:2}[b.prio])||b.id.localeCompare(a.id))}
function incFilters(a){const F=[['activas','Activas'],['abierta','Nuevas'],['proceso','En proceso'],['esperando','Esperando proveedor'],['resuelta','Resueltas'],['todas','Todas']];
 return `<div class="filters" role="group" aria-label="Filtrar incidencias">${F.map(([k,t])=>{const n=k==='todas'?a.length:k==='activas'?a.filter(i=>i.estado!=='resuelta').length:a.filter(i=>i.estado===k).length;return`<button data-act="incF" data-v="${k}" aria-pressed="${S.incF===k}">${t} (${n})</button>`}).join('')}</div>`}

/* ---------- Interfaz ---------- */
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2800)}
let onSubmit=null,curExp=null;
function modal(html,fn,wide){const m=$('#modal');m.className='modal'+(wide?' wide':'');m.innerHTML=html;const mf=m.querySelector('form');if(mf&&MP)mf.dataset.prov=MP;MP='';onSubmit=fn;$('#ov').classList.add('on');setTimeout(()=>{m.scrollTop=0;m.querySelector('input,select,textarea,button')?.focus({preventScroll:true})},30)}
function close(){$('#ov').classList.remove('on');onSubmit=null;curExp=null}
const foot=(ok,cls='pri')=>`<div class="foot"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn ${cls}" type="submit">${ok}</button></div>`;
const fileOK=f=>f&&f.size>0;

const TABS={prov:[['inicio','Mi área'],['exp','Expediente'],['cob','Zonas de cobertura'],['rel','Relaciones de servicio'],['fac','Facturas'],['pag','Pagos'],['nd','Notas de débito'],['min','Minutas'],['inc','Incidencias']],
 ru:[['inicio','Mi área'],['exp','Expediente'],['cas','Casos'],['fac','Facturas'],['pag','Pagos'],['nd','Notas de débito'],['min','Minutas'],['inc','Incidencias']],
 emp:[['res','Bandeja'],['prv','Proveedores'],['cla','Clasificación'],['sus','Para suspender'],['cob','Zonas de cobertura'],['exp','Expedientes'],['rel','Relaciones'],['val','Validador'],['cas','Casos'],['min','Minutas'],['fac','Facturas'],['pag','Pagos'],['plan','Planificación de pago'],['nd','Notas de débito'],['inc','Incidencias'],['acc','Accesos']]};
const medAplica=id=>!!(DATA.medsync&&(DATA.medsync.provs||[]).includes(id));
const conMed=(l,despues)=>{const i=l.findIndex(t=>t[0]===despues);return [...l.slice(0,i+1),['med',S.role==='emp'?'Medicamentos AMD':'Medicamentos'],...l.slice(i+1)]};
const tabsMulti=()=>{const l=[...TABS.prov],i=l.findIndex(t=>t[0]==='rel');l.splice(i+1,0,['cas','Casos']);return l};
const tabsNow=()=>{if(S.role==='emp')return conMed(TABS.emp,'cas');const p=P(S.prov);if(isRU(p))return TABS.ru;const l=isMulti(p)?tabsMulti():TABS.prov;return medAplica(S.prov)?conMed(l,'cob'):l};
/* Aviso al proveedor, en todas las pestañas, si tiene documentos vencidos en su expediente. */
/* Alarma al proveedor si tiene documentos vencidos: franja roja con campana que late en todas las pestañas y, una vez
   por sesión, una ventana de alarma al entrar. */
const ALARMA_SVG=`<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M12 2a1.5 1.5 0 0 1 1.5 1.5v.6A6.5 6.5 0 0 1 18.5 10.5v4.2l1.8 2.6a.8.8 0 0 1-.7 1.2H4.4a.8.8 0 0 1-.7-1.2l1.8-2.6v-4.2A6.5 6.5 0 0 1 10.5 4.1v-.6A1.5 1.5 0 0 1 12 2zm-2.4 17.6h4.8a2.4 2.4 0 0 1-4.8 0z" fill="#fff"/></svg>`;
function vencidosDe(){return S.prov?expOf(S.prov).filter(r=>dst(r)==='vencido'):[]}
function avisoVencidos(){const l=vencidosDe();if(!l.length)return'';
 if(!document.getElementById('alarmaCss')){const st=document.createElement('style');st.id='alarmaCss';st.textContent=`@keyframes alarmaPulso{0%,100%{box-shadow:0 0 0 0 rgba(200,30,30,.55)}50%{box-shadow:0 0 0 10px rgba(200,30,30,0)}}@keyframes alarmaCampana{0%,60%,100%{transform:rotate(0)}10%,30%{transform:rotate(-16deg)}20%,40%{transform:rotate(16deg)}}.alarma{animation:alarmaPulso 1.6s infinite}.alarma .camp{animation:alarmaCampana 1.6s infinite;transform-origin:50% 10%}@media (prefers-reduced-motion:reduce){.alarma,.alarma .camp{animation:none}}`;document.head.appendChild(st)}
 const nom=l.map(r=>docDef(r.doc).name||r.doc),n=l.length,pl=n>1?'s':'';
 if(!S._alarmaVista){S._alarmaVista=true;setTimeout(()=>{if(S.role!=='prov'||$('#ov').classList.contains('on'))return;
  modal(`<div style="text-align:center"><div class="alarma" style="width:76px;height:76px;margin:4px auto 12px;border-radius:50%;background:#c81e1e;display:flex;align-items:center;justify-content:center"><span class="camp" style="display:flex">${ALARMA_SVG.replace(/30/g,'42')}</span></div>
  <h2 style="color:#c81e1e;margin:0 0 8px">¡Alerta! Tienes ${n} documento${pl} vencido${pl}</h2><p style="margin:0 0 10px">Su vencimiento afecta tu rendimiento como proveedor y <b>puedes ser suspendido</b> hasta que lo${pl} actualices.</p>
  <ul style="text-align:left;margin:0 auto 14px;max-width:420px">${nom.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
  <div class="foot" style="justify-content:center"><button type="button" class="btn" data-act="close">Más tarde</button><button type="button" class="btn pri" data-act="tab" data-v="exp" style="background:#c81e1e;border-color:#c81e1e">Actualizar ahora</button></div></div>`)},400)}
 return `<div class="alarma" role="alert" style="margin-bottom:16px;display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap;background:#c81e1e;color:#fff;border-radius:12px;padding:14px 18px">
 <span class="camp" style="display:flex;flex:0 0 auto">${ALARMA_SVG}</span><div style="flex:1;min-width:240px"><b style="font-size:17px">¡Alerta! Tienes ${n} documento${pl} vencido${pl} en tu expediente.</b><div>Su vencimiento afecta tu rendimiento como proveedor y puedes ser suspendido hasta que lo${pl} actualices.</div><div class="small" style="margin-top:4px;opacity:.9">${esc(nom.join(' · '))}</div></div>
 ${S.tab!=='exp'?'<button class="btn" data-act="tab" data-v="exp" style="background:#fff;color:#c81e1e;border-color:#fff;font-weight:700">Actualizar documentos</button>':''}</div>`}
function counts(){if(S.role==='prov')return{pag:mine(S.nds).filter(n=>n.estado==='solicitada'||n.estado==='rechazada').length,cas:mine(S.cas).filter(c=>c.estado==='devuelto').length,min:mine(S.mins).filter(m=>!m.conforme).length,exp:expOf(S.prov).filter(r=>['rechazado','vencido','porvencer'].includes(dst(r))).length,rel:mine(S.rels).filter(r=>r.estado==='devuelta').length,fac:mine(S.sols).filter(s=>s.estado==='pendiente'||s.estado==='rechazada').length,nd:mine(S.nds).filter(n=>n.estado==='solicitada'||n.estado==='rechazada').length,inc:mine(S.incs).filter(i=>i.estado==='esperando').length};
 return{val:S.rels.filter(r=>r.valEnv&&!r.valPas&&r.archPath&&!(r.corrPath&&(r.fcorr||'')>=r.valEnv)).length,pag:S.sols.filter(s=>s.estado==='validada').length,cas:S.cas.filter(c=>['recibido','revision'].includes(c.estado)).length,exp:S.recs.filter(r=>r.rev==='pendiente').length,rel:S.rels.filter(r=>r.estado==='revision'||r.estado==='recibida').length,fac:S.sols.filter(s=>s.estado==='enviada').length,nd:S.nds.filter(n=>n.estado==='enviada').length,inc:S.incs.filter(i=>i.estado==='abierta').length}}

function render(){if(!ME)return;
 $('#r-prov').setAttribute('aria-pressed',S.role==='prov');$('#r-emp').setAttribute('aria-pressed',S.role==='emp');
 const sel=$('#provSel');sel.innerHTML=[...S.provs].sort((a,b)=>a.name.localeCompare(b.name)).map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');sel.value=S.prov;sel.hidden=S.role!=='prov'||ME.rol!=='gno';
 if(!tabsNow().some(t=>t[0]===S.tab))S.tab=tabsNow()[0][0];
 const c=counts();
 $('#tabs').innerHTML=tabsNow().map(([k,t])=>`<button class="tab" role="tab" id="t-${k}" aria-selected="${S.tab===k}" data-act="tab" data-v="${k}">${t}${c[k]?`<span class="cnt">${c[k]}</span>`:''}</button>`).join('');
 // En el validador no se vuelve a dibujar la vista: se perdería lo que el usuario tiene cargado en la herramienta.
 $('#view').classList.toggle('vwide',S.role==='emp'&&(S.tab==='val'||S.tab==='rel'));
 if(S.role==='emp'&&S.tab==='val'&&$('#valframe')&&VALPATH){save();return}
 $('#view').innerHTML=S.role==='prov'?avisoVencidos()+((isRU(P(S.prov))&&PVRU[S.tab])||PV[S.tab]||PVRU[S.tab])():(EVPAG[S.tab]||EVRU[S.tab]||EV[S.tab])();save();
 if(S.tab==='fac')setTimeout(histFac,0);
 if(S.tab==='rel'||S.tab==='fac')setTimeout(facDrive,0);
 if(S.tab==='med')setTimeout(medView,0);
}

/* ---------- Red de urgencias: casos y minutas ---------- */
/* Tipos de proveedor: APH, RED URGENCIAS o MULTIPLE (presta los dos servicios y ve las opciones de ambos). */
const isMulti=p=>!!p&&/m[uú]ltiple/i.test(p.cat||'');
const isRU=p=>!!p&&/urgenc/i.test(p.cat||'')&&!isMulti(p);           // solo Red de urgencias
const tieneRU=p=>!!p&&(isRU(p)||isMulti(p));                          // presta Red de urgencias
const tieneAPH=p=>!!p&&!isRU(p);                                      // presta APH
const catTxt=p=>isMulti(p)?'Múltiple (APH y Red de urgencias)':isRU(p)?'Red de urgencias':(p&&p.cat)||'APH';
const KST={abierto:['En atención (coordinación)','p-sl'],recibido:['Recibido','p-sl'],revision:['En revisión','p-warn'],devuelto:['Devuelto para corregir','p-bad'],aprobado:['Aprobado','p-ok'],no_aprobado:['No aprobado','p-bad']};
const KDOCS=['Informe médico','Orden o autorización','Resultados de laboratorio o imagen','Récipe o indicaciones','Factura proforma o presupuesto','Otro'];
const docList=c=>(c.docs||[]).map(d=>`<li>${esc(d.tipo)}: ${fileLink(d.name,d.path)}</li>`).join('')||'<li class="mut">Sin documentos</li>';
/* Casos que vienen de la app de coordinación (carpeta del caso en el Drive): datos del paciente, etapa y expediente. */
const RUET=['','Notificado','Paciente en sitio','Informe enviado','En atención','Cerrado'];
const drvLink=(id,n)=>`<a href="https://drive.google.com/file/d/${encodeURIComponent(id)}/view" target="_blank" rel="noopener">${esc(n)}</a>`;
const casoListo=c=>!c.drive||c.drive.etapa>=5||/cerrado/i.test(c.drive.estado||'');
function casoDrive(c){const d=c.drive;if(!d)return'';const ar=d.arch||[];
 return `<div class="info"><b>Paciente:</b> ${esc(d.paciente)}${d.edad?` (${esc(d.edad)} años)`:''}${d.cedula?' · C.I. '+esc(d.cedula):''} · <b>Motivo:</b> ${esc(d.motivo)} · prioridad ${esc(d.prioridad)}
 <br><b>Coordinación:</b> ${esc(d.estado||RUET[d.etapa]||'')} (etapa ${d.etapa} de 5)${d.desenlace?' · desenlace: '+esc(d.desenlace):''}${d.protocolo?' · protocolo '+esc(d.protocolo):''}${d.aseguradora?`<br><b>Cliente:</b> ${esc(d.aseguradora)}${d.colectivo&&d.colectivo!==d.aseguradora?' · '+esc(d.colectivo):''}${d.plan?' · '+esc(d.plan):''}`:''}
 ${(d.items||[]).length?`<details style="margin-top:4px"><summary class="small">Ítems realizados (${d.items.length})</summary><ul class="ul">${d.items.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></details>`:''}</div>
 <details class="full"><summary>Expediente del caso en el Drive (${ar.length+(d.informe&&!ar.some(a=>d.informe.includes(a.id))?1:0)})</summary><ul class="ul">${ar.map(a=>`<li>${esc(a.t||'Documento')}: ${drvLink(a.id,a.n)} <span class="mut small">${fd(a.f)}</span></li>`).join('')}${d.informe&&!ar.some(a=>d.informe.includes(a.id))?`<li>Informe médico: <a href="${esc(d.informe)}" target="_blank" rel="noopener">abrir</a></li>`:''}${!ar.length&&!d.informe?'<li class="mut">Sin documentos todavía</li>':''}</ul>${d.carpeta?`<p class="small" style="margin:6px 0 0"><a href="https://drive.google.com/drive/folders/${encodeURIComponent(d.carpeta)}" target="_blank" rel="noopener">Abrir la carpeta del caso</a></p>`:''}</details>`}
function casoCard(c,emp){const s=S.sols.find(x=>x.caso===c.id),dv=!!c.drive;return `<article class="card"><div><div class="mut small">${dv?`Caso de coordinación · ${esc(c.drive.id)} · notificado el ${fd(c.fecha)}`:`${esc(c.id)} · cargado el ${fd(c.fcarga)}`}${emp?' · '+esc(P(c.prov).name):''}</div><h3 style="margin:4px 0">Caso ${esc(c.caso)} · ${esc(c.servicio)}</h3>
 <div class="small">Atención del ${fd(c.fecha)}${c.ciudad?' · '+esc(c.ciudad):''} · ${c.monto==null?'<span class="mut">monto por indicar</span>':'monto '+money(c.monto)}${c.estado==='aprobado'&&c.aprobado!=null&&c.aprobado!==c.monto?` · <b>aprobado ${money(c.aprobado)}</b>`:''}</div></div>
 <div class="acts">${pill(...KST[c.estado])}${!emp&&c.estado==='abierto'?'<span class="small mut">Al cerrarse pasa solo a revisión; si se aprueba, te pediremos la factura</span>':''}${!emp&&c.estado==='devuelto'?`<button class="btn pri" data-act="newCaso" data-id="${esc(c.id)}">Corregir y reenviar</button>`:''}${emp&&['recibido','revision'].includes(c.estado)?`<button class="btn pri" data-act="revCaso" data-id="${esc(c.id)}">Revisar</button>`:''}${emp?`<button class="btn" data-act="revCaso" data-id="${esc(c.id)}" data-ver="1">Ver</button>${S.sols.some(x=>x.caso===c.id)||dv?'':delBtn('cas',c.id)}`:''}</div>
 ${c.obs&&['devuelto','no_aprobado'].includes(c.estado)?`<div class="why"><b>${c.estado==='devuelto'?'Qué corregir':'Motivo'}:</b> ${esc(c.obs)}</div>`:c.obs?`<div class="info">${esc(c.obs)}</div>`:''}
 ${s?`<div class="info">Solicitud de factura ${esc(s.id)} por ${money(s.monto)} · ${esc(SST[s.estado][0])}</div>`:''}${casoDrive(c)}
 <details class="full"><summary>${dv?'Documentos cargados en el portal':'Documentos del caso'} (${(c.docs||[]).length})</summary><ul class="ul">${docList(c)}</ul></details></article>`}
function minutaBox(m,emp){const pend=(m.acuerdos||[]).filter(a=>a.estado!=='cumplido');return `<article class="card"><div><div class="mut small">${esc(m.id)} · reunión del ${fd(m.fecha)}${emp?' · '+esc(P(m.prov).name):''}</div><h3 style="margin:4px 0">${esc(m.titulo)}</h3>
 ${m.participantes?`<div class="small mut">Participantes: ${esc(m.participantes)}</div>`:''}</div>
 <div class="acts">${m.conforme?pill('Leída y conforme · '+fd(m.conforme.fecha),'p-ok'):pill('Por confirmar','p-warn')}${!emp&&!m.conforme?`<button class="btn pri" data-act="okMin" data-id="${esc(m.id)}">Confirmar lectura</button>`:''}${emp?`<button class="btn" data-act="editMin" data-id="${esc(m.id)}">Editar</button>${delBtn('mins',m.id)}`:''}</div>
 ${m.resumen?`<p class="full" style="margin:6px 0">${esc(m.resumen)}</p>`:''}
 ${(m.acuerdos||[]).length?`<div class="full"><h3 style="margin:8px 0 6px">Acuerdos</h3><table class="stack"><thead><tr><th>Acuerdo</th><th>Responsable</th><th>Fecha límite</th><th>Estado</th></tr></thead><tbody>${m.acuerdos.map(a=>`<tr><td>${esc(a.texto)}</td><td>${esc(a.resp)}</td><td>${a.fecha?fd(a.fecha):'—'}</td><td>${a.estado==='cumplido'?pill('Cumplido','p-ok'):a.fecha&&dleft(a.fecha)<0?pill('Vencido','p-bad'):pill('Pendiente','p-warn')}</td></tr>`).join('')}</tbody></table></div>`:''}
 ${m.conforme&&m.conforme.comentario?`<div class="info"><b>Comentario del proveedor:</b> ${esc(m.conforme.comentario)}</div>`:''}
 ${m.arch?`<div class="small full">Documento: ${fileLink(m.arch,m.archPath)}</div>`:''}${pend.length&&!emp?'':''}</article>`}
function minutaGrupo(g){const m=g[0],ok=g.filter(x=>x.conforme),pend=g.filter(x=>!x.conforme);
 return `<article class="card"><div><div class="mut small">Reunión del ${fd(m.fecha)} · ${esc(m.alcance||'Varios proveedores')} · ${g.length} proveedores</div><h3 style="margin:4px 0">${esc(m.titulo)}</h3>${m.participantes?`<div class="small mut">Participantes: ${esc(m.participantes)}</div>`:''}</div>
 <div class="acts">${pill(`${ok.length} de ${g.length} confirmaron`,ok.length===g.length?'p-ok':'p-warn')}<button class="btn" data-act="editMin" data-g="${esc(m.grupo)}">Editar</button><button class="btn" data-act="mailMin" data-g="${esc(m.grupo)}">Correo a todos</button>${delBtn('mins',null,m.grupo)}</div>
 ${m.resumen?`<p class="full" style="margin:6px 0">${esc(m.resumen)}</p>`:''}
 ${(m.acuerdos||[]).length?`<details class="full"><summary>Acuerdos (${m.acuerdos.length})</summary><ul class="ul">${m.acuerdos.map(a=>`<li>${esc(a.texto)} · ${esc(a.resp)}${a.fecha?' · '+fd(a.fecha):''}${a.estado==='cumplido'?' · cumplido':''}</li>`).join('')}</ul></details>`:''}
 <details class="full"><summary>Quién confirmó (${ok.length}) y quién falta (${pend.length})</summary><ul class="ul">${ok.map(x=>`<li class="p-ok">${esc(P(x.prov).name)} · ${fd(x.conforme.fecha)}${x.conforme.comentario?' · «'+esc(x.conforme.comentario)+'»':''}</li>`).join('')}${pend.map(x=>`<li class="mut">${esc(P(x.prov).name)} · sin confirmar</li>`).join('')}</ul></details>
 ${m.arch?`<div class="small full">Documento: ${fileLink(m.arch,m.archPath)}</div>`:''}</article>`}
/* Envía el correo de una minuta a cada proveedor de la lista, uno por uno. */
function mailBulk(lista){const ej=mailFor('minuta',lista[0]),sin=lista.filter(m=>!firstEmail(P(m.prov))),adj=adjDe('minuta',lista[0]);
 modal(`<form><h2 style="margin-bottom:6px">Enviar la minuta por correo</h2><p class="small">Se enviará un correo a <b>${lista.length-sin.length} proveedores</b>, cada uno con su nombre en el saludo.${sin.length?` ${sin.length} no tienen correo registrado: ${esc(sin.map(m=>P(m.prov).name).join(', '))}.`:''}</p>
 <label>Copia<input name="cc" value="${esc(S.cfg.cc||'')}"></label><label>Asunto<input name="subject" value="${esc(ej.subject)}" required></label><label>Mensaje (puedes editarlo)<textarea name="body" rows="11" required>${esc(ej.body)}</textarea></label><p class="small mut" style="margin:-4px 0 8px">Este es el mensaje de ${esc(P(lista[0].prov).name)}. Lo que cambies se envía a todos; el saludo con el nombre se ajusta solo a cada proveedor.</p>
 ${adj.length?`<div><b class="small">Adjuntos</b>${adj.map((a,i)=>`<label class="chk" style="margin:4px 0"><input type="checkbox" name="adj${i}" checked><span>📎 ${fileLink(a.name,a.path)}</span></label>`).join('')}</div>`:''}
 <div id="mailmsg" aria-live="polite"></div><div class="foot"><button type="button" class="btn" data-act="close">Cerrar</button><button class="btn pri" type="submit" id="msend">Enviar a ${lista.length-sin.length}</button></div></form>`,async f=>{
 const fd0=new FormData(f),cc=fd0.get('cc'),ad=adj.filter((a,i)=>fd0.get('adj'+i)),msg=$('#mailmsg'),btn=$('#msend');btn.disabled=true;let ok=0;const err=[];
 // El texto editado se usa para todos; solo se cambia el saludo («Buenos días, <nombre>:») por el de cada proveedor.
 const saludo=p=>`Buenos días, ${p.contacto||p.name}:`,sal0=saludo(P(lista[0].prov)),asunto=String(fd0.get('subject')||ej.subject),cuerpo=String(fd0.get('body')||ej.body);
 for(const m of lista){const p=P(m.prov);if(!firstEmail(p))continue;const c={...mailFor('minuta',m),subject:asunto,body:cuerpo.split(sal0).join(saludo(p))};msg.innerHTML=`<div class="aibox">Enviando ${ok+err.length+1} de ${lista.length-sin.length}…</div>`;
  try{await fn('correo',{to:c.to,cc,subject:c.subject,body:c.body,adj:ad});ok++;(m.mails=m.mails||[]).push({fecha:today(),asunto:c.subject,via:'correo'})}catch(e){err.push(p.name+' ('+e.message+')')}}
 save();msg.innerHTML=`<div class="aibox ${err.length?'warn':'ok'}">Enviados: ${ok}${ad.length?` con ${ad.length} adjunto(s)`:''}.${err.length?' No se pudieron enviar: '+esc(err.join('; ')):''}</div>`;btn.textContent='Listo'})}
/* ---------- Pagos ---------- */
const pagSols=g=>(g.sols||[]).map(id=>S.sols.find(s=>s.id===id)).filter(Boolean);
const ndDe=s=>s&&s.fac?S.nds.find(n=>n.prov===s.prov&&n.fac===s.fac.num):null;
const teDe=s=>s.fac&&s.fac.tasa?r4(s.fac.tasa):(x=>x?r4(x.v):0)(rateOn(s.fac?s.fac.fecha:s.fecha));
function pagoCard(g,emp){const l=pagSols(g),p=P(g.prov),nds=l.map(ndDe),porEmitir=nds.filter(n=>n&&['solicitada','rechazada'].includes(n.estado)).length;
 return `<article class="card"><div><div class="mut small">${esc(g.id)}${emp?' · '+esc(p.name):''}${g.origen?' · '+esc(g.origen):''}</div><h3 style="margin:4px 0">Pago del ${fd(g.fecha)} · ${bs(g.bs)}</h3>
 <div class="small">${money(g.usd)} a tasa BCV ${nf(g.tasa,4)}${g.banco?' · '+esc(g.banco):''}${g.ref?' · referencia '+esc(g.ref):''} · ${l.length} factura${l.length===1?'':'s'}</div></div>
 <div class="acts">${porEmitir?pill(`${porEmitir} nota${porEmitir>1?'s':''} de débito por emitir`,'p-warn'):nds.some(Boolean)?pill('Notas de débito al día','p-ok'):pill('Sin diferencial','p-sl')}${g.arch?`<button class="btn" data-act="open" data-path="${esc(g.archPath||'')}">Comprobante</button>`:''}${emp?`<button class="btn" data-act="mailPago" data-id="${esc(g.id)}">Correo</button>${delBtn('pags',g.id)}`:''}</div>
 ${g.nota?`<div class="info">${esc(g.nota)}</div>`:''}
 <div class="full scroll"><table class="stack"><thead><tr><th>Factura</th><th class="num">USD</th><th class="num">Tasa emisión</th><th class="num">Bs. pagados</th><th class="num">Diferencial</th><th>Nota de débito</th></tr></thead><tbody>${l.map(s=>{const n=ndDe(s),te=teDe(s);
  return `<tr><td>${esc(s.fac?s.fac.num:s.id)}<div class="mut small">${isG(s)?esc(gTxt(s)):s.rel?'Rel. '+esc(s.rel):s.caso?'Caso':esc(s.id)}${s.fac?' · emitida '+fd(s.fac.fecha):''}</div></td><td class="num">${money(s.monto)}</td><td class="num">${te?nf(te,4):'—'}</td><td class="num">${bs(Math.round(s.monto*g.tasa*100)/100)}</td><td class="num">${n?bs(n.bs):'—'}</td>
  <td>${n?`${pill(...NST[n.estado])}${n.num?`<div class="mut small">N.º ${esc(n.num)}</div>`:''}${!emp&&['solicitada','rechazada'].includes(n.estado)?`<div style="margin-top:6px"><button class="btn pri" data-act="upNd" data-id="${esc(n.id)}">Cargar nota de débito</button></div>`:''}${n.estado==='rechazada'&&n.motivo?`<div class="small p-bad">${esc(n.motivo)}</div>`:''}`:'<span class="mut small">No aplica</span>'}</td></tr>`}).join('')}</tbody></table></div></article>`}
const PVRU={
inicio(){const p=P(S.prov),ms=[...mine(S.mins)].sort((a,b)=>b.fecha.localeCompare(a.fecha)),m=ms[0],ex=expOf(S.prov),ok=ex.filter(r=>['vigente','recibido','porvencer','noaplica','opcional'].includes(dst(r))).length,pct=Math.round(ok/ex.length*100),
  acu=ms.flatMap(x=>(x.acuerdos||[]).filter(a=>a.estado!=='cumplido'&&/prov/i.test(a.resp)).map(a=>({...a,min:x}))),
  todo=[...ms.filter(x=>!x.conforme).map(x=>[`Confirmar la minuta del ${fd(x.fecha)}: ${x.titulo}`,'min']),...mine(S.cas).filter(c=>c.estado==='devuelto').map(c=>[`Corregir el caso ${c.caso}`,'cas']),...mine(S.sols).filter(x=>x.estado==='pendiente'||x.estado==='rechazada').map(x=>[`Cargar factura de ${x.id} (${money(x.monto)})`,'fac']),...mine(S.nds).filter(x=>x.estado==='solicitada'||x.estado==='rechazada').map(x=>[`Emitir nota de débito de la factura ${x.fac} (${bs(x.bs)})`,'nd']),...mine(S.incs).filter(x=>x.estado==='esperando').map(x=>[`Responder incidencia ${x.id}`,'inc'])];
 return `<section class="hero"><div><div class="grade"><div class="letter cB" aria-hidden="true">RU</div><div><div class="mut small">${esc(p.id)}${p.rif?' · RIF '+esc(p.rif):''}</div><h2 style="margin:6px 0 8px">${esc(p.name)}</h2>
  <div class="btns" style="font-weight:600;align-items:center">Red de urgencias ${statTag(p.status)}</div></div></div>
  <div class="facts"><span><b>Base:</b> ${esc(p.ciudad||'')}${p.estado?', '+esc(p.estado):''}</span>${p.horario?`<span><b>Horario:</b> ${esc(p.horario)}</span>`:''}</div></div>
  <div><h3 style="margin-bottom:10px">Última minuta</h3>${m?`<p style="margin:0"><b>${esc(m.titulo)}</b> · ${fd(m.fecha)}</p><p class="small" style="margin:6px 0">${esc(m.resumen||'')}</p>${acu.length?`<p class="small"><b>${acu.length} acuerdo${acu.length>1?'s':''} pendiente${acu.length>1?'s':''} de tu parte.</b></p>`:''}<button class="btn" data-act="tab" data-v="min">Ver minutas</button>`:'<p class="mut">Todavía no hay minutas publicadas.</p>'}</div></section>
 <div class="grid2"><div class="panel"><h3>Requiere tu atención</h3>${todo.length?`<ul class="list">${todo.map(([t,tab])=>`<li><span>${esc(t)}</span><button class="btn" data-act="tab" data-v="${tab}">Ir</button></li>`).join('')}</ul>`:`<p class="mut">No tienes trámites pendientes.</p>`}</div>
 <div class="panel"><h3>Mi expediente</h3><p style="margin:10px 0 0"><b>${ok} de ${ex.length} documentos al día</b> (${pct} %)</p><div class="prog"><i style="width:${pct}%"></i></div><button class="btn" data-act="tab" data-v="exp">Ver expediente</button></div></div>`},
cas(){const l=[...mine(S.cas)].sort((a,b)=>(b.fcarga||'').localeCompare(a.fcarga||''));
 return `<div class="head"><div><h2>Casos</h2><p class="mut small" style="margin:6px 0 0">Aquí ves los casos que te envía la coordinación de Nueve Once, con su expediente. No tienes que cargar nada: cuando coordinación cierra el caso, su expediente queda completo y pasa solo a revisión. Si se aprueba, te pedimos la factura de ese caso en Facturas. Si atendiste un caso que no aparece aquí, puedes cargarlo tú.</p></div><button class="btn pri" data-act="newCaso">Cargar caso</button></div>
 ${l.length?`<div class="cards">${l.map(c=>casoCard(c,false)).join('')}</div>`:'<div class="empty">Aún no tienes casos.</div>'}`},
min(){const l=[...mine(S.mins)].sort((a,b)=>b.fecha.localeCompare(a.fecha));
 return `<div class="head"><div><h2>Minutas</h2><p class="mut small" style="margin:6px 0 0">Acuerdos de las reuniones con Grupo Nueve Once. Confirma que leíste cada minuta y cumple los acuerdos a tu cargo.</p></div></div>
 ${l.length?`<div class="cards">${l.map(m=>minutaBox(m,false)).join('')}</div>`:'<div class="empty">Todavía no hay minutas.</div>'}`}
};
/* Validador de relaciones: herramienta propia del equipo (HTML), guardada en el almacenamiento privado (carpeta gno/, solo equipo interno). */
let VALHTML=null,VALPATH=null;
/* Puente portal ↔ herramienta. La herramienta pide al visor de Claude «downloads» (descargas) y «mcp» (la hoja
   «Aprobados» de Google Sheets). Dentro del portal ese visor no existe, así que el portal le ofrece lo mismo:
   - la relación corregida generada de una relación del portal se carga en esa relación (zona «corregida»);
   - el historial de casos aprobados vive en la tabla casos_aprobados (reemplaza la hoja de Drive). */
const VAL_HDR=['Proveedor','Archivo de relación','Fecha del Servicio','N° Caso','Cédula Paciente','Nombre Paciente','Tipo de Servicio','Turno','Clasificación según Distancia','Monto USD','Cédula Titular','Nombre Titular','Fecha de aprobación','Clave (no editar)'];
const VAL_HIST_URL='https://docs.google.com/spreadsheets/d/portal-casos-aprobados-gno/edit';
function valDoc(h){const b=`<script>window.claude={use:async function(n){var p=window.parent&&window.parent.__valBridge;return p?p(n,window):null}};try{localStorage.setItem('validador_drive_url_v1','${VAL_HIST_URL}')}catch(e){}<\/script><style>.page{max-width:none!important}body{padding:14px 10px 40px!important}.table-wrap table{min-width:1080px!important}#drive-url-input,#drive-clear-btn,#rel-dz,.previas-panel{display:none!important}.rel-files:not(:has(.file-loaded))::before{content:"Aún no hay relaciones. Tráelas desde el portal con «Pasar al validador» (arriba) o con el botón «Validar» de la pestaña Relaciones.";display:block;padding:14px 16px;border:1px dashed #c8d0dc;border-radius:10px;color:#5b6575;font-size:13px}</style>`;
 h=h.replace('function driveParseValues(values, provFallback){',"window.__valImpRel=function(buf,archivo,fecha){const wb=XLSX.read(buf,{type:'array',cellDates:true});const nm=wb.SheetNames.find(n=>/relaci[oó]n\\s*corregida/i.test(n))||wb.SheetNames[0];const values=XLSX.utils.sheet_to_json(wb.Sheets[nm],{header:1,raw:true,defval:null});const det=detectRelacionColumns(values);if(!det)return null;const rows=extractRelacionRows(values,det.hIdx,det.col);const prov=findLabelValue(values,'ALIADO COMERCIAL',det.hIdx)||'';return{prov,filas:rows.map(row=>{const key=driveKeyOfRow(row);return[prov,archivo,row.fecha?fmtDate(row.fecha):'',row.caso==null?'':String(row.caso),row.cedPaciente==null?'':String(row.cedPaciente),String(row.nomPaciente||''),row.tipo||'',String(row.turno||''),row.distancia||'',row.monto==null?'':row.monto,row.cedTitular==null?'':String(row.cedTitular),String(row.nomTitular||''),fecha||'',key]})}};function driveParseValues(values, provFallback){").replace('const filename = `relacion_corregida_','window.__valRf=rf.fileName;try{const _p=window.parent&&window.parent.__valPend,_l=rf.providerConfirmed||rf.providerRaw||rf.fileName,_s=semanaRelacionOf(rf),_r=(rf._results||[]);if(_p)_p({archivo:rf.fileName,filas:_r.filter(isUnresolved).map(x=>({key:driveKeyOfRow(x.row),vals:buildErrorRow(x,_l,_s)})),todas:_r.map(x=>driveKeyOfRow(x.row))})}catch(_e){console.error(_e)}const filename = `relacion_corregida_')
  .replace('function renderAll(){','window.__valState=state;window.__valRender=function(){renderAll()};function renderAll(){').replace(/Drive conectado:/g,'Historial del portal conectado:').replace(/no se pudo guardar en Drive:/g,'no se pudo guardar en el historial del portal:').replace(/`Drive: \$\{dr\.added\}/g,'`Historial del portal: ${dr.added}').replace(/'Drive: esta relación/g,"'Historial: esta relación").replace('Historial de casos aprobados (Google Drive / archivo)','Historial de casos aprobados (portal)').replace('Pega el enlace de la <b>Hoja de cálculo de Google</b> donde se guardan los casos ya aprobados.','En el portal este historial se conecta solo: son los casos aprobados guardados en el portal.').replace(' y cada vez que generes una relación corregida se agregan ahí',' y cada vez que generes una relación corregida se agregan al portal');
 return /<head[^>]*>/i.test(h)?h.replace(/<head[^>]*>/i,m=>m+b):b+h}
/* Casos pendientes por auditar: filas «sin resolver» (Pendiente o No aprobado) de cada relación corregida generada,
   en el formato del reporte «PENDIENTES POR AUDITAR» de la herramienta. Se guardan en casos_pendientes y se
   descargan en Excel. Si el caso luego se resuelve (otra corregida lo aprueba) queda marcado como resuelto. */
window.__valPend=async o=>{try{const relId=(S.valMap||{})[o.archivo]||null,r=relId&&S.rels.find(x=>x.id===relId),T=()=>SB.from('casos_pendientes'),now=new Date().toISOString(),por=(SESSION&&SESSION.user&&SESSION.user.email)||'';
 const pend=new Set(o.filas.map(f=>f.key));
 const filas=o.filas.map(f=>{const cols=Object.keys(f.vals),pv=r?r.prov:(S.provs.find(x=>valN(x.name)===valN(f.vals['Proveedor']))||{}).id||null;
  return{id:f.key,prov_id:pv,data:{cols,vals:cols.map(c=>f.vals[c]==null?'':f.vals[c]),rel:relId,sem:r?r.sem:'',archivo:o.archivo,at:now,por,resuelto:null}}});
 if(filas.length){const {error}=await T().upsert(filas,{onConflict:'id'});if(error)throw error}
 const ok=[...new Set(o.todas)].filter(k=>!pend.has(k));
 for(let i=0;i<ok.length;i+=200){const {data}=await T().select('id,prov_id,data').in('id',ok.slice(i,i+200));for(const x of data||[])if(!x.data.resuelto){x.data.resuelto=now;await T().update({data:x.data}).eq('id',x.id)}}
 await valPendCont();if(filas.length)toast(`${filas.length} caso(s) pendientes guardados para el reporte`)}catch(e){console.error(e);toast('No se pudieron guardar los casos pendientes: '+(e.message||e))}};
async function valPendTodos(){const out=[];for(let i=0;;i+=1000){const {data,error}=await SB.from('casos_pendientes').select('id,prov_id,data').order('id').range(i,i+999);if(error)throw error;out.push(...data);if(data.length<1000)break}return out}
async function valPendCont(){try{const l=await valPendTodos();S.valPend2=l;const n=l.filter(x=>!x.data.resuelto).length,h=$('#valpendn');if(h)h.textContent=n;valSelPer($('[data-vpmes]'),$('[data-vpsem]'),l.map(valPerPend))}catch(e){const h=$('#valpendn');if(h)h.textContent='—'}}
/* Mes y semana de la RELACIÓN (no de la fecha del servicio): así todos los casos de una relación quedan juntos.
   Se lee «Semana del dd/mm/aaaa al dd/mm/aaaa» (de la relación o del nombre del archivo) o «SEMANA N (dd AL dd)»
   (numeración del Drive: N = semana ISO − 1). El mes es el del día central de la semana. Si no hay semana, se usa la fecha de respaldo. */
const VAL_MESES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
function valPeriodo(textos,resp){const t=textos.filter(Boolean).join(' | '),d2=d=>String(d.getUTCDate()).padStart(2,'0')+'/'+String(d.getUTCMonth()+1).padStart(2,'0'),D=(a,m,dd)=>new Date(Date.UTC(+a,+m-1,+dd));
 let ini=null,fin=null;const m1=t.match(/semana del (\d{1,2})[\/ .-](\d{1,2})[\/ .-](\d{4}) al (\d{1,2})[\/ .-](\d{1,2})[\/ .-](\d{4})/i);
 if(m1){ini=D(m1[3],m1[2],m1[1]);fin=D(m1[6],m1[5],m1[4])}
 else{const m2=t.match(/semana (\d{1,2}) \((\d{1,2}) al (\d{1,2})\)/i),r=valFechaRef(resp);if(m2&&r){let y=r.getUTCFullYear();const lun=a=>{const j4=new Date(Date.UTC(a,0,4)),l=new Date(j4-((j4.getUTCDay()+6)%7)*864e5);return new Date(+l+(+m2[1])*7*864e5)};
   let l=lun(y);if(Math.abs(l-r)>180*864e5)l=lun(l>r?y-1:y+1);const aj=[0,-7,7,-6,6,-1,1].map(k=>new Date(+l+k*864e5)).find(d=>d.getUTCDate()===+m2[2]);if(aj)l=aj;ini=l;fin=new Date(+l+6*864e5)}}
 if(ini&&!isNaN(ini)&&fin&&!isNaN(fin)){const c=new Date((+ini+ +fin)/2),mes=`${c.getUTCFullYear()}-${String(c.getUTCMonth()+1).padStart(2,'0')}`;
  return{mes,mesTxt:`${VAL_MESES[c.getUTCMonth()]} ${c.getUTCFullYear()}`,sem:ini.toISOString().slice(0,10),semTxt:`Semana del ${d2(ini)} al ${d2(fin)}`}}
 const r=valFechaRef(resp);if(!r)return{mes:'0000-00',mesTxt:'Sin fecha',sem:'',semTxt:'Sin semana'};
 return{mes:`${r.getUTCFullYear()}-${String(r.getUTCMonth()+1).padStart(2,'0')}`,mesTxt:`${VAL_MESES[r.getUTCMonth()]} ${r.getUTCFullYear()}`,sem:'',semTxt:'Sin semana'}}
function valFechaRef(v){if(!v)return null;const s=String(v);let m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);return m?new Date(Date.UTC(+m[3],+m[2]-1,+m[1])):null}
const valPerPend=x=>{const c=x.data.cols||[],v=x.data.vals||[];return valPeriodo([x.data.sem,x.data.archivo],x.data.at||v[c.indexOf('Fecha')])};
const valPerAp=x=>{const v=x.data.vals||[];return valPeriodo([x.data.sem,v[1]],v[12]||x.data.at||v[2])};
/* Llena un par de selectores Mes / Semana con los periodos dados; la lista de semanas depende del mes elegido. */
function valSelPer(selM,selS,pers,alCambiar){if(!selM||!selS)return;const meses=new Map();pers.forEach(p=>{if(!meses.has(p.mes))meses.set(p.mes,{txt:p.mesTxt,sem:new Map()});if(p.sem||p.semTxt)meses.get(p.mes).sem.set(p.sem,p.semTxt)});
 const curM=selM.value,ordM=[...meses.keys()].sort().reverse();selM.innerHTML='<option value="">Todos los meses</option>'+ordM.map(k=>`<option value="${esc(k)}" ${k===curM?'selected':''}>${esc(meses.get(k).txt)}</option>`).join('');
 const semOpts=()=>{const cur=selS.value,mm=meses.get(selM.value);selS.disabled=!mm;selS.innerHTML='<option value="">Todas las semanas</option>'+(mm?[...mm.sem.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([k,t])=>`<option value="${esc(k)}" ${k===cur?'selected':''}>${esc(t)}</option>`).join(''):'')};
 semOpts();if(!selM.dataset.wired){selM.dataset.wired=1;selM.addEventListener('change',()=>{selS.value='';semOpts();alCambiar&&alCambiar()});selS.addEventListener('change',()=>alCambiar&&alCambiar())}}
const valPasaPer=(p,mes,sem)=>(!mes||p.mes===mes)&&(!sem||p.sem===sem);
/* Ver los casos guardados (aprobados o pendientes) en una tabla con búsqueda, filtro por proveedor y descarga. */
function valTabla(titulo,nota,cols,rows,hoja,archivo,pers,ini){const iP=cols.indexOf('Proveedor'),provs=[...new Set(rows.map(r=>r[iP]).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),'es'));
 modal(`<div><h2 style="margin-bottom:4px">${esc(titulo)}</h2><p class="small mut" style="margin:0 0 10px">${nota}</p>
 <div class="btns" style="margin-bottom:10px;flex-wrap:wrap"><input type="search" data-vtq placeholder="Buscar paciente, cédula, N° de caso…" style="flex:1;min-width:220px">
 ${pers?'<select data-vtm aria-label="Mes de la relación"></select><select data-vts aria-label="Semana de la relación"></select>':''}<select data-vtp><option value="">Todos los proveedores (${provs.length})</option>${provs.map(p=>`<option>${esc(p)}</option>`).join('')}</select>
 <button type="button" class="btn pri" data-vtx>Descargar Excel</button></div>
 <div class="small mut" data-vtn></div><div style="overflow:auto;max-height:60vh;border:1px solid var(--line);border-radius:8px"><table style="font-size:12.5px"><thead><tr>${cols.map(c=>`<th style="white-space:nowrap">${esc(c)}</th>`).join('')}</tr></thead><tbody data-vtb></tbody></table></div>
 <div class="foot"><button type="button" class="btn" data-act="close">Cerrar</button></div></div>`,null,true);
 const m=$('#modal'),q=m.querySelector('[data-vtq]'),sp=m.querySelector('[data-vtp]'),sm=m.querySelector('[data-vtm]'),ss=m.querySelector('[data-vts]');let vis=rows;
 if(pers){sm.innerHTML=`<option value="${esc((ini||{}).mes||'')}"></option>`;sm.value=(ini||{}).mes||'';valSelPer(sm,ss,pers,()=>pinta());if(ini&&ini.sem){ss.value=ini.sem}}
 const pinta=()=>{const t=valN(q.value),pv=sp.value,fm=sm?sm.value:'',fs=ss?ss.value:'';vis=rows.filter((r,i)=>(!pv||r[iP]===pv)&&(!pers||valPasaPer(pers[i],fm,fs))&&(!t||valN(r.join(' ')).includes(t)));
  m.querySelector('[data-vtn]').textContent=`${vis.length} de ${rows.length} caso(s)`+(vis.length>500?' · se muestran los primeros 500 (el Excel trae todos)':'');
  m.querySelector('[data-vtb]').innerHTML=vis.slice(0,500).map(r=>`<tr>${r.map(v=>`<td style="white-space:nowrap">${esc(v==null?'':String(v))}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${cols.length}" class="mut">No hay casos con ese filtro.</td></tr>`};
 q.addEventListener('input',pinta);sp.addEventListener('change',pinta);pinta();
 m.querySelector('[data-vtx]').addEventListener('click',async()=>{try{await loadXLSX();const ws=XLSX.utils.aoa_to_sheet([cols,...vis]);ws['!cols']=cols.map(c=>({wch:/Nombre|Detalle|SOLICITUD|ESTATUS|Archivo|Proveedor/.test(c)?32:15}));const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,hoja);XLSX.writeFile(wb,`${archivo}_${today()}.xlsx`)}catch(e){toast('No se pudo generar el Excel: '+(e.message||e))}})}
/* Entrega de la factura en físico: solo el equipo interno la marca (el trigger guardia no deja al proveedor
   cambiar «fisico» en solicitudes, y facturas_hist es de solo lectura para el proveedor). */
const fisTxt=f=>`Entregada el ${fd(f.fecha)}${f.por?' · '+esc(f.por.split('@')[0]):''}`;
function fisCell(x,act){if(!x.fac)return '<span class="mut small">—</span>';return x.fisico?`<span class="pill p-ok">✔ Entregada</span><div class="mut small">${fd(x.fisico.fecha)}</div><button class="btn" style="margin-top:4px" data-act="${act}" data-id="${esc(x.id)}">Desmarcar</button>`:`<button class="btn" data-act="${act}" data-id="${esc(x.id)}">Marcar entregada</button>`}
/* ---------- Historial contable de facturas (tabla facturas_hist) ----------
   Facturas y notas de débito de proveedores APH / Red de Urgencias tomadas del asiento contable (Odoo, hoja Sheet1,
   columna «Estado del pago»): Pagado → pagada; Pagado parcialmente / Sin pagar → no pagada. Desde 01/09/2026.
   Cada proveedor ve solo las suyas (RLS). Las facturas que ya están en el portal (solicitudes) no se repiten.
   id = (prov_id o 'X:'+nombre contable)|F o N|número|fecha|monto. */
const FH_DESDE='2026-09-01',FH_ALIAS={'JAVIER STEFANELLI ARRECHEDERA':'PROV-046','AMBULANCIAS Y ATENCION MEDICA A.A.M. C.A.':'PROV-022','OLBERTH DAVID BARAZARTE GONZALEZ':'PROV-050','ATENCION MEDICA FAMILIAR, C.A.':'PROV-013','UBALDO RAMON SOSA PAREDES':'PROV-048','CENTRO CLINICO LOS CEDROS, C.A.':'PROV-071','CENTRO POLIESPECIALISTICO DAY HOSPITAL, C.A.':'PROV-089','CLINICA CALICANTO C.A':'PROV-087','CLINICA DE ESPECIALIDADES MEDICAS LOS LLANOS C,A.':'PROV-070','CLINICA LOS COLORADOS C A':'PROV-086','I.D.B. MED, C.A.':'PROV-078','CLINICA IDB CABUDARE, C.A.':'PROV-078','INVERSIONES MDICALCLIN, C.A.':'PROV-010','POLICLINICA DEL ZULIANO, C.A':'PROV-066','POLICLINICA PARAGUANA, C. A':'PROV-081','ASOCIACION CIVIL FEDERICO OZANAM':'PROV-074','HOSPITAL CLÍNICAS DEL ESTE, S.C.':'PROV-072','INSTITUTO DE SALUD Y ATENCION MEDICA INTEGRAL, C.A. (ISAMICA)':'PROV-073'};
let FH=null;
async function histFac(){const v=$('#view');if(!v||S.tab!=='fac')return;let box=$('#fhist');if(!box){box=document.createElement('div');box.id='fhist';box.className='panel';box.style.marginTop='18px';v.appendChild(box)}
 if(!FH){box.innerHTML='<p class="mut small">Cargando historial de facturas…</p>';try{const l=[];for(let i=0;;i+=1000){const {data,error}=await SB.from('facturas_hist').select('id,prov_id,data').order('id').range(i,i+999);if(error)throw error;l.push(...data);if(data.length<1000)break}FH=l}catch(e){box.innerHTML='<p class="mut small">No se pudo leer el historial de facturas ('+esc(e.message||e)+').</p>';return}}
 pintaHist()}
function fhProv(x){return x.prov_id?P(x.prov_id).name:x.data.nombre}
function pintaHist(){const box=$('#fhist');if(!box)return;const emp=S.role==='emp',f=S.fhf||{};
 const base=emp?FH:FH.filter(x=>x.prov_id===S.prov);
 const l=base.filter(x=>(!f.fi||(x.data.tipo==='Factura'&&(f.fi==='si')===!!x.data.fisico))&&(!f.e||x.data.estado===f.e)&&(!f.t||x.data.tipo===f.t)&&(!f.p||(x.prov_id||'X:'+x.data.nombre)===f.p)&&(!f.q||valN(x.data.num+' '+fhProv(x)).includes(valN(f.q)))).sort((a,b)=>String(b.data.fecha).localeCompare(String(a.data.fecha)));
 const tot=(arr,e)=>arr.filter(x=>x.data.estado===e),np=tot(base,'no pagada'),pg=tot(base,'pagada');
 const provs=emp?[...new Map(FH.map(x=>[x.prov_id||'X:'+x.data.nombre,fhProv(x)])).entries()].sort((a,b)=>a[1].localeCompare(b[1],'es')):[];
 box.innerHTML=`<div class="head" style="margin-bottom:8px"><div><h3 style="margin:0">Historial de facturas (contabilidad)</h3><p class="mut small" style="margin:4px 0 0">Facturas y notas de débito registradas en contabilidad desde el ${fd(FH_DESDE)}. Pagadas: <b>${pg.length}</b> (${money(pg.reduce((t,x)=>t+(+x.data.monto||0),0))}) · No pagadas: <b style="color:var(--bad,#b42318)">${np.length}</b> (${money(np.reduce((t,x)=>t+(+x.data.monto||0),0))}).${emp?' «No pagada» incluye las pagadas parcialmente.':''}</p></div>
 ${emp?'<div class="btns"><label class="btn">Actualizar desde Excel contable<input type="file" accept=".xlsx" data-fhimp hidden></label></div>':''}</div>
 <div class="btns" style="flex-wrap:wrap;margin-bottom:8px"><input type="search" data-fh="q" value="${esc(f.q||'')}" placeholder="Buscar N° de factura${emp?' o proveedor':''}…" style="min-width:200px">
 <select data-fh="e"><option value="">Todas</option><option value="pagada" ${f.e==='pagada'?'selected':''}>Pagadas</option><option value="no pagada" ${f.e==='no pagada'?'selected':''}>No pagadas</option></select>
 <select data-fh="fi"><option value="">Físico: todas</option><option value="si" ${f.fi==='si'?'selected':''}>Entregadas en físico</option><option value="no" ${f.fi==='no'?'selected':''}>Sin entregar en físico</option></select>
 <select data-fh="t"><option value="">Facturas y notas de débito</option><option ${f.t==='Factura'?'selected':''}>Factura</option><option ${f.t==='Nota de débito'?'selected':''}>Nota de débito</option></select>
 ${emp?`<select data-fh="p"><option value="">Todos los proveedores (${provs.length})</option>${provs.map(([k,n])=>`<option value="${esc(k)}" ${f.p===k?'selected':''}>${esc(n)}${k.startsWith('X:')?' (no está en el portal)':''}</option>`).join('')}</select>`:''}</div>
 <div id="fhmsg"></div><div class="small mut" style="margin-bottom:4px">${l.length} documento(s)${l.length>300?' · se muestran los primeros 300':''}</div>
 <div style="overflow:auto;max-height:520px"><table><thead><tr>${emp?'<th>Proveedor</th>':''}<th>Tipo</th><th>N°</th><th>Fecha</th><th>Vence</th><th class="num">Monto USD</th><th>Estado</th><th>Físico</th></tr></thead><tbody>
 ${l.slice(0,300).map(x=>`<tr>${emp?`<td>${esc(fhProv(x))}</td>`:''}<td>${esc(x.data.tipo)}</td><td>${esc(x.data.num)}</td><td>${fd(x.data.fecha)}</td><td>${fd(x.data.venc)}</td><td class="num">${money(+x.data.monto||0)}</td><td><span class="pill ${x.data.estado==='pagada'?'p-ok':'p-bad'}">${x.data.estado==='pagada'?'Pagada':'No pagada'}</span>${x.data.estado_contable==='Pagado parcialmente'?' <span class="small mut">(parcial)</span>':''}</td><td>${x.data.tipo!=='Factura'?'<span class="mut small">—</span>':emp?fisCell({id:x.id,fac:1,fisico:x.data.fisico},'fhFisico'):x.data.fisico?`<span class="p-ok small">✔ ${fisTxt(x.data.fisico).replace(/ · .*/,'')}</span>`:'<span class="p-warn small">Pendiente</span>'}</td></tr>`).join('')||`<tr><td colspan="8" class="mut">No hay documentos con ese filtro.</td></tr>`}</tbody></table></div>`}
document.addEventListener('input',ev=>{const t=ev.target;if(t.matches&&t.matches('[data-fh="q"]')){S.fhf={...(S.fhf||{}),q:t.value};const pos=t.selectionStart;pintaHist();const n=$('[data-fh="q"]');if(n){n.focus();n.setSelectionRange(pos,pos)}}});
document.addEventListener('change',ev=>{const t=ev.target;if(t.matches&&t.matches('select[data-fh]')){S.fhf={...(S.fhf||{}),[t.dataset.fh]:t.value};pintaHist()}
 else if(t.matches&&t.matches('[data-fhimp]')&&t.files&&t.files[0]){const f=t.files[0];t.value='';fhImportar(f)}});

/* ---------- Archivos guardados a mano en el Drive «FACTURAS.» (tabla archivos_drive) ----------
   El Apps Script lee la carpeta cada hora (función drivefacturas). Lo que copió el propio portal no se repite.
   Relaciones en la pestaña Relaciones; facturas, notas y otros en Facturas. El equipo abre el archivo en el Drive
   y asigna el proveedor a las carpetas que no se reconocieron; el proveedor ve solo lo suyo (RLS). */
let DRV=null,DRVSYNC=null;
const drvNorm=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
const drvEsRel=x=>/^Relaci/.test(x.data.clase);
async function facDrive(){const v=$('#view');if(!v||!['rel','fac'].includes(S.tab))return;let box=$('#fdrive');if(!box){box=document.createElement('div');box.id='fdrive';box.className='panel';box.style.marginTop='18px';const h=$('#fhist');h?v.insertBefore(box,h):v.appendChild(box)}
 if(!DRV){box.innerHTML='<p class="mut small">Cargando archivos del Drive…</p>';try{const l=[];for(let i=0;;i+=1000){const {data,error}=await SB.from('archivos_drive').select('id,prov_id,data').order('id').range(i,i+999);if(error)throw error;l.push(...data);if(data.length<1000)break}DRV=l;
  if(S.role==='emp'){const {data}=await SB.from('catalogo').select('data').eq('id','facsync').maybeSingle();DRVSYNC=data&&data.data||null}}catch(e){box.innerHTML='<p class="mut small">No se pudieron leer los archivos del Drive ('+esc(e.message||e)+').</p>';return}}
 pintaDrv()}
function pintaDrv(){const box=$('#fdrive');if(!box||!DRV)return;const emp=S.role==='emp',rel=S.tab==='rel',f=S.dvf||{};
 const base=DRV.filter(x=>rel?drvEsRel(x):!drvEsRel(x)).filter(x=>emp||(x.prov_id===S.prov&&!x.data.portal));
 if(!emp&&!base.length){box.remove();return}
 const sems=[...new Set(base.map(x=>x.data.semana).filter(Boolean))].sort((a,b)=>(+(b.match(/\d+/)||[0])[0])-(+(a.match(/\d+/)||[0])[0]));
 const l=base.filter(x=>(!f.o||(f.o==='portal')===!!x.data.portal)&&(!f.s||x.data.semana===f.s)&&(!f.p||(f.p==='-'?!x.prov_id:x.prov_id===f.p))&&(!f.c||x.data.clase===f.c)&&(!f.q||drvNorm(x.data.nombre+' '+x.data.carpeta+' '+(x.prov_id?P(x.prov_id)?.name:'')).includes(drvNorm(f.q)))).sort((a,b)=>String(b.data.creado).localeCompare(String(a.data.creado)));
 const provs=emp?[...new Set(base.map(x=>x.prov_id).filter(Boolean))].map(id=>[id,(P(id)||{name:id}).name]).sort((a,b)=>a[1].localeCompare(b[1],'es')):[];
 const sinP=emp?[...new Map(DRV.filter(x=>!x.prov_id).map(x=>[x.data.prov_nombre,x.data.carpeta])).entries()]:[];
 const clases=[...new Set(base.map(x=>x.data.clase))];
 const titulo=emp?(rel?'Relaciones en el Drive (carpeta FACTURAS)':'Facturas y notas en el Drive (carpeta FACTURAS)'):(rel?'Relaciones guardadas en el Drive':'Facturas y notas guardadas en el Drive');
 box.innerHTML=`<div class="head" style="margin-bottom:8px"><div><h3 style="margin:0">${titulo}</h3><p class="mut small" style="margin:4px 0 0">${emp?`Todo lo que está en la carpeta FACTURAS del Drive: lo guardado a mano y lo que el portal copió solo (marcado «Cargado en el portal»). Se actualiza cada hora${DRVSYNC?` · última lectura: ${fd(DRVSYNC.fecha)} ${String(DRVSYNC.fecha).slice(11,16)} UTC`:''}.`:`${rel?'Relaciones':'Facturas'} que enviaste por otra vía y Nueve Once guardó en su archivo. No tienes que volver a cargarlas.`}</p></div></div>
 ${emp&&sinP.length?`<div class="aibox warn" style="margin-bottom:10px"><b>${sinP.length} carpeta(s) del Drive sin proveedor reconocido.</b> Elige a qué proveedor corresponde cada una:<div style="margin-top:6px">${sinP.map(([k,c])=>`<div class="btns" style="margin:4px 0;align-items:center"><span class="small" style="min-width:260px">${esc(c)}</span><select data-dvasig="${esc(k)}"><option value="">Elegir proveedor…</option>${[...S.provs].sort((a,b)=>a.name.localeCompare(b.name,'es')).map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></div>`).join('')}</div></div>`:''}
 <div class="tools" style="margin-bottom:8px"><input type="search" data-dv="q" value="${esc(f.q||'')}" placeholder="Buscar archivo${emp?' o proveedor':''}…" style="min-width:200px">
 <select data-dv="s"><option value="">Todas las semanas</option>${sems.map(x=>`<option ${f.s===x?'selected':''}>${esc(x)}</option>`).join('')}</select>
 ${clases.length>1?`<select data-dv="c"><option value="">Todos los tipos</option>${clases.map(x=>`<option ${f.c===x?'selected':''}>${esc(x)}</option>`).join('')}</select>`:''}
 ${emp?`<select data-dv="o"><option value="">Todo el Drive</option><option value="mano" ${f.o==='mano'?'selected':''}>Guardado a mano</option><option value="portal" ${f.o==='portal'?'selected':''}>Cargado en el portal</option></select>`:''}
 ${emp?`<select data-dv="p"><option value="">Todos los proveedores (${provs.length})</option>${sinP.length?`<option value="-" ${f.p==='-'?'selected':''}>Sin proveedor</option>`:''}${provs.map(([k,n])=>`<option value="${esc(k)}" ${f.p===k?'selected':''}>${esc(n)}</option>`).join('')}</select>`:''}</div>
 <div class="small mut" style="margin-bottom:4px">${l.length} archivo(s)${l.length>300?' · se muestran los primeros 300':''}</div>
 <div style="overflow:auto;max-height:520px"><table><thead><tr>${emp?'<th>Proveedor</th>':''}<th>Tipo</th><th>Archivo</th><th>Semana</th><th>Guardado</th>${emp?'<th>Carpeta en el Drive</th>':''}</tr></thead><tbody>
 ${l.slice(0,300).map(x=>`<tr>${emp?`<td>${x.prov_id?esc((P(x.prov_id)||{name:x.prov_id}).name):'<span class="p-bad small">Sin proveedor</span>'}</td>`:''}<td>${esc(x.data.clase)}${emp&&x.data.portal?'<div class="small p-ok">Cargado en el portal</div>':''}</td><td>${emp?`<a href="https://drive.google.com/file/d/${encodeURIComponent(x.id)}/view" target="_blank" rel="noopener">${esc(x.data.nombre)}</a>`:esc(x.data.nombre)}</td><td class="small">${esc(x.data.semana||x.data.mes)}</td><td>${fd(x.data.creado)}</td>${emp?`<td class="small mut">${esc(x.data.carpeta)}</td>`:''}</tr>`).join('')||`<tr><td colspan="${emp?6:4}" class="mut">No hay archivos con estos filtros.</td></tr>`}</tbody></table></div>`}
async function drvAsignar(k,pid){if(!pid)return;const ids=DRV.filter(x=>!x.prov_id&&x.data.prov_nombre===k).map(x=>x.id);
 try{const {data:c}=await SB.from('catalogo').select('data').eq('id','facalias').maybeSingle();const m={...((c&&c.data)||{}),[drvNorm(k)]:pid};
  let {error}=await SB.from('catalogo').upsert([{id:'facalias',data:m}]);if(error)throw error;
  for(let i=0;i<ids.length;i+=200){({error}=await SB.from('archivos_drive').update({prov_id:pid}).in('id',ids.slice(i,i+200)));if(error)throw error}
  DRV.forEach(x=>{if(ids.includes(x.id))x.prov_id=pid});toast(`Carpeta «${k}» asignada a ${P(pid).name}`);pintaDrv()}catch(e){toast('No se pudo asignar: '+(e.message||e))}}
document.addEventListener('input',ev=>{const t=ev.target;if(t.matches&&t.matches('[data-dv="q"]')){S.dvf={...(S.dvf||{}),q:t.value};const pos=t.selectionStart;pintaDrv();const n=$('[data-dv="q"]');if(n){n.focus();n.setSelectionRange(pos,pos)}}});
document.addEventListener('change',ev=>{const t=ev.target;if(t.matches&&t.matches('select[data-dv]')){S.dvf={...(S.dvf||{}),[t.dataset.dv]:t.value};pintaDrv()}else if(t.matches&&t.matches('select[data-dvasig]'))drvAsignar(t.dataset.dvasig,t.value)});
async function fhImportar(file){const say=h=>{const msg=$('#fhmsg');if(msg)msg.innerHTML=`<div class="aibox" style="margin:6px 0">${h}</div>`};
 try{say('Leyendo '+esc(file.name)+'… (puede tardar un poco)');await loadXLSX();const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});
  const ws=wb.Sheets['Sheet1']||wb.Sheets[wb.SheetNames[0]];const rows=XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:null});
  const h=(rows[0]||[]).map(x=>valN(x)),ix=n=>h.indexOf(valN(n));const c={num:ix('Número'),nom:ix('Nombre del contacto a mostrar en la factura'),f:ix('Fecha de la factura'),v:ix('Fecha de vencimiento'),ref:ix('Referencia'),tot:ix('Total firmado'),tag:ix('Etiquetas De Contacto'),ep:ix('Estado del pago'),est:ix('Estado')};
  if(c.num<0||c.nom<0||c.ep<0||c.f<0)throw new Error('no encontré las columnas Número, Nombre del contacto, Fecha de la factura y Estado del pago');
  const iso=d=>{if(d instanceof Date){const t=new Date(d.getTime()+6e4);return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')}if(typeof d==='number')return new Date(Math.round(Math.floor(d+1/1440)-25569)*864e5).toISOString().slice(0,10);const m=String(d||'').match(/(\d{4})-(\d{2})-(\d{2})/);return m?m[0]:''};
  const W=t=>new Set(valN(t).split(' ').filter(w=>w.length>1&&!['DE','LA','EL','Y','LOS','LAS','DEL','CIA','SC','FP','SA','COMPANIA','ANONIMA'].includes(w)));
  // La etiqueta manda: «RED URGENCIAS» solo busca entre la red y los múltiples; «APH» entre APH y múltiples. «CLINICA ALFA» siempre es la Clínica Alfa (PROV-080), venga con la etiqueta que venga.
  const pidDe=(n,tag)=>{if(/^CLINICA ALFA/i.test(n))return 'PROV-080';if(FH_ALIAS[n])return FH_ALIAS[n];const a=W(n);let best=null,bj=0;for(const p of S.provs.filter(p=>tag==='RED URGENCIAS'?tieneRU(p):!isRU(p))){const b=W(p.name);const i=[...a].filter(x=>b.has(x)).length,u=new Set([...a,...b]).size;const j=u?i/u:0;if(j>bj){bj=j;best=p.id}}return bj>=0.6?best:null};
  const dig=t=>String(t||'').replace(/\D/g,'').replace(/^0+/,'');const enPortal=new Set(S.sols.filter(x=>x.fac&&x.fac.num).map(x=>x.prov+'|'+dig(x.fac.num)));
  if(!FH)await histFac();const prevFis=new Map((FH||[]).filter(x=>x.data.fisico).map(x=>[x.id,x.data.fisico]));const cache={},out=new Map();let leidos=0;
  for(const r of rows.slice(1)){const tag=String(r[c.tag]||'').toUpperCase();if(tag!=='APH'&&tag!=='RED URGENCIAS')continue;const f=iso(r[c.f]);if(!f||f<FH_DESDE)continue;if((c.est>=0&&String(r[c.est]||'')==='Cancelado')||String(r[c.ep]||'')==='Revertido')continue;leidos++;
   const nom=String(r[c.nom]||'').trim(),num=String(r[c.num]||'').trim();if(!nom||!num)continue;const ck=nom+'|'+tag,pid=ck in cache?cache[ck]:(cache[ck]=pidDe(nom,tag));
   const tipo=/NOTA DE DEB/i.test(String(r[c.ref]||''))?'N':'F';if(tipo==='F'&&pid&&enPortal.has(pid+'|'+dig(num)))continue;
   const m=Math.round(Math.abs(+r[c.tot]||0)*100)/100,ep=String(r[c.ep]||'');const id=`${pid||'X:'+nom}|${tipo}|${num}|${f}|${m}`;
   const d={num,nombre:nom,fecha:f,venc:iso(r[c.v])||f,monto:m,tipo:tipo==='N'?'Nota de débito':'Factura',estado:ep==='Pagado'?'pagada':'no pagada',estado_contable:ep,fuente:'Contabilidad ('+file.name+', '+fd(today())+')'};
   if(prevFis.has(id))d.fisico=prevFis.get(id);const prev=out.get(id);if(prev&&prev.data.estado==='pagada')continue;out.set(id,{id,prov_id:pid,data:d})}
  const todas=[...out.values()];for(let i=0;i<todas.length;i+=400){say(`Guardando ${Math.min(i+400,todas.length)} de ${todas.length}…`);const {error}=await SB.from('facturas_hist').upsert(todas.slice(i,i+400),{onConflict:'id'});if(error)throw error}
  // Lo que ya no viene en el Excel (anulado en contabilidad o reasignado a otro proveedor) se quita del historial.
  const vivos=new Set(todas.map(x=>x.id)),viejos=(FH||[]).filter(x=>/^Contabilidad/.test(x.data.fuente||'')&&x.data.fecha>=FH_DESDE&&!vivos.has(x.id)).map(x=>x.id);
  for(let i=0;i<viejos.length;i+=200){const {error}=await SB.from('facturas_hist').delete().in('id',viejos.slice(i,i+200));if(error)throw error}
  FH=null;await histFac();const np=todas.filter(x=>x.data.estado!=='pagada').length;say(`<b>Listo.</b> Documentos APH / Red de Urgencias desde el ${fd(FH_DESDE)}: ${todas.length} actualizados (${todas.length-np} pagados, ${np} no pagados o pagados parcialmente)${viejos.length?`; ${viejos.length} anulados o reasignados se quitaron`:''}.`)}
 catch(e){say('No se pudo importar: '+esc(e.message||String(e)))}}
/* ---------- Entrega de medicamentos AMD (tabla medicamentos) ----------
   Viene del formulario «Servicio de Entrega de Medicamento AMD» (hoja BBDD PROVEEDORES), sincronizado cada hora por el
   Apps Script. Cada registro es una entrega a un paciente (tipo 'entrega') o una reposición del kit ('reposicion').
   Aplica a los proveedores con kit (catalogo medsync.provs). Por mes: cuántas entregas cargó o si no cargó ninguna. */
let MED=null;
const MESN=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
const mesTxt=m=>{const [y,mm]=m.split('-');return MESN[+mm-1]+' '+y};
const mesesDesde=(ini)=>{const out=[];let [y,m]=ini.split('-').map(Number);const fin=today().slice(0,7);while(true){const k=y+'-'+String(m).padStart(2,'0');out.push(k);if(k>=fin)break;m++;if(m>12){m=1;y++}}return out};
function medHead(){const x=DATA.medsync||{},f=x.fecha?new Date(x.fecha).toLocaleString('es-VE',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'';
 return `<div class="head"><div><h2>${S.role==='emp'?'Entrega de medicamentos AMD':'Entrega de medicamentos'}</h2><p class="mut small" style="margin:6px 0 0">${S.role==='emp'?'Proveedores con kit de medicamentos AMD: cuántas entregas cargaron en el formulario cada mes y cuáles no cargaron nada.':'Las entregas de medicamentos que cargaste en el formulario, mes a mes. Si un mes aparece en rojo, no registraste entregas ese mes.'}${f?` Actualizado desde la hoja de Google el ${f} (se actualiza solo cada hora).`:' Aún no se ha sincronizado con la hoja de Google.'}</p></div></div>`}
async function medView(){const box=$('#medbox');if(!box)return;
 if(!MED){try{const l=[];for(let i=0;;i+=1000){const {data,error}=await SB.from('medicamentos').select('id,prov_id,data').order('id').range(i,i+999);if(error)throw error;l.push(...data);if(data.length<1000)break}MED=l}catch(e){box.innerHTML='<p class="mut">No se pudieron leer las entregas ('+esc(e.message||e)+').</p>';return}}
 if(!MED.length){box.innerHTML=`<div class="aibox warn"><b>Todavía no hay entregas cargadas en el portal.</b> ${S.role==='emp'?'Se cargan desde la hoja «Servicio de Entrega de Medicamento AMD» cuando se instala el script del portal (Apps Script de la hoja «Resumen por estado» › función «instalar»). Después se actualizan solas cada hora y aquí aparece el detalle mes a mes de cada proveedor.':'Pronto verás aquí tus entregas de medicamentos mes a mes.'}</div>`;return}
 if(S.role==='emp'&&!S.medP)medResumen();else medDetalle(S.role==='emp'?S.medP:S.prov)}
const medKey=x=>x.prov_id||'X:'+x.data.nombre;
const medNom=k=>k.startsWith('X:')?k.slice(2)+' (no está en el portal)':P(k).name;
function medResumen(){const box=$('#medbox');if(!box)return;const by={};MED.forEach(x=>{(by[medKey(x)]=by[medKey(x)]||[]).push(x)});
 (DATA.medsync&&DATA.medsync.provs||[]).forEach(k=>{by[k]=by[k]||[]});
 const ini=MED.reduce((m,x)=>x.data.mes<m?x.data.mes:m,today().slice(0,7)),todos=mesesDesde(ini),n=Math.min(+(S.medN||6),todos.length),meses=todos.slice(-n);
 const filas=Object.entries(by).map(([k,l])=>{const desde=l.length?l.reduce((m,x)=>x.data.mes<m?x.data.mes:m,'9999'):null;const c=m=>l.filter(x=>x.data.mes===m&&x.data.tipo==='entrega').length;return{k,l,desde,c}}).sort((a,b)=>medNom(a.k).localeCompare(medNom(b.k),'es'));
 const mesAct=today().slice(0,7),sinMes=filas.filter(f=>f.desde&&f.desde<=mesAct&&!f.c(mesAct)).length;
 box.innerHTML=`<div class="kpis k4" style="margin-bottom:16px"><div class="kpi" style="cursor:default"><b>${filas.length}</b>Proveedores con kit</div><div class="kpi" style="cursor:default"><b>${MED.filter(x=>x.data.tipo==='entrega'&&x.data.mes===mesAct).length}</b>Entregas en ${mesTxt(mesAct)}</div><div class="kpi" style="cursor:default"><b class="p-bad">${sinMes}</b>Sin cargas en ${mesTxt(mesAct)}</div><div class="kpi" style="cursor:default"><b>${MED.filter(x=>x.data.tipo==='entrega').length}</b>Entregas en total</div></div>
 <div class="btns" style="margin-bottom:8px"><label class="small">Mostrar <select data-medn>${[3,6,12,24].filter(x=>x<=todos.length||x===3).map(x=>`<option value="${x}" ${x===n?'selected':''}>últimos ${x} meses</option>`).join('')}<option value="${todos.length}" ${n===todos.length?'selected':''}>todo (${todos.length} meses)</option></select></label><button class="btn" data-act="medXls">Descargar Excel</button></div>
 <div class="scroll"><table><thead><tr><th>Proveedor</th>${meses.map(m=>`<th class="num">${mesTxt(m)}</th>`).join('')}<th class="num">Total</th></tr></thead><tbody>
 ${filas.map(f=>`<tr><td><button class="linkbtn" data-act="medVer" data-id="${esc(f.k)}">${esc(medNom(f.k))}</button>${f.desde?`<div class="mut small">Desde ${mesTxt(f.desde)}</div>`:'<div class="mut small">Sin registros</div>'}</td>${meses.map(m=>{const v=f.c(m);return `<td class="num">${!f.desde||m<f.desde?'<span class="mut">—</span>':v?`<b>${v}</b>`:'<span class="p-bad" title="No cargó entregas">0</span>'}</td>`}).join('')}<td class="num"><b>${f.l.filter(x=>x.data.tipo==='entrega').length}</b></td></tr>`).join('')}</tbody></table></div>
 <p class="small mut">En rojo: meses en que el proveedor ya tenía kit y no cargó ninguna entrega. «—»: todavía no tenía registros. Pulsa un proveedor para ver el detalle.</p>`}
function medDetalle(k){const box=$('#medbox');if(!box)return;const l=MED.filter(x=>medKey(x)===k).sort((a,b)=>b.data.fecha.localeCompare(a.data.fecha)),ent=l.filter(x=>x.data.tipo==='entrega');
 const desde=l.length?l.reduce((m,x)=>x.data.mes<m?x.data.mes:m,'9999'):today().slice(0,7),meses=mesesDesde(desde).reverse(),sel=S.medM&&meses.includes(S.medM)?S.medM:meses[0];
 const row=m=>{const e=ent.filter(x=>x.data.mes===m),rp=l.filter(x=>x.data.mes===m&&x.data.tipo==='reposicion');return{m,n:e.length,cajas:e.reduce((t,x)=>t+(+x.data.cajas||0),0),ver:e.filter(x=>x.data.verificado).length,obs:e.filter(x=>x.data.estado&&!/^CORRECTO$/i.test(x.data.estado)).length,rp:rp.length}};
 const R=meses.map(row),list=l.filter(x=>x.data.mes===sel);
 box.innerHTML=`${S.role==='emp'?`<p style="margin:0 0 10px"><button class="btn" data-act="medVolver">← Todos los proveedores</button> <b style="margin-left:8px">${esc(medNom(k))}</b></p>`:''}
 <div class="kpis k4" style="margin-bottom:16px"><div class="kpi" style="cursor:default"><b>${ent.length}</b>Entregas cargadas</div><div class="kpi" style="cursor:default"><b>${R.filter(r=>!r.n).length}</b>Meses sin cargas</div><div class="kpi" style="cursor:default"><b>${ent.filter(x=>x.data.verificado).length}</b>Verificadas por GNO</div><div class="kpi" style="cursor:default"><b>${l.filter(x=>x.data.tipo==='reposicion').length}</b>Reposiciones del kit</div></div>
 <div class="scroll"><table><thead><tr><th>Mes</th><th class="num">Entregas</th><th class="num">Cajas</th><th class="num">Verificadas</th><th class="num">Con observación</th><th class="num">Reposiciones</th></tr></thead><tbody>
 ${R.map(r=>`<tr style="cursor:pointer" data-act="medMes" data-id="${r.m}"${r.m===sel?' class="sel"':''}><td><b>${mesTxt(r.m)}</b>${r.m===sel?' <span class="mut small">(viendo)</span>':''}</td><td class="num">${r.n?r.n:'<span class="pill p-bad">Sin cargas</span>'}</td><td class="num">${r.cajas||''}</td><td class="num">${r.n?r.ver:''}</td><td class="num">${r.obs?`<span class="p-warn">${r.obs}</span>`:''}</td><td class="num">${r.rp||''}</td></tr>`).join('')}</tbody></table></div>
 <h3 style="margin:18px 0 8px">Registros de ${mesTxt(sel)} (${list.length})</h3>
 ${list.length?`<div class="btns" style="margin-bottom:8px"><button class="btn" data-act="medXls" data-id="${esc(k)}">Descargar Excel</button></div><div class="scroll"><table class="stack"><thead><tr><th>Fecha</th><th>Tipo</th><th>N.º atención</th><th>Cédula</th><th>Seguro</th><th>Medicamentos (cajas)</th><th>Verificado</th><th>Estado</th><th></th></tr></thead><tbody>
 ${list.map(x=>{const d=x.data;return `<tr><td>${fd(d.fecha)}</td><td>${d.tipo==='entrega'?'Entrega':'Reposición'}</td><td>${esc(d.atencion)}</td><td>${esc(d.cedula)}</td><td>${esc(d.seguro)}</td><td class="small">${Object.entries(d.items||{}).map(([m,q])=>`${esc(m)}: <b>${q}</b>`).join('<br>')||'—'}</td><td>${d.verificado?'<span class="p-ok">✔</span>':'<span class="mut">No</span>'}</td><td>${d.estado?esc(d.estado):''}${d.obs?`<div class="mut small">${esc(d.obs)}</div>`:''}</td><td>${d.foto?`<a href="${esc(d.foto.split(',')[0].trim())}" target="_blank" rel="noopener">Foto</a>`:''}</td></tr>`}).join('')}</tbody></table></div>`:`<div class="empty">No hay entregas cargadas en ${mesTxt(sel)}.</div>`}`}
async function medExcel(k){try{await loadXLSX();const l=(k?MED.filter(x=>medKey(x)===k):MED).slice().sort((a,b)=>medNom(medKey(a)).localeCompare(medNom(medKey(b)),'es')||a.data.fecha.localeCompare(b.data.fecha));
 const cols=['Proveedor','Nombre en la hoja','Fecha','Mes','Tipo','N.º atención','Cédula paciente','Seguro','Cajas','Medicamentos','Verificado','Estado','Observaciones','Foto'];
 const rows=l.map(x=>{const d=x.data;return[medNom(medKey(x)),d.nombre,fd(d.fecha),mesTxt(d.mes),d.tipo==='entrega'?'Entrega':'Reposición',d.atencion,d.cedula,d.seguro,d.cajas,Object.entries(d.items||{}).map(([m,q])=>m+': '+q).join('; '),d.verificado?'Sí':'No',d.estado,d.obs,d.foto]});
 const ws=XLSX.utils.aoa_to_sheet([cols,...rows]);ws['!cols']=cols.map(c=>({wch:/Medicamentos|Proveedor|Observ/.test(c)?40:14}));const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Entregas');
 if(!k){const by={};MED.forEach(x=>{const kk=medKey(x);by[kk]=by[kk]||{};if(x.data.tipo==='entrega')by[kk][x.data.mes]=(by[kk][x.data.mes]||0)+1});const ms=[...new Set(MED.map(x=>x.data.mes))].sort();
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['Proveedor',...ms.map(mesTxt)],...Object.entries(by).map(([kk,v])=>[medNom(kk),...ms.map(m=>v[m]||0)])]),'Resumen por mes')}
 XLSX.writeFile(wb,`entregas_medicamentos_${today()}.xlsx`)}catch(e){toast('No se pudo generar el Excel: '+(e.message||e))}}
document.addEventListener('change',ev=>{const t=ev.target;if(t.matches&&t.matches('[data-medn]')){S.medN=t.value;medResumen()}});
document.addEventListener('change',ev=>{const t=ev.target;if(t.matches&&t.matches('[data-expprov]')){S.expProv=t.value;render()}});
document.addEventListener('change',ev=>{const t=ev.target;if(t.matches&&t.matches('[data-facprov]')){S.facProv=t.value;S.fhf=Object.assign(S.fhf||{},{p:t.value});render()}});
document.addEventListener('change',ev=>{const t=ev.target;if(!t.matches)return;if(t.matches('[data-relprov]')){S.relProv=t.value;render()}else if(t.matches('[data-relest]')){S.relEst=t.value;render()}else if(t.matches('[data-relord]')){S.relOrd=t.value;render()}});
function loadJSZip(){return window.JSZip?Promise.resolve():new Promise((ok,ko)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';s.onload=ok;s.onerror=ko;document.head.appendChild(s)})}
/* Importa relaciones corregidas ya generadas (Excel sueltos o un .zip descargado de Drive) al historial de casos aprobados.
   Solo usa la hoja «Relación corregida» y los archivos cuyo nombre dice relacion_corregida. La lectura y la clave del caso
   las hace la propia herramienta (window.__valImpRel), así coinciden con las de las relaciones que se validen después. */
async function valImportar(files){const msg=$('#valimpmsg'),say=h=>{if(msg)msg.innerHTML=`<div class="aibox" style="margin-top:8px">${h}</div>`};
 const fr=$('#valframe'),imp=fr&&fr.contentWindow&&fr.contentWindow.__valImpRel;if(!imp){toast('Espera a que cargue el validador (abajo) y vuelve a intentarlo');return}
 const lista=[];try{for(const f of files){if(/\.zip$/i.test(f.name)){await loadJSZip();say('Abriendo '+esc(f.name)+'…');const z=await JSZip.loadAsync(f);
    for(const e of Object.values(z.files)){const b=e.name.split('/').pop();if(e.dir||!/\.xlsx$/i.test(b)||b.startsWith('~$')||!/relaci[oó]n[_ ]corregida/i.test(b))continue;lista.push({name:b,fecha:(e.date||new Date()).toISOString(),buf:()=>e.async('arraybuffer')})}}
   else if(/\.xlsx$/i.test(f.name)&&!f.name.startsWith('~$'))lista.push({name:f.name,fecha:new Date(f.lastModified||Date.now()).toISOString(),buf:()=>f.arrayBuffer()})}}
 catch(e){say('No se pudo abrir el archivo: '+esc(e.message||String(e)));return}
 if(!lista.length){say('No encontré archivos «relacion_corregida» (.xlsx) en lo que seleccionaste.');return}
 const filas=new Map(),malos=[];let n=0;
 for(const it of lista){n++;if(n%5===1)say(`Leyendo ${n} de ${lista.length}: ${esc(it.name)}…`);
  try{const r=imp(new Uint8Array(await it.buf()),it.name,it.fecha);if(!r||!r.filas.length){malos.push(it.name);continue}
   const pv=(S.provs.find(x=>valN(x.name)===valN(r.prov))||{}).id||null;
   for(const v of r.filas){const k=String(v[13]||'');if(k&&!filas.has(k))filas.set(k,{id:k,prov_id:pv,data:{vals:v,rel:null,prov:pv,at:it.fecha,por:'importado: '+((SESSION&&SESSION.user&&SESSION.user.email)||''),imp:true}})}}
  catch(e){malos.push(it.name)}}
 const todas=[...filas.values()];let ok=0;
 try{for(let i=0;i<todas.length;i+=400){say(`Guardando casos: ${Math.min(i+400,todas.length)} de ${todas.length}…`);const {error}=await SB.from('casos_aprobados').upsert(todas.slice(i,i+400),{onConflict:'id',ignoreDuplicates:true});if(error)throw error;ok+=Math.min(400,todas.length-i)}}
 catch(e){say('Error al guardar: '+esc(e.message||String(e))+`. Se alcanzaron a procesar ${ok} casos.`);return}
 await valCuentaAp();
 say(`<b>Listo.</b> Archivos leídos: ${lista.length-malos.length} de ${lista.length}. Casos únicos procesados: ${todas.length} (los que ya estaban no se duplican). Historial actual: ${S.valHistN} casos aprobados.${malos.length?`<div class="small mut" style="margin-top:4px">Sin casos o formato no reconocido: ${esc(malos.slice(0,15).join(', '))}${malos.length>15?' y '+(malos.length-15)+' más':''}</div>`:''}`);
 const fr2=$('#valframe');const b=fr2&&fr2.contentDocument&&fr2.contentDocument.getElementById('drive-connect-btn');if(b)b.click()}
async function valCuentaAp(){try{const {count,error}=await SB.from('casos_aprobados').select('id',{count:'exact',head:true});if(!error&&count!=null){S.valHistN=count;const h=$('#valhist');if(h)h.textContent=count}}catch(e){}}
async function valVerAprobados(){try{toast('Cargando casos aprobados…');const l=[];for(let i=0;;i+=1000){const {data,error}=await SB.from('casos_aprobados').select('data').order('creado',{ascending:false}).range(i,i+999);if(error)throw error;l.push(...data);if(data.length<1000)break}
  S.valHistN=l.length;const h=$('#valhist');if(h)h.textContent=l.length;
  const keep=VAL_HDR.map((c,i)=>i).filter(i=>VAL_HDR[i]!=='Clave (no editar)');
  valTabla('Casos aprobados','Se guardan solos cada vez que generas una relación corregida en el validador. Sirven para detectar si un caso ya se aprobó (facturó) en otra relación.',keep.map(i=>VAL_HDR[i]),l.map(x=>keep.map(i=>(x.data.vals||[])[i])),'Aprobados','casos_aprobados',l.map(valPerAp))}catch(e){toast('No se pudieron leer los casos aprobados: '+(e.message||e))}}
async function valVerPendientes(){try{const l=await valPendTodos();S.valPend2=l;const res=($('[data-vpres]')||{}).checked,f=l.filter(x=>res||!x.data.resuelto);
  const C=f.reduce((m,x)=>(x.data.cols||[]).length>m.length?x.data.cols:m,[]);if(!C.length){toast('No hay casos pendientes guardados todavía');return}
  const cols=C.concat(res?['Resuelto']:[]);valTabla('Casos pendientes por auditar','Casos en Pendiente o No aprobado de las relaciones corregidas que has generado.'+(res?' Incluye los ya resueltos.':''),cols,f.map(x=>{const o={};(x.data.cols||[]).forEach((c,i)=>o[c]=x.data.vals[i]);if(res)o['Resuelto']=x.data.resuelto?fd(x.data.resuelto.slice(0,10)):'';return cols.map(c=>o[c]??'')}),'PENDIENTES POR AUDITAR','pendientes_por_auditar',f.map(valPerPend),{mes:($('[data-vpmes]')||{}).value||'',sem:($('[data-vpsem]')||{}).value||''})}catch(e){toast('No se pudieron leer los pendientes: '+(e.message||e))}}
async function valPendExcel(){const btn=$('[data-act=valPendXls]');try{if(btn)btn.disabled=true;await loadXLSX();const l=S.valPend2||await valPendTodos(),mes=($('[data-vpmes]')||{}).value||'',sem=($('[data-vpsem]')||{}).value||'',res=($('[data-vpres]')||{}).checked;
 const f=l.filter(x=>(res||!x.data.resuelto)&&valPasaPer(valPerPend(x),mes,sem));if(!f.length){toast('No hay casos pendientes con ese filtro');return}
 const C=f.reduce((m,x)=>(x.data.cols||[]).length>m.length?x.data.cols:m,[]),cols=C.concat(res?['Resuelto']:[]);f.sort((a,b)=>{const ia=C.indexOf('Proveedor'),ib=C.indexOf('Fecha');return String(a.data.vals[ia]).localeCompare(String(b.data.vals[ia]),'es')||String(a.data.vals[ib]).split('/').reverse().join('').localeCompare(String(b.data.vals[ib]).split('/').reverse().join(''))});
 const rows=f.map(x=>{const o={};x.data.cols.forEach((c,i)=>o[c]=x.data.vals[i]);if(res)o['Resuelto']=x.data.resuelto?fd(x.data.resuelto.slice(0,10)):'';return cols.map(c=>o[c]??'')});
 const ws=XLSX.utils.aoa_to_sheet([cols,...rows]);ws['!cols']=cols.map(c=>({wch:/Detalle|SOLICITUD|ESTATUS|Nombre/.test(c)?40:16}));const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'PENDIENTES POR AUDITAR');
 XLSX.writeFile(wb,`pendientes_por_auditar_${today()}.xlsx`);toast(`Excel descargado: ${rows.length} caso(s)`)}catch(e){toast('No se pudo generar el Excel: '+(e.message||e))}finally{if(btn)btn.disabled=false}}
window.__valBridge=(n,win)=>n==='downloads'?{save:o=>valGuardar(o,win)}:n==='mcp'?{callTool:(srv,tool,inp)=>valHist(tool,inp,win)}:null;
function valConectarHist(){const fr=$('#valframe');if(!fr)return;valPendCont();let k=0;const t=setInterval(()=>{const d=fr.contentDocument,b=d&&d.getElementById('drive-connect-btn'),i=d&&d.getElementById('drive-url-input');
 if(b||++k>40){clearInterval(t);if(b){if(i)i.value=VAL_HIST_URL;b.click()}}},250)}
function valDescargar(data,name){const u=URL.createObjectURL(data),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(u);a.remove()},800)}
async function valGuardar({filename,data},win){const relId=/^relacion_corregida_/.test(filename)&&win.__valRf?(S.valMap||{})[win.__valRf]:null,r=relId&&S.rels.find(x=>x.id===relId);
 win.__valRf=null;if(!r){valDescargar(data,filename);return}
 const nombre=`Relación corregida - ${P(r.prov).name} - ${r.sem}.xlsx`.replace(/[\\/:*?"<>|]/g,' ');
 const f=new File([data],nombre,{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
 A.corrRel({dataset:{id:r.id}});const inp=$('#modal [name=arch]');if(!inp){valDescargar(data,filename);return}
 const dt=new DataTransfer();dt.items.add(f);inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));
 toast('Relación corregida lista para cargar en '+r.id+': revisa la tasa y guarda')}
const valN=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\b(C\.?\s?A|S\.?\s?A|COMPAÑIA ANONIMA)\b\.?/g,'').replace(/[^A-Z0-9]+/g,' ').trim();
async function valHist(tool,inp,win){const T=()=>SB.from('casos_aprobados');
 if(tool==='get_spreadsheet')return{sheets:[{properties:{title:'Aprobados',sheetId:0}}]};
 if(tool==='get_values'){const rows=[];for(let i=0;;i+=1000){const {data,error}=await T().select('data').order('id').range(i,i+999);if(error)throw{code:'tool_error',message:error.message};rows.push(...data.map(x=>x.data.vals));if(data.length<1000)break}
  S.valHistN=rows.length;const h=$('#valhist');if(h)h.textContent=rows.length;return{values:[VAL_HDR,...rows]}}
 if(tool==='append_values'){const relId=win&&win.__valRf?(S.valMap||{})[win.__valRf]:null,r=relId&&S.rels.find(x=>x.id===relId);
  const filas=(inp.values||[]).filter(v=>v&&v.length>=14&&v[13]&&v[13]!=='Clave (no editar)').map(v=>{const pv=r?r.prov:(S.provs.find(x=>valN(x.name)===valN(v[0]))||{}).id||null;
   return{id:String(v[13]),prov_id:pv,data:{vals:v,rel:r?r.id:null,prov:pv,at:new Date().toISOString(),por:(SESSION&&SESSION.user&&SESSION.user.email)||''}}});
  if(filas.length){const {error}=await T().upsert(filas,{onConflict:'id',ignoreDuplicates:true});if(error)throw{code:'tool_error',message:error.message}}
  S.valHistN=(S.valHistN||0)+filas.length;const h=$('#valhist');if(h)h.textContent=S.valHistN;return{updates:{updatedRows:filas.length}}}
 throw{code:'tool_error',message:'operación no disponible en el portal: '+tool}}
/* Trabajo en curso del validador: se guarda solo en ESTE navegador (IndexedDB «gno-validador») cada 3 segundos:
   el archivo de cada relación, el proveedor elegido, las hojas incluidas, las decisiones y notas de cada caso y la tasa.
   Si la herramienta se recarga (cambio de pestaña, recarga de la página, cierre por error) se vuelve a cargar sola.
   Se borra cuando se guarda la relación corregida de esa relación en el portal, o al quitarla con ✕ en el validador. */
let VALIDB=null;const valFirmas={},VALENV=new Set();let valPrev=new Set(),valPrevWin=null,valRestaurando=false;
function valIdb(){return VALIDB||(VALIDB=new Promise((ok,ko)=>{const rq=indexedDB.open('gno-validador',1);rq.onupgradeneeded=()=>rq.result.createObjectStore('trabajo',{keyPath:'key'});rq.onsuccess=()=>ok(rq.result);rq.onerror=()=>ko(rq.error)}))}
async function valIdbOp(modo,fn){const db=await valIdb();return new Promise((ok,ko)=>{const tx=db.transaction('trabajo',modo),r=fn(tx.objectStore('trabajo'));tx.oncomplete=()=>ok(r&&r.result);tx.onerror=()=>ko(tx.error)})}
const valIdbAll=()=>valIdbOp('readonly',st=>st.getAll()).then(l=>l||[]).catch(()=>[]);
const valIdbPut=o=>valIdbOp('readwrite',st=>st.put(o)).catch(()=>{});
const valIdbDel=k=>valIdbOp('readwrite',st=>st.delete(k)).catch(()=>{});
const espera=ms=>new Promise(r=>setTimeout(r,ms));
async function valAutoGuardar(){const fr=$('#valframe'),w=fr&&fr.contentWindow,st=w&&w.__valState;if(!st||valRestaurando)return;
 if(w!==valPrevWin){valPrevWin=w;valPrev=new Set()} // herramienta recién cargada: lo que no esté aún no se quitó, falta recuperarlo
 const now=new Set();
 for(const rf of st.relFiles){if(!rf.fileName||!rf.rawFileBuf)continue;now.add(rf.fileName);if(VALENV.has(rf.fileName))continue;
  const firma=JSON.stringify([rf.providerConfirmed||'',rf.hojasOff||{},rf.reviews||{},st.tasaBcv||'']);if(valFirmas[rf.fileName]===firma)continue;valFirmas[rf.fileName]=firma;
  await valIdbPut({key:rf.fileName,fileName:rf.fileName,buf:rf.rawFileBuf,prov:rf.providerConfirmed||'',hojasOff:rf.hojasOff||{},reviews:JSON.parse(JSON.stringify(rf.reviews||{})),tasa:st.tasaBcv||'',relId:(S.valMap||{})[rf.fileName]||null,at:new Date().toISOString()})}
 for(const k of valPrev)if(!now.has(k)){delete valFirmas[k];await valIdbDel(k)} // se quitó con ✕
 valPrev=now}
setInterval(valAutoGuardar,3000);
async function valRestaurar(){const fr=$('#valframe'),w=fr&&fr.contentWindow;if(!w)return;let st=null;
 for(let i=0;i<60&&!(st=w.__valState);i++)await espera(250);if(!st)return;
 const recs=(await valIdbAll()).filter(x=>x.buf&&!VALENV.has(x.fileName)&&!st.relFiles.some(rf=>rf.fileName===x.fileName));if(!recs.length)return;
 valRestaurando=true;try{
  if(S.valMaestro)for(let i=0;i<120&&!st.master;i++)await espera(250); // espera el maestro para que el proveedor elegido exista en la lista
  const inp=fr.contentDocument&&fr.contentDocument.getElementById('rel-input');if(!inp)return;
  const dt=new DataTransfer();recs.forEach(x=>{if(x.relId)(S.valMap=S.valMap||{})[x.fileName]=x.relId;dt.items.add(new File([x.buf],x.fileName,{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))});
  inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));
  for(let i=0;i<80&&!recs.every(x=>st.relFiles.some(rf=>rf.fileName===x.fileName));i++)await espera(250);
  let n=0,rev=0;recs.forEach(x=>{const rf=st.relFiles.find(r=>r.fileName===x.fileName);if(!rf)return;n++;
   if(x.prov){rf.providerConfirmed=x.prov;rf.confidence=1}
   rf.hojasOff=x.hojasOff||{};rf.rows=(rf.allRows||rf.rows).filter(r=>!(r._pendienteRow&&rf.hojasOff[r._pendienteSheetName]));
   rf.reviews=x.reviews||{};rev+=Object.values(rf.reviews).filter(v=>(v.action&&v.action!=='pendiente')||v.nota).length});
  const t=recs.find(x=>x.tasa);if(t&&!st.tasaBcv)st.tasaBcv=t.tasa;
  if(w.__valRender)w.__valRender();
  if(n)toast(`Recuperé tu trabajo en el validador: ${n} relación(es)${rev?` con ${rev} caso(s) ya revisados`:''}.`)}
 finally{valRestaurando=false}}
/* Al guardar la relación corregida en el portal, su trabajo guardado ya no hace falta. */
async function valOlvidarRel(relId){const ks=new Set(Object.entries(S.valMap||{}).filter(([,v])=>v===relId).map(([k])=>k));
 (await valIdbAll()).forEach(x=>{if(x.relId===relId)ks.add(x.key)});for(const k of ks){VALENV.add(k);delete valFirmas[k];await valIdbDel(k)}}
/* Relaciones que los proveedores subieron al portal, para pasarlas al validador sin descargarlas. */
const relsConArchivo=()=>S.rels.filter(r=>r.archPath).sort((a,b)=>(b.desde||b.fecha||'').localeCompare(a.desde||a.fecha||'')||P(a.prov).name.localeCompare(P(b.prov).name));
function valCasosHTML(){return `<h3 style="margin:0 0 10px">Casos guardados</h3>
 <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px">
 <div style="border:1px solid var(--line);border-radius:10px;padding:12px 14px"><div style="font-size:1.6rem;font-weight:700;color:var(--pri,#0d3b78)" id="valhist">${S.valHistN==null?'…':S.valHistN}</div><b>Casos aprobados</b>
  <div class="small mut" style="margin:4px 0 10px">Se guardan al generar cada relación corregida. El validador los usa para avisar si un caso ya se aprobó (facturó) en otra relación.</div>
  <div class="btns" style="flex-wrap:wrap"><button class="btn pri" data-act="valVerAp">Ver casos aprobados</button><label class="btn">Importar relaciones corregidas anteriores<input type="file" accept=".xlsx,.zip" multiple data-valimp hidden></label></div><div id="valimpmsg" aria-live="polite"></div></div>
 <div style="border:1px solid var(--line);border-radius:10px;padding:12px 14px"><div style="font-size:1.6rem;font-weight:700;color:var(--acc,#e8650e)" id="valpendn">…</div><b>Casos pendientes por auditar</b>
  <div class="small mut" style="margin:4px 0 10px">Casos en Pendiente o No aprobado. Si luego se aprueban, quedan como resueltos.</div>
  <div class="btns" style="flex-wrap:wrap"><select data-vpmes aria-label="Mes de la relación"><option value="">Todos los meses</option></select><select data-vpsem aria-label="Semana de la relación" disabled><option value="">Todas las semanas</option></select><label class="chk" style="margin:0"><input type="checkbox" data-vpres><span>Incluir resueltos</span></label></div>
  <div class="btns" style="margin-top:8px"><button class="btn" data-act="valVerPend">Ver casos</button><button class="btn pri" data-act="valPendXls">Descargar Excel</button></div></div></div>`}
/* Relaciones enviadas desde la pestaña Relaciones con «Enviar al validador» (r.valEnv). Salen de la lista al guardar la corregida o con ✕. */
const relsEnviadas=()=>S.rels.filter(r=>r.valEnv&&r.archPath&&!(r.corrPath&&(r.fcorr||'')>=r.valEnv)).sort((a,b)=>(b.valEnv||'').localeCompare(a.valEnv||'')||P(a.prov).name.localeCompare(P(b.prov).name,'es'));
function valEnvLista(){const l=relsEnviadas();return l.length?`<ul class="list">${l.map(r=>`<li><label class="chk" style="margin:0"><input type="checkbox" data-venv value="${esc(r.id)}" ${r.valPas?'':'checked'}><span><b>${esc(P(r.prov).name)}</b> · ${esc(r.sem)}<div class="small mut">${fileLink(r.arch,r.archPath)} · cargada el ${fd(r.fecha||r.desde)} · enviada el ${fd(r.valEnv)}${r.valPas?` · <span class="p-ok">pasada a la herramienta el ${fd(r.valPas)}</span>`:''}</div></span></label><button class="btn" data-act="valEnvQuitar" data-id="${esc(r.id)}" aria-label="Quitar de la lista">✕</button></li>`).join('')}</ul>`:'<p class="mut small">No hay relaciones enviadas. En la pestaña Relaciones usa «Enviar al validador» en cada relación.</p>'}
function valEnvHTML(){const n=relsEnviadas().length;return `<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:space-between"><h3 style="margin:0">Enviadas desde Relaciones${n?` (${n})`:''}</h3>
 ${n?'<div class="btns"><button class="btn" data-act="valEnvTodas">Marcar todas</button><button class="btn pri" data-act="valEnvPasar">Pasar al validador</button></div>':''}</div>
 <p class="small mut" style="margin:6px 0 8px">Las relaciones que enviaste con «Enviar al validador». Marca las que quieras y pulsa «Pasar al validador» (carga antes el maestro del mes en el paso 1). Cada una sale de esta lista cuando guardas su relación corregida, o con ✕.</p>
 <div id="valenvlist">${valEnvLista()}</div><div id="valenvmsg" aria-live="polite"></div>`}
function valRelsHTML(){const l=relsConArchivo();if(!l.length)return '<h3>Relaciones recibidas en el portal</h3><p class="mut small">Todavía no hay relaciones cargadas por los proveedores.</p>';
 const sems=[...new Set(l.map(r=>r.sem))],sem=S.vsem&&sems.includes(S.vsem)?S.vsem:sems[0],del=l.filter(r=>r.sem===sem);
 return `<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:space-between"><h3 style="margin:0">Relaciones recibidas en el portal</h3>
 <div class="btns"><select data-vsem aria-label="Semana">${sems.map(x=>`<option ${x===sem?'selected':''}>${esc(x)}</option>`).join('')}</select><button class="btn" data-act="valTodas">Marcar todas</button><button class="btn pri" data-act="valPasar">Pasar al validador</button></div></div>
 <p class="small mut" style="margin:6px 0 8px">Marca las relaciones de la semana y pulsa «Pasar al validador»: se agregan como si las hubieras subido en el paso 2. Carga antes el maestro del mes en el paso 1.</p>
 <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:4px 16px">${del.map(r=>`<label class="chk"><input type="checkbox" data-vrel value="${esc(r.id)}" ${(S.valSel||[]).includes(r.id)?'checked':''}><span>${esc(P(r.prov).name)} <span class="mut small">· ${esc((RST[r.estado]||[r.estado])[0])}${r.corrPath?' · con corregida':''}</span></span></label>`).join('')}</div>
 <div id="valmsg" aria-live="polite"></div>`}
/* Relaciones guardadas a mano en el Drive FACTURAS (copiadas al portal por el script cada hora) -> validador. */
async function valDrvCargar(){const b=$('#valdrv');if(!b)return;if(!DRV){b.innerHTML='<p class="mut small">Cargando relaciones del Drive…</p>';try{const l=[];for(let i=0;;i+=1000){const {data,error}=await SB.from('archivos_drive').select('id,prov_id,data').order('id').range(i,i+999);if(error)throw error;l.push(...data);if(data.length<1000)break}DRV=l}catch(e){b.innerHTML='<p class="mut small">No se pudieron leer las relaciones del Drive ('+esc(e.message||e)+').</p>';return}}b.innerHTML=valDrvHTML()}
const semNum=x=>+((String(x||'').match(/SEMANA\s*(\d+)/i)||[])[1]||0);
function valDrvHTML(){if(!DRV)return '<p class="mut small">Cargando relaciones del Drive…</p>';
 const l=DRV.filter(x=>/^Relaci/.test(x.data.clase)&&!x.data.portal);if(!l.length)return '<h3>Relaciones guardadas en el Drive</h3><p class="mut small">No hay relaciones guardadas a mano en la carpeta FACTURAS.</p>';
 const sems=[...new Set(l.map(x=>x.data.semana||x.data.mes))].sort((a,b)=>semNum(b)-semNum(a)||String(b).localeCompare(String(a))),sem=S.vdsem&&sems.includes(S.vdsem)?S.vdsem:sems[0];
 const del=l.filter(x=>(x.data.semana||x.data.mes)===sem).sort((a,b)=>String(a.prov_id?P(a.prov_id).name:a.data.prov_nombre).localeCompare(String(b.prov_id?P(b.prov_id).name:b.data.prov_nombre),'es')||String(a.data.nombre).localeCompare(String(b.data.nombre))),listos=del.filter(x=>x.data.path).length;
 return `<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:space-between"><h3 style="margin:0">Relaciones guardadas en el Drive</h3>
 <div class="btns"><select data-vdsem aria-label="Semana del Drive">${sems.map(x=>`<option ${x===sem?'selected':''}>${esc(x)}</option>`).join('')}</select><button class="btn" data-act="valDrvTodas">Marcar todas</button><button class="btn pri" data-act="valDrvPasar">Pasar al validador</button></div></div>
 <p class="small mut" style="margin:6px 0 8px">Relaciones que el equipo guardó a mano en la carpeta FACTURAS (no llegaron por el portal). ${listos<del.length?`<b>${del.length-listos} todavía se están copiando</b> (el script lo hace cada hora, las más nuevas primero).`:'Marca las que quieras y pulsa «Pasar al validador».'}</p>
 <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:4px 16px">${del.map(x=>`<label class="chk"><input type="checkbox" data-vdrel value="${esc(x.id)}" ${x.data.path?'':'disabled'} ${(S.valDrvSel||[]).includes(x.id)?'checked':''}><span>${esc(x.prov_id?P(x.prov_id).name:x.data.prov_nombre)} <span class="mut small">· ${esc(x.data.nombre)}${x.data.path?'':' · copiando…'}</span></span></label>`).join('')}</div>
 <div id="valdrvmsg" aria-live="polite"></div>`}
async function pasarAlValidador(ids,drv,msgSel){const fr=$('#valframe'),msg=$(msgSel||(drv?'#valdrvmsg':'#valmsg'));
 if(!fr||!fr.contentDocument){toast('Primero carga la herramienta del validador');return}
 const inp=fr.contentDocument.getElementById('rel-input');if(!inp){toast('El validador no tiene lista la carga de relaciones; recarga la pestaña');return}
 // Relaciones del portal (ids de S.rels) o, con drv, relaciones guardadas a mano en el Drive (ids de archivos_drive ya copiadas al portal).
 const rels=drv?ids.map(id=>(DRV||[]).find(x=>x.id===id)).filter(x=>x&&x.data.path).map(x=>({path:x.data.path,arch:x.data.nombre,nom:x.prov_id?P(x.prov_id).name:x.data.prov_nombre,sem:x.data.semana||x.data.mes,id:null}))
  :ids.map(id=>S.rels.find(r=>r.id===id)).filter(r=>r&&r.archPath).map(r=>({path:r.archPath,arch:r.arch,nom:P(r.prov).name,sem:r.sem,id:r.id}));
 if(!rels.length){toast('Marca al menos una relación');return}
 const dt=new DataTransfer(),fallas=[],repetidas=[],ya=new Set(((fr.contentWindow&&fr.contentWindow.__valState)||{relFiles:[]}).relFiles.map(x=>x.fileName));
 for(const [i,r] of rels.entries()){if(msg)msg.innerHTML=`<div class="aibox">Descargando ${i+1} de ${rels.length}: ${esc(r.nom)}…</div>`;
  try{const {data,error}=await SB.storage.from('documentos').download(r.path);if(error||!data)throw error||new Error('sin archivo');
   const ext=(r.arch||'').match(/\.[a-z0-9]+$/i)?.[0]||'.xlsx';let fn=`${r.nom} - ${r.sem}${ext}`.replace(/[\\/:*?"<>|]/g,' ');if([...dt.files].some(f=>f.name===fn))fn=fn.replace(ext,` (${i+1})${ext}`);if(ya.has(fn)){repetidas.push(r.nom);continue}if(r.id)(S.valMap=S.valMap||{})[fn]=r.id;dt.items.add(new File([data],fn,{type:data.type||'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))}
  catch(e){fallas.push(r.nom)}}
 const n=dt.files.length;if(n){inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}))}
 if(msg)msg.innerHTML=`<div class="aibox ${fallas.length?'warn':'ok'}">Pasadas al validador: ${n}.${repetidas.length?' Ya estaban en el validador: '+esc(repetidas.join(', '))+'.':''}${fallas.length?' No se pudieron descargar: '+esc(fallas.join(', '))+'.':''} Revisa el paso 2 de la herramienta.</div>`;
 if(drv)S.valDrvSel=[];else S.valSel=[];fr.scrollIntoView({behavior:'smooth',block:'start'})}
/* El validador es parte del portal: public/validador.html es la herramienta del equipo SIN el baremo de tarifas.
   El baremo vive en la tabla privada `privado` (id 'baremo', formato compacto; solo equipo interno) y se inserta al abrir.
   El maestro del mes se guarda en documentos/gno/maestro/… (meta en privado id 'maestro') y se carga solo en el paso 1. */
function baremoExpand(c){return{asOf:c.asOf,sourceSheet:c.sourceSheet,providers:c.rows.map(r=>{const pr={};c.meta.forEach((k,i)=>pr[k]=r[i]);const rates={};
 c.cols.forEach((path,j)=>{const v=r[c.meta.length+j];if(v==='~')return;const ks=path.split('.');let o=rates;ks.slice(0,-1).forEach(k=>o=o[k]=o[k]||{});o[ks[ks.length-1]]=v});pr.rates=rates;return pr})}}
async function valPriv(id){const {data,error}=await SB.from('privado').select('id,data').eq('id',id).maybeSingle();if(error)throw error;return data&&data.data}
async function cargarValidador(){const box=$('#valbox');if(!box)return;
 try{if(!VALHTML){box.innerHTML='<div class="aibox">Cargando el validador…</div>';
   const [r,b,m]=await Promise.all([fetch('validador.html?v='+VALV),valPriv('baremo'),valPriv('maestro').catch(()=>null)]);if(!r.ok)throw new Error('HTTP '+r.status);
   let h=await r.text();if(b)h=h.replace(/\/\*__BAREMO__\*\/\{[^\n]*?"providers":\[\]\}/,JSON.stringify(baremoExpand(b)).replace(/</g,'\\u003c'));
   VALHTML=h;VALPATH='portal';S.valMaestro=m||null;const mm=$('#valmae');if(mm)mm.innerHTML=valMaeHTML()}
  const pend=S.valPend;if(!$('#valframe')){box.innerHTML='<iframe id="valframe" title="Validador de relaciones" style="width:100%;height:calc(100vh - 230px);min-height:640px;border:1px solid var(--line);border-radius:10px;background:#fff"></iframe>';$('#valframe').srcdoc=valDoc(VALHTML);
   $('#valframe').addEventListener('load',()=>{valConectarHist();setTimeout(async()=>{await valMaestroAlTool();await valRestaurar();if(pend&&pend.length){S.valPend=null;pasarAlValidador(pend)}},500)},{once:true})}}
 catch(e){box.innerHTML=`<div class="aibox bad">No se pudo cargar el validador (${esc(e.message||String(e))}).</div>`}}
const VALV='202612291600';
function valMaeHTML(){const m=S.valMaestro;return `<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:space-between"><div><b>Maestro del mes:</b> ${m?`${esc(m.nombre)} <span class="mut small">· cargado el ${fd(m.fecha)}${m.por?' por '+esc(m.por):''}</span>`:'<span class="p-bad">sin cargar</span>'}
 <div class="small mut">Se carga una vez al mes; el validador lo usa solo cada vez que abres esta pestaña.</div></div><label class="btn ${m?'':'pri'}">${m?'Cambiar maestro':'Cargar maestro del mes'}<input type="file" accept=".xlsx,.xls,.csv" data-valmae hidden></label></div>`}
async function valMaestroAlTool(){const m=S.valMaestro,fr=$('#valframe');if(!m||!fr||!fr.contentDocument)return;const inp=fr.contentDocument.getElementById('master-input');if(!inp)return;
 try{const {data,error}=await SB.storage.from('documentos').download(m.path);if(error||!data)throw error||new Error('sin archivo');const dt=new DataTransfer();dt.items.add(new File([data],m.nombre,{type:data.type||'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}))}
 catch(e){toast('No se pudo cargar el maestro en el validador: '+(e.message||e))}}
const EVPAG={med(){return medHead()+'<div id="medbox"><p class="mut">Cargando…</p></div>'},
val(){setTimeout(()=>{cargarValidador();valPendCont();valCuentaAp();valDrvCargar()},0);
 return `<div class="head"><div><h2>Validador de relaciones</h2><p class="mut small" style="margin:6px 0 0">Cruza las relaciones de servicio con el maestro del mes, el baremo de tarifas (vigente al ${fd('2026-09-15')}) y el despacho (Data SIGNO). Solo la ve el equipo interno. Lo que avances se guarda solo en este navegador y se recupera si la herramienta se recarga, hasta que guardes la relación corregida.</p></div>
 <div class="btns"><button class="btn pri" data-act="valFull">⛶ Pantalla completa</button><button class="btn" data-act="valWin">Abrir en ventana aparte</button></div></div>
 <div id="valmae" class="panel" style="margin-bottom:14px">${valMaeHTML()}</div>
 <div id="valcasos" class="panel" style="margin-bottom:14px">${valCasosHTML()}</div>
 <div id="valenv" class="panel" style="margin-bottom:14px">${valEnvHTML()}</div>
 <div id="valrels" class="panel" style="margin-bottom:14px">${valRelsHTML()}</div>
 <div id="valdrv" class="panel" style="margin-bottom:14px">${valDrvHTML()}</div>
 <div id="valbox"></div>`},
pag(){const q=(S.pq||'').toLowerCase(),l=[...S.pags].filter(g=>!q||P(g.prov).name.toLowerCase().includes(q)||(g.ref||'').toLowerCase().includes(q)).sort((a,b)=>b.fecha.localeCompare(a.fecha)||P(a.prov).name.localeCompare(P(b.prov).name)),porPagar=S.sols.filter(s=>s.estado==='validada');
 const fechas=[...new Set(l.map(g=>g.fecha))];
 return `<div class="head"><div><h2>Pagos</h2><p class="mut small" style="margin:6px 0 0">Registra cada pago con sus facturas, la tasa BCV del día y el comprobante. El proveedor lo ve en su pestaña Pagos y desde ahí carga la nota de débito si corresponde.</p></div><button class="btn pri" data-act="newPago">Registrar pago</button></div>
 <div class="grid2"><div class="panel"><h3>Facturas listas por pagar</h3><p style="margin:10px 0 0"><b style="font-size:26px">${porPagar.length}</b> · ${money(porPagar.reduce((t,s)=>t+s.monto,0))}</p>${porPagar.length?`<p class="small">${[...new Set(porPagar.map(s=>P(s.prov).name))].slice(0,6).map(esc).join(' · ')}${new Set(porPagar.map(s=>s.prov)).size>6?' …':''}</p>`:''}</div>
 <div class="panel"><h3>Notas de débito por emitir</h3><p style="margin:10px 0 0"><b style="font-size:26px">${S.nds.filter(n=>n.estado==='solicitada').length}</b> · ${bs(S.nds.filter(n=>n.estado==='solicitada').reduce((t,n)=>t+n.bs,0))}</p></div></div>
 <div class="filters" style="margin-top:16px"><input data-in="pq" placeholder="Buscar proveedor o referencia" value="${esc(S.pq||'')}" aria-label="Buscar pagos"></div>
 ${l.length?fechas.map(f=>{const del=l.filter(g=>g.fecha===f);return `<h3 style="margin:18px 0 8px">${fd(f)} · ${del.length} pago${del.length>1?'s':''} · ${bs(del.reduce((t,g)=>t+g.bs,0))}</h3><div class="cards">${del.map(g=>pagoCard(g,true)).join('')}</div>`}).join(''):'<div class="empty">No hay pagos registrados.</div>'}`}};
/* ---------- Zonas de cobertura: vista del equipo interno (solo consulta) ----------
   Todos los proveedores APH y MULTIPLE (la Red de urgencias no lleva zonas de cobertura). Los datos vienen de la
   hoja de cobertura de cada proveedor (sincronizada cada hora); aquí no se edita nada. */
const cobZ=p=>(p.cob||[]).flatMap(x=>Object.entries(x.z||{}).flatMap(([m,l])=>l.map(r=>({estado:x.estado,mun:m,par:r[0]||'',t:r[1],amb:r[2]}))));
const cobSt=p=>{const{t,c}=cobTot(p);return !t?'sin':!c?'vacia':c>=t?'completa':'parcial'};
const COBST={sin:['No llenó la hoja','p-bad'],vacia:['Hoja vacía','p-bad'],parcial:['Incompleta','p-warn'],completa:['Completa','p-ok']};
const cobProvs=()=>S.provs.filter(p=>!isRU(p)).sort((a,b)=>a.name.localeCompare(b.name,'es'));
function cobRows(){const q=valN(S.zq),fe=S.ze||'',fs=S.zf||'';
 const l=cobProvs().filter(p=>(!q||valN(p.name+' '+(p.estado||'')).includes(q))&&(!fe||(p.cob||[]).some(x=>x.estado===fe))&&(!fs||cobSt(p)===fs));
 if(!l.length)return '<tr><td colspan="6" class="mut">No hay proveedores con ese filtro.</td></tr>';
 return l.map(p=>{const{t,c}=cobTot(p),pct=t?Math.round(c/t*100):0,z=cobZ(p).filter(r=>!fe||r.estado===fe),st=COBST[cobSt(p)],n24=z.filter(r=>r.t==='24').length,amb=z.filter(r=>r.amb==='S').length;
  return `<tr><td data-l="Proveedor"><b>${esc(p.name)}</b><div class="mut small">${esc(p.id)} · ${esc(catTxt(p))}</div></td>
  <td data-l="Estados">${(p.cob||[]).length?(p.cob||[]).map(x=>`<div class="small">${esc(x.estado)} · ${x.completadas}/${x.parroquias}</div>`).join(''):'<span class="mut small">—</span>'}</td>
  <td data-l="Avance">${t?`<b>${c} de ${t}</b> (${pct} %)<div class="prog" style="margin-top:4px"><i style="width:${pct}%"></i></div>`:'<span class="mut small">—</span>'} ${pill(st[0],st[1])}</td>
  <td data-l="Con cobertura">${z.length?`${z.length} parroquia(s)<div class="mut small">24 h: ${n24} · con ambulancia: ${amb}</div>`:'<span class="mut small">—</span>'}</td>
  <td data-l="Nota">${cobScore(p)} de 5</td>
  <td>${(p.cob||[]).length?`<button class="btn" data-act="verCob" data-id="${esc(p.id)}">Ver detalle</button>`:''}</td></tr>`}).join('')}
function cobPorEstado(){const by={};cobProvs().forEach(p=>(p.cob||[]).forEach(x=>{const e=by[x.estado]=by[x.estado]||{tot:0,par:new Set(),provs:new Set(),p24:new Set()};e.tot=Math.max(e.tot,x.parroquias||0);
  Object.entries(x.z||{}).forEach(([m,l])=>l.forEach(r=>{if(!r[0])return;const k=m+'|'+r[0];e.par.add(k);e.provs.add(p.id);if(r[1]==='24')e.p24.add(k)}))}));
 const l=Object.entries(by).sort((a,b)=>a[0].localeCompare(b[0],'es'));if(!l.length)return '<p class="mut">Todavía no hay hojas de cobertura sincronizadas.</p>';
 return `<div class="scroll"><table class="stack"><thead><tr><th>Estado</th><th>Proveedores con cobertura</th><th>Parroquias cubiertas</th><th>Cubiertas 24 h</th></tr></thead><tbody>${l.map(([k,e])=>{const pct=e.tot?Math.round(e.par.size/e.tot*100):0;
  return `<tr><td data-l="Estado"><b>${esc(k)}</b></td><td data-l="Proveedores">${e.provs.size}</td><td data-l="Parroquias cubiertas">${e.par.size}${e.tot?` de ${e.tot} (${pct} %)<div class="prog" style="margin-top:4px"><i style="width:${Math.min(pct,100)}%"></i></div>`:''}</td><td data-l="24 h">${e.p24.size}</td></tr>`}).join('')}</tbody></table></div>
 <p class="small mut" style="margin:8px 0 0">Parroquias cubiertas: las marcadas con cobertura por al menos un proveedor.</p>`}
const EVRU={
cas(){const f=S.kf||'pend',l=S.cas.filter(c=>f==='todos'||(f==='pend'?['recibido','revision'].includes(c.estado):c.estado===f)).sort((a,b)=>(b.fcarga||'').localeCompare(a.fcarga||''));
 const F=[['pend','Por revisar'],['abierto','En curso (coordinación)'],['devuelto','Devueltos'],['aprobado','Aprobados'],['no_aprobado','No aprobados'],['todos','Todos']];
 return `<div class="head"><div><h2>Casos de la red de urgencias</h2><p class="mut small" style="margin:6px 0 0">Los casos de la app de coordinación llegan solos con su carpeta del Drive. Mientras coordinación los atiende quedan «En curso»; al cerrarse (expediente completo) pasan solos a «Por revisar»: indica el monto aprobado y se crea la solicitud de factura. La clínica solo carga la factura. Cada caso llega con su expediente. Al aprobarlo se crea la solicitud de factura por el monto aprobado, con la tasa BCV del día.</p></div></div>
 <div class="filters" role="group" aria-label="Filtrar casos">${F.map(([k,t])=>`<button data-act="kf" data-v="${k}" aria-pressed="${f===k}">${t} (${k==='todos'?S.cas.length:k==='pend'?S.cas.filter(c=>['recibido','revision'].includes(c.estado)).length:S.cas.filter(c=>c.estado===k).length})</button>`).join('')}</div>
 ${l.length?`<div class="cards">${l.map(c=>casoCard(c,true)).join('')}</div>`:'<div class="empty">No hay casos en este filtro.</div>'}`},
min(){const sueltas=S.mins.filter(m=>!m.grupo),grupos=Object.values(S.mins.filter(m=>m.grupo).reduce((a,m)=>((a[m.grupo]=a[m.grupo]||[]).push(m),a),{}));
 const items=[...sueltas.map(m=>({f:m.fecha,h:minutaBox(m,true)})),...grupos.map(g=>({f:g[0].fecha,h:minutaGrupo(g)}))].sort((a,b)=>b.f.localeCompare(a.f)),pc=S.mins.filter(m=>!m.conforme).length;
 return `<div class="head"><div><h2>Minutas</h2><p class="mut small" style="margin:6px 0 0">${items.length} minutas · ${pc} lecturas sin confirmar.</p></div><button class="btn pri" data-act="editMin">Nueva minuta</button></div>
 ${items.length?`<div class="cards">${items.map(x=>x.h).join('')}</div>`:'<div class="empty">Todavía no hay minutas.</div>'}`}
};

/* ---------- Vista proveedor ---------- */
const PV={
med(){return medHead()+'<div id="medbox"><p class="mut">Cargando…</p></div>'},
min(){return PVRU.min()},
pag(){const l=[...mine(S.pags)].sort((a,b)=>b.fecha.localeCompare(a.fecha)),tot=l.reduce((t,g)=>t+g.bs,0),pend=mine(S.nds).filter(n=>n.estado==='solicitada'||n.estado==='rechazada');
 return `<div class="head"><div><h2>Pagos</h2><p class="mut small" style="margin:6px 0 0">Cada pago que te hicimos, con su comprobante y las facturas que cubre. Si la tasa BCV subió entre la emisión de la factura y el pago, te corresponde una nota de débito por el diferencial: cárgala aquí mismo.</p></div></div>
 <div class="grid2"><div class="panel"><h3>Recibido</h3><p style="margin:10px 0 0"><b style="font-size:26px">${bs(tot)}</b></p><p class="small mut">${l.length} pago${l.length===1?' registrado':'s registrados'}</p></div>
 <div class="panel"><h3>Notas de débito por emitir</h3>${pend.length?`<p style="margin:10px 0 0"><b style="font-size:26px">${pend.length}</b> · ${bs(pend.reduce((t,n)=>t+n.bs,0))}</p><p class="small mut">Usa «Cargar nota de débito» en el pago correspondiente.</p>`:'<p class="mut">No tienes notas de débito pendientes.</p>'}</div></div>
 ${l.length?`<div class="cards" style="margin-top:16px">${l.map(g=>pagoCard(g,false)).join('')}</div>`:'<div class="empty">Todavía no hay pagos registrados.</div>'}`},
cob(){if(S.cobEd&&PARR)return cobEditor();const p=P(S.prov),l=p.cob||[],{t,c}=cobTot(p),pct=t?Math.round(c/t*100):0,e=last(p),a=e&&e.areas.find(x=>x.a==='Zonas de cobertura');
 return `<div class="head"><div><h2>Zonas de cobertura</h2><p class="mut small" style="margin:6px 0 0">Las parroquias donde prestas servicio, por estado. Mantener tu planilla completa cuenta en tu evaluación.</p><p class="mut small" style="margin:4px 0 0">${p.cobP?'Planilla llenada en el portal (se ve de inmediato). ':''}${cobFecha()}</p></div><div class="btns"><button class="btn pri" data-act="cobEdAbrir">${l.length?'Actualizar mi planilla':'Llenar mi planilla'}</button></div></div>
 <div class="grid2"><div class="panel"><h3>Avance de tu hoja</h3>${l.length?`<p style="margin:10px 0 0"><b>${c} de ${t} parroquias llenadas</b> (${pct} %)</p><div class="prog"><i style="width:${pct}%"></i></div>`:'<p class="mut">Todavía no has llenado la hoja de zonas de cobertura.</p>'}</div>
 <div class="panel"><h3>Puntuación en tu evaluación</h3>${a?`<p style="margin:10px 0 0"><b style="font-size:28px">${esc(a.n)}</b> <span class="mut">/ 5</span></p><p class="small">${esc(a.lv)}</p>`:`<p class="mut">Se calcula en tu próxima evaluación: ${esc(cobTxt(p))}.</p>`}<p class="small mut">Hoja completa = 5; a medias, según el porcentaje llenado; sin llenar = 0.</p></div></div>
 ${l.length?`<div class="panel" style="margin-top:16px"><h3>Por estado</h3><ul class="list">${l.map(x=>`<li><span>${esc(x.estado)} · ${x.completadas} de ${x.parroquias} ${x.completadas<x.parroquias?pill('Incompleta','p-warn'):pill('Completa','p-ok')}</span>${x.src==='portal'?`<button class="btn" data-act="cobEdAbrir">${x.completadas<x.parroquias?'Completar en el portal':'Editar'}</button>`:x.hoja?`<a class="btn" href="${esc(x.hoja)}" target="_blank" rel="noopener">${x.completadas<x.parroquias?'Completar hoja':'Abrir hoja'}</a>`:''}</li>`).join('')}</ul></div>
 <div style="margin-top:16px">${cobDetail(p,true)}</div>`:''}`},
inicio(){const p=P(S.prov),e=last(p),c=p.clase,ex=expOf(S.prov),nx=ex.filter(r=>ACCION.includes(dst(r))).length,ok=ex.filter(r=>['vigente','recibido','porvencer','noaplica','opcional'].includes(dst(r))).length,pct=Math.round(ok/ex.length*100),r=rankOf(p);
 const has=recsOf(S.prov).length,expTodo=has?(nx?`Actualizar ${nx} documento${nx>1?'s':''} de tu expediente`:''):(semOf(p)==='verde'?'':'Registrar tu expediente en el portal');
 const todo=[...(expTodo?[[expTodo,'exp']]:[]),...mine(S.sols).filter(x=>x.estado==='pendiente').map(x=>[`Cargar factura para ${x.id} (${money(x.monto)})`,'fac']),
  ...mine(S.sols).filter(x=>x.estado==='rechazada').map(x=>[`Corregir factura de ${x.id}: fue rechazada`,'fac']),
  ...mine(S.nds).filter(x=>x.estado==='solicitada'||x.estado==='rechazada').map(x=>[`Emitir nota de débito de la factura ${x.fac} (${bs(x.bs)})`,'nd']),
  ...mine(S.incs).filter(x=>x.estado==='esperando').map(x=>[`Responder incidencia ${x.id}: ${x.asunto}`,'inc'])];
 return `<section class="hero"><div><div class="grade"><div class="letter ${c?'c'+esc(c):'cN'}" aria-label="Tipo ${esc(c||'sin asignar')}">${esc(c||'–')}</div><div>
  <div class="mut small">${esc(p.id)}${p.rif?' · RIF '+esc(p.rif):''}</div><h2 style="margin:6px 0 8px">${esc(p.name)}</h2>
  <div class="btns" style="font-weight:600;align-items:center">${c?`Proveedor tipo ${esc(c)}`:'Sin tipo asignado'} ${statTag(p.status)}</div>
  ${e?`<div class="score" style="margin-top:12px;color:${noteColor(e.nota)}">${fmtN(e.nota)}<span class="mut" style="font-size:18px"> / 5</span></div><div class="small"><b>Nota global de ${esc(e.per.toLowerCase())}</b>${r?` · puesto ${r[0]} de ${r[1]}`:''}</div>`:''}</div></div>
  <div class="facts"><span><b>Base:</b> ${esc(p.ciudad)}, ${esc(p.estado)}</span>${p.horario?`<span><b>Horario:</b> ${esc(p.horario)}</span>`:''}${p.cat?`<span><b>Categoría:</b> ${esc(catTxt(p))}</span>`:''}</div></div>
  <div><h3 style="margin-bottom:14px">Calificación por área</h3>${e?`<div class="crit">${areaRows(e)}</div>
  ${(b=>b?`<p class="small" style="margin:12px 0 0"><b>${esc(b.a)}:</b> ${esc(b.n)} (${esc(b.lv)})</p>`:'')(e.areas.find(a=>/^Bono/.test(a.a)))}<p class="small mut" style="margin:12px 0 0">Escala de 1 (muy bajo) a 5 (muy bueno), con los mismos cortes para toda la red.</p>`
  :`<p class="mut">Todavía no tienes evaluaciones registradas. Cuando se publique la del mes, aquí verás tu nota por área.</p>`}</div></section>
 ${(l=>l.length?certCard(p,l[0])+(l.length>1?`<p class="small" style="margin:8px 0 0"><b>Otros logros:</b> ${l.slice(1).map(x=>`<button class="btn" style="padding:4px 10px" data-act="certPrint" data-per="${esc(x.per)}">${esc(x.per)} · ${fmtN(x.nota)}</button>`).join(' ')}</p>`:''):'')(logros(p))}
 <div class="grid2">${cobPanel(p,false)}</div>
 <div class="grid2"><div class="panel"><h3>Requiere tu atención</h3>${todo.length?`<ul class="list">${todo.map(([t,tab])=>`<li><span>${esc(t)}</span><button class="btn" data-act="tab" data-v="${tab}">Ir</button></li>`).join('')}</ul>`:`<p class="mut">No tienes trámites pendientes.</p>`}</div>
 <div class="panel"><h3>Mi expediente</h3><div style="margin-top:10px">${semTag(p)||'<span class="mut small">Sin semáforo en Drive</span>'}</div><p style="margin:10px 0 0"><b>${ok} de ${ex.length} documentos al día</b> (${pct} %)${recsOf(S.prov).length?'':drvOK(S.prov)?' · <span class="mut">completo según la carpeta en Drive</span>':' · <span class="mut">expediente no registrado en el Excel</span>'}</p><div class="prog"><i style="width:${pct}%"></i></div>
 <button class="btn" data-act="tab" data-v="exp">Ver expediente</button></div></div>
 ${e?`<section class="panel" style="margin-top:32px"><h2 style="margin-bottom:14px">Detalle de tu evaluación</h2>${evalDetail(p,e,false)}</section>`:''}`},
exp(){const l=sortExp(expOf(S.prov)),virt=!recsOf(S.prov).length,ok=l.filter(r=>['vigente','recibido','porvencer','noaplica','opcional'].includes(dst(r))).length,pct=Math.round(ok/l.length*100);
 return `<div class="head"><div><h2>Mi expediente</h2><p class="mut small" style="margin:6px 0 0">Los recaudos que exige el contrato, ordenados como en tu carpeta: empresa, salud y flota. Cada documento que cargues pasa a revisión.</p></div><div class="btns">${semTag(P(S.prov))}<button class="btn pri" data-act="newDoc" data-prov="${esc(S.prov)}">+ Cargar otro documento</button></div></div>
 ${virt?(drvOK(S.prov)?`<div class="info" style="margin-bottom:16px">Tu expediente está completo según tu carpeta en Drive. Usa «Ver en Drive» en cada documento para abrir su carpeta. Cuando renueves un documento, cárgalo aquí para mantenerlo al día.</div>`:`<div class="info" style="margin-bottom:16px">Tu expediente aún no está registrado en el portal. Carga los ${l.length} documentos requeridos.</div>`):''}
 <p style="margin:0"><b>${ok} de ${l.length} documentos al día</b> (${pct} %)</p><div class="prog"><i style="width:${pct}%"></i></div>
 <div class="chips">${DORD.map(k=>[k,l.filter(r=>dst(r)===k).length]).filter(x=>x[1]).map(([k,v])=>pill(`${DST[k][0]}: ${v}`,DST[k][1])).join('')}</div>
 ${expTable(l,false)}`},
rel(){const r=[...mine(S.rels)].sort((a,b)=>b.desde.localeCompare(a.desde));
 return `<div class="head"><div><h2>Relaciones de servicio</h2><p class="mut small" style="margin:6px 0 0">Carga cada semana el Excel «Relación de servicios para asistencias médicas». Revisamos caso por caso y, con los aprobados, te pedimos la factura.</p></div><button class="btn pri" data-act="newRel">Cargar relación semanal</button></div>
 ${r.length?`<div class="cards">${r.map(x=>{const t=relTot(x),sol=S.sols.find(s=>s.rel===x.id);return `<article class="card"><div><div class="mut small">${esc(x.id)} · cargada el ${fd(x.fecha)} · ${fileLink(x.arch,x.archPath)}${ejTag(x)}</div><h3 style="margin:4px 0">${esc(x.sem)}</h3>
  <div class="small">${t.n} casos · ${money(t.m)}${(tr=>tr?` · tasa BCV ${nf(tr.v,4)} del ${fd(tr.d)}`:'')(relRate(x))}</div></div><div class="acts">${pill(...RST[x.estado])}</div>
  ${x.estado==='devuelta'?`<div class="why"><b>Devuelta para corregir:</b> ${esc(x.nota||'')}<div style="margin-top:8px"><button class="btn pri" data-act="newRel" data-id="${esc(x.id)}">Cargar nueva versión</button></div></div>`:''}
  ${x.corregida?`<div class="info">Relación corregida por Grupo Nueve Once: ${fileLink(x.corregida,x.corrPath)} (${fd(x.fcorr)})</div>`:''}
  ${x.estado==='revisada'?`<div class="tots"><span class="p-ok"><b>${t.aprobado.n}</b> aprobados · ${money(t.aprobado.m)}</span><span class="p-warn"><b>${t.pendiente.n}</b> pendientes · ${money(t.pendiente.m)}</span><span class="p-bad"><b>${t.no_aprobado.n}</b> no aprobados · ${money(t.no_aprobado.m)}</span></div>
   <div class="info">${sol?`Solicitud de factura ${esc(sol.id)} por ${money(sol.monto)}. `:''}${t.pendiente.n?'Los casos pendientes pasan a la próxima semana cuando completes lo indicado.':''}</div>`:''}
  ${x.casos.length?`<details class="full"><summary>Ver casos (${x.casos.length})</summary>${casesTable(x,false)}</details>`:''}</article>`}).join('')}</div>`:`<div class="empty">Aún no has cargado relaciones.</div>`}`},
fac(){const s=[...mine(S.sols)].sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));
 const pg=mine(S.sols).filter(x=>x.estado==='pagada'),np=mine(S.sols).filter(x=>x.fac&&x.estado!=='pagada');
 return `<div class="head"><div><h2>Facturas</h2><p class="mut small" style="margin:6px 0 0">Factura solo lo que te solicitemos aquí, por el monto exacto de los casos aprobados.</p></div></div>
 <div class="kpis k4" style="margin-bottom:22px"><div class="kpi" style="cursor:default"><b class="p-ok">${pg.length}</b>Pagadas · ${money(pg.reduce((t,x)=>t+x.monto,0))}</div><div class="kpi" style="cursor:default"><b class="p-warn">${np.length}</b>No pagadas · ${money(np.reduce((t,x)=>t+x.monto,0))}</div></div>
 <div class="steps s5"><div><b>Relación revisada</b><span class="mut">Revisamos cada caso.</span></div><div><b>Solicitud de factura</b><span class="mut">Por el total aprobado.</span></div><div><b>Carga de factura</b><span class="mut">Subes el PDF y sus datos.</span></div><div><b>Factura lista</b><span class="mut">La validamos y la programamos.</span></div><div><b>Pago</b><span class="mut">En bolívares, a tasa BCV del día.</span></div></div>
 ${s.length?`<div class="cards">${s.map(x=>{const r=S.rels.find(r=>r.id===x.rel);return`<article class="card"><div><div class="mut small">${esc(x.id)}${x.fecha?' · '+fd(x.fecha):''}${ejTag(x)}</div><h3 style="margin:4px 0">${isG(x)?esc(gTxt(x)):x.caso?'Caso '+esc((S.cas.find(c=>c.id===x.caso)||{}).caso||''):r?esc(r.sem):'Factura '+esc(x.fac?x.fac.num:'')}</h3>
  <div class="small">${r?`Relación ${esc(x.rel)} · `:''}Monto a facturar <b>${money(x.monto)}</b></div>
  ${x.fac?`<div class="small mut">Factura ${esc(x.fac.num)}${x.fac.ctrl?' · Control '+esc(x.fac.ctrl):''} · ${fd(x.fac.fecha)} · ${money(x.fac.monto)}${x.fac.tasa?` · tasa ${nf(x.fac.tasa,4)} · ${bs(x.fac.bs)}`:''}</div>`:''}${x.fac?`<div class="small">${x.fisico?`<span class="p-ok">✔ Factura física entregada</span> el ${fd(x.fisico.fecha)}`:'<span class="p-warn">Factura física: pendiente de entregar</span>'}</div>`:''}${x.tasa&&!x.fac?`<div class="small mut">Tasa de referencia${x.rel?" de la relación":""}: ${nf(x.tasa.v,4)} del ${fd(x.tasa.d)}</div>`:''}</div>
  <div class="acts">${x.estado==='pagada'?'':pill(...SST[x.estado])}${payTag(x)}${x.estado==='pendiente'?`<button class="btn pri" data-act="upFac" data-id="${esc(x.id)}">Cargar factura</button>`:''}${x.estado==='rechazada'?`<button class="btn pri" data-act="upFac" data-id="${esc(x.id)}">Enviar factura corregida</button>`:''}</div>
  ${x.docSol?`<div class="info">Solicitud de factura: relación corregida ${fileLink(x.docSol,x.docSolPath)}</div>`:''}${x.estado==='rechazada'?`<div class="why"><b>Por qué se rechazó:</b> ${esc(x.motivo)}</div>`:''}${x.estado==='enviada'&&x.ai?`<div class="full">${aiBox(x.ai)}</div>`:''}
  ${x.estado==='validada'?`<div class="info">Factura conforme, aún no pagada. Pago previsto${x.venc?' a partir del '+fd(x.venc):' próximamente'}.</div>`:''}
  ${x.estado==='pagada'?`<div class="info">Pagada el ${fd(x.pago.fecha)} en bolívares a tasa BCV ${nf(x.pago.tasa,4)}: ${bs(x.monto*x.pago.tasa)}.</div>`:''}</article>`}).join('')}</div>`:`<div class="empty">No tienes solicitudes de factura.</div>`}`},
nd(){const n=[...mine(S.nds)].sort((a,b)=>(a.estado==='solicitada'||a.estado==='rechazada'?0:1)-(b.estado==='solicitada'||b.estado==='rechazada'?0:1)||b.fpag.localeCompare(a.fpag));
 return `<div class="head"><div><h2>Notas de débito</h2><p class="mut small" style="margin:6px 0 0">Tus facturas están en dólares y las pagamos en bolívares a la tasa BCV del día de pago. La diferencia con la tasa del día de emisión la documentas con una nota de débito por el monto que calculamos aquí.</p></div><button class="btn pri" data-act="newNd">Cargar nota de débito</button></div>
 ${n.length?`<div class="cards">${n.map(x=>`<article class="card"><div><div class="mut small">Factura ${esc(x.fac)} · pagada el ${fd(x.fpag)}${ejTag(x)}</div><h3 style="margin:4px 0">${bs(x.bs)}</h3>
  ${x.num?`<div class="small">Nota de débito ${esc(x.num)}${x.ctrl?' · Control '+esc(x.ctrl):''}${x.frec?' · recibida el '+fd(x.frec):''}</div>`:''}</div>
  <div class="acts">${pill(...NST[x.estado])}${x.estado==='solicitada'||x.estado==='rechazada'?`<button class="btn pri" data-act="upNd" data-id="${esc(x.id)}">Cargar nota de débito</button>`:''}</div>
  ${x.estado==='rechazada'?`<div class="why"><b>Por qué se rechazó:</b> ${esc(x.motivo)}</div>`:''}
  <details class="full"><summary>Ver cálculo</summary>${ndCalc(x)}</details></article>`).join('')}</div>`:`<div class="empty">No tienes notas de débito pendientes. Usa «Cargar nota de débito» para enviar una.</div>`}`},
inc(){const l=incList(mine(S.incs));
 return `<div class="head"><div><h2>Incidencias</h2><p class="mut small" style="margin:6px 0 0">Reporta problemas con pagos, facturas, relaciones o el portal, y responde las que te abramos sobre el servicio.</p></div><button class="btn pri" data-act="newInc">Reportar incidencia</button></div>
 ${incFilters(mine(S.incs))}
 ${l.length?`<div class="cards">${l.map(x=>{const m=x.msgs[x.msgs.length-1];return`<article class="card"><div><div class="mut small">${esc(x.id)} · ${esc(x.cat)} · ${x.origen==='prov'?'Reportada por ti':'Abierta por Grupo Nueve Once'} · ${fd(x.fecha)}${ejTag(x)}</div><h3 style="margin:4px 0">${esc(x.asunto)}</h3>
  <div class="small">${prio(x.prio)} · ${x.ref?`Ref. ${esc(x.ref)} · `:''}Atiende: ${esc(x.resp)}</div></div>
  <div class="acts">${pill(...IST[x.estado])}<button class="btn ${x.estado==='esperando'?'pri':''}" data-act="viewInc" data-id="${esc(x.id)}">${x.estado==='esperando'?'Responder':'Ver conversación'}</button></div>
  <div class="snip"><b>${m.de==='prov'?'Tú':'GNO'}:</b> ${esc(m.txt.length>140?m.txt.slice(0,140)+'…':m.txt)}</div></article>`}).join('')}</div>`:`<div class="empty">No hay incidencias en este filtro.</div>`}`}
};

/* ---------- Vista equipo interno ---------- */
function provRows(){const q=S.q.trim().toLowerCase();let l=S.provs.filter(p=>(!q||[p.name,p.rif,p.ciudad,p.estado,p.contacto,p.email,p.id].join(' ').toLowerCase().includes(q))&&(!S.fc||(S.fc==='-'?!p.clase:p.clase===S.fc))&&(!S.fe||p.estado===S.fe)&&(!S.fk||(S.fk==='ru'?tieneRU(p):S.fk==='multi'?isMulti(p):tieneAPH(p)))&&(!S.fs||(S.fs==='-'?!semOf(p):semOf(p)===S.fs)));
 const nv=p=>{const e=last(p);return e&&e.nota!=null?e.nota:null};
 if(S.so==='desc')l=[...l].sort((a,b)=>(nv(b)??-1)-(nv(a)??-1));else if(S.so==='asc')l=[...l].sort((a,b)=>(nv(a)??9)-(nv(b)??9));
 return l.map(p=>{const e=last(p),s=expStat(p.id),r=rankOf(p),ng=guardiasDe(p.id).length;return `<tr><td>${provCell(p.id)}${ng?`<div class="small p-sl">${ng} guardia${ng>1?'s':''} de prevención</div>`:''}</td><td>${esc(p.ciudad)}<div class="mut small">${esc(p.estado)}</div></td><td class="small" style="overflow-wrap:anywhere">${esc(p.contacto)}<div>${esc(p.email)}</div><div class="mut">${esc(p.tel)}</div></td><td>${statTag(p.status)}</td><td>${isRU(p)?pill('Red de urgencias','p-sl'):claseTag(p.clase)}</td>
 <td>${isRU(p)?`<span class="small">${S.mins.filter(m=>m.prov===p.id).length} minutas</span>`:e?`<b style="font-size:18px;color:${noteColor(e.nota)}">${fmtN(e.nota)}</b><span class="mut"> / 5</span>${r?`<div class="mut small">Puesto ${r[0]} de ${r[1]}</div>`:''}`:'<span class="mut small">Sin evaluación</span>'}</td>
 <td>${semTag(p)}${s.has?`<div class="small" style="margin-top:4px"><span class="mini"><i style="width:${s.pct}%"></i></span>${s.pct} % al día</div>`:''}${s.vencido?`<div class="small p-bad">${s.vencido} vencido${s.vencido>1?'s':''}</div>`:''}</td>
 <td><div class="btns"><button class="btn" data-act="viewEval" data-id="${esc(p.id)}">Evaluación</button><button class="btn" data-act="viewExp" data-id="${esc(p.id)}">Expediente</button></div></td></tr>`}).join('')||'<tr><td colspan="8" class="mut">Ningún proveedor coincide con la búsqueda.</td></tr>'}
const EV={
acc(){setTimeout(loadUsers,0);return `<div class="head"><div><h2>Accesos al portal</h2><p class="mut small" style="margin:6px 0 0" id="accKpi">Cada proveedor entra con su correo y contraseña y solo ve su información.</p></div><div class="btns"><button class="btn" data-act="accRefresh">Actualizar</button><button class="btn pri" data-act="accNew">Crear acceso</button></div></div>
 <div class="tools" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr)"><input type="search" data-in="aq" placeholder="Buscar proveedor" value="${esc(S.aq)}" aria-label="Buscar proveedor"><select data-in="af" aria-label="Filtrar"><option value="">Todos</option><option value="con" ${S.af==='con'?'selected':''}>Con acceso</option><option value="sin" ${S.af==='sin'?'selected':''}>Sin acceso</option></select></div>
 <div class="scroll"><table class="stack"><thead><tr><th>Proveedor</th><th>Correo registrado</th><th>Accesos</th><th></th></tr></thead><tbody id="accBody"></tbody></table></div>
 <div class="panel" style="margin-top:28px"><h3>Equipo interno</h3><div id="accGno" style="margin-top:10px"></div></div>`},
res(){const c=counts(),porPagar=S.sols.filter(s=>s.estado==='validada'),ndPend=S.nds.filter(n=>n.estado==='solicitada'),low=S.provs.filter(p=>{const e=last(p);return e&&e.nota<=1.5}),venc=S.provs.filter(p=>expStat(p.id).vencido>0).length;
 const pend=[...S.cas.filter(c=>['recibido','revision'].includes(c.estado)).map(c=>[`${P(c.prov).name}: caso ${c.caso} por revisar`,'cas']),...S.incs.filter(i=>i.estado==='abierta'||(i.estado==='proceso'&&i.msgs[i.msgs.length-1].de==='prov')).map(i=>[`${i.id} · ${P(i.prov).name}: incidencia «${i.asunto}»`,'inc']),...S.rels.filter(r=>r.estado==='revision').map(r=>[`${P(r.prov).name}: relación ${r.sem} por revisar`,'rel']),...S.sols.filter(s=>s.estado==='enviada').map(s=>[`${P(s.prov).name}: factura ${s.fac.num} por validar`,'fac']),...S.nds.filter(n=>n.estado==='enviada').map(n=>[`${P(n.prov).name}: nota de débito ${n.num} por revisar`,'nd']),...S.recs.filter(r=>r.rev==='pendiente').map(r=>[`${P(r.prov).name}: documento «${r.name}» por revisar`,'exp']),...(low.length?[[`${low.length} proveedores con nota global de 1,5 o menos en noviembre`,'prv']]:[]),...(venc?[[`${venc} proveedores tienen documentos vencidos`,'exp']]:[])];
 return `<div class="head"><h2>Bandeja de trabajo</h2><button class="btn" data-act="cfg">Datos fiscales, tasas y correo</button></div>${S.cfg.rif?'':'<div class="aibox warn" style="margin-bottom:16px">Falta el RIF de Grupo Nueve Once para que la IA lo verifique en facturas y notas de débito. <button class="linkbtn" data-act="cfg">Agregarlo</button></div>'}<div class="kpis k4">
 <button class="kpi" data-act="tab" data-v="rel"><b>${c.rel}</b>Relaciones por revisar</button><button class="kpi" data-act="tab" data-v="fac"><b>${c.fac}</b>Facturas por validar</button><button class="kpi" data-act="tab" data-v="fac"><b>${porPagar.length}</b>Facturas listas por pagar</button><button class="kpi" data-act="tab" data-v="nd"><b>${ndPend.length}</b>Notas de débito por recibir</button><button class="kpi" data-act="tab" data-v="inc"><b>${c.inc}</b>Incidencias nuevas</button><button class="kpi" data-act="tab" data-v="exp"><b>${c.exp}</b>Documentos por revisar</button></div>
 <div class="panel" style="margin-top:28px"><h3>Pendientes</h3>${pend.length?`<ul class="list">${pend.map(([t,tab])=>`<li><span>${esc(t)}</span><button class="btn" data-act="tab" data-v="${tab}">Abrir</button></li>`).join('')}</ul>`:`<p class="mut">Todo al día.</p>`}</div>`},
prv(){const n=k=>S.provs.filter(p=>p.clase===k).length,est=[...new Set(S.provs.map(p=>p.estado))].sort(),ev=S.provs.filter(p=>last(p)),avg=ev.reduce((t,p)=>t+last(p).nota,0)/(ev.length||1);
 return `<div class="head"><div><h2>Proveedores y clasificación</h2><p class="mut small" style="margin:6px 0 0">${S.provs.length} proveedores · tipo A: ${n('A')} · B: ${n('B')} · C: ${n('C')} · sin tipo: ${n('')}. ${ev.length} evaluados en noviembre, nota media ${fmtN(Math.round(avg*10)/10)} de 5.</p></div><button class="btn pri" data-act="newProv">+ Nuevo proveedor (APH o Red)</button></div>
 <div class="tools"><input id="q" data-in="q" type="search" placeholder="Buscar por nombre, RIF, ciudad o contacto" value="${esc(S.q)}" aria-label="Buscar proveedor">
 <select data-in="fk" aria-label="Filtrar por categoría"><option value="">Todas las categorías</option><option value="aph" ${S.fk==='aph'?'selected':''}>APH</option><option value="ru" ${S.fk==='ru'?'selected':''}>Red de urgencias</option><option value="multi" ${S.fk==='multi'?'selected':''}>Múltiple (APH y Red)</option></select>
 <select data-in="fc" aria-label="Filtrar por tipo"><option value="">Todos los tipos</option>${['A','B','C'].map(k=>`<option value="${k}" ${S.fc===k?'selected':''}>Tipo ${k}</option>`).join('')}<option value="-" ${S.fc==='-'?'selected':''}>Sin tipo</option></select>
 <select data-in="fe" aria-label="Filtrar por estado"><option value="">Todos los estados</option>${est.map(e=>`<option ${S.fe===e?'selected':''}>${esc(e)}</option>`).join('')}</select>
 <select data-in="fs" aria-label="Filtrar por semáforo"><option value="">Todo semáforo</option>${Object.entries(SEMC).map(([k,[t]])=>`<option value="${k}" ${S.fs===k?'selected':''}>${t}</option>`).join('')}<option value="-" ${S.fs==='-'?'selected':''}>Sin carpeta</option></select>
 <select data-in="so" aria-label="Ordenar"><option value="">Orden por código</option><option value="desc" ${S.so==='desc'?'selected':''}>Mejor nota primero</option><option value="asc" ${S.so==='asc'?'selected':''}>Peor nota primero</option></select></div>
 <div class="scroll"><table class="stack"><thead><tr><th>Proveedor</th><th>Ubicación</th><th>Contacto</th><th>Estatus</th><th>Tipo</th><th>Nota nov.</th><th>Expediente</th><th></th></tr></thead><tbody id="provBody">${provRows()}</tbody></table></div>`},
exp(){const ids=S.provs.map(p=>p.id),st=Object.fromEntries(ids.map(i=>[i,expStat(i)])),tot=k=>(S.expProv&&st[S.expProv]?[S.expProv]:ids).reduce((t,i)=>t+st[i][k],0),con=ids.filter(i=>st[i].has).length,pendT=S.recs.filter(r=>r.rev==='pendiente'),pend=pendT.filter(r=>!S.expProv||r.prov===S.expProv),f=S.expF;
 const ep=S.expProv||'',q=valN(S.expQ||''),kc=S.expCat||'',list=S.provs.filter(p=>{const s=st[p.id];if(ep)return p.id===ep;return (q||f==='todos'||(f==='con'?s.has:f==='sin'?!s.has:(s.vencido+s.porvencer)>0))&&(!q||valN(p.name+' '+p.id+' '+(p.rif||'')).includes(q))&&(!kc||(kc==='RU'?isRU(p):kc==='MULTIPLE'?isMulti(p):!isRU(p)&&!isMulti(p)))}).sort((a,b)=>(st[b.id].vencido-st[a.id].vencido)||(st[a.id].pct-st[b.id].pct));
 const F=[['con','Con expediente',con],['alerta','Con vencidos o por vencer',ids.filter(i=>st[i].vencido+st[i].porvencer>0).length],['sin','Sin expediente',ids.length-con],['todos','Todos',ids.length]];
 return `<div class="head"><div><h2>Expedientes de proveedores</h2><p class="mut small" style="margin:6px 0 0">${con} de ${ids.length} proveedores tienen expediente registrado (${S.provs.filter(p=>!recsOf(p.id).length&&drvOK(p.id)).length} de ellos completos según su carpeta en Drive, sin faltantes); ${S.provs.filter(p=>p.sem.length).length} tienen carpeta con semáforo en Drive. Los estados se recalculan con la fecha de hoy.${expSyncTxt()}</p></div></div>
 <div class="panel" style="margin:18px 0 20px;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><label for="expProvSel" style="font-weight:600">Proveedor:</label><select id="expProvSel" data-expprov aria-label="Seleccionar proveedor" style="min-width:320px;max-width:520px;flex:1"><option value="">Todos los proveedores</option>${(()=>{const pc={};pendT.forEach(r=>pc[r.prov]=(pc[r.prov]||0)+1);return [...S.provs].sort((a,b)=>((pc[b.id]?1:0)-(pc[a.id]?1:0))||a.name.localeCompare(b.name,'es')).map(p=>`<option value="${esc(p.id)}" ${ep===p.id?'selected':''}>${esc(p.name)} · ${esc(p.id)}${pc[p.id]?` — ${pc[p.id]} por revisar`:''}</option>`).join('')})()}</select>${ep?`<button class="btn" data-act="viewExp" data-id="${esc(ep)}">Ver expediente completo</button><button class="btn" data-act="expLimpiar">Ver todos</button>`:`<span class="small mut">${pendT.length?'Los que tienen documentos por revisar salen primero.':''}</span>`}</div>
 <div class="kpis k4">${[['vigente','Vigentes'],['porvencer','Por vencer (30 días)'],['vencido','Vencidos'],['faltante','Faltantes'],['revision','En revisión']].map(([k,t])=>`<div class="kpi" style="cursor:default"><b class="${DST[k][1]}">${tot(k)}</b>${t}</div>`).join('')}</div>
 ${pend.length?`<div class="panel" style="margin-top:28px"><h3>Documentos por revisar</h3><ul class="list">${pend.map(r=>`<li><span><b>${esc(P(r.prov).name)}</b> · ${esc(r.name)}<div class="small mut">${fileLink(r.nuevo.arch,r.nuevo.archPath)} · emitido ${fd(r.nuevo.fdoc)}${r.nuevo.fven?' · vence '+fd(r.nuevo.fven):''}</div></span><span class="btns"><button class="btn ok" data-act="docOk" data-uid="${esc(r.uid)}">Aprobar</button><button class="btn bad" data-act="docNo" data-uid="${esc(r.uid)}">Rechazar</button></span></li>`).join('')}</ul></div>`:''}
 <div style="margin-top:28px"><div class="btns" style="flex-wrap:wrap;margin-bottom:10px${ep?';display:none':''}"><input type="search" data-expq value="${esc(S.expQ||'')}" placeholder="Buscar proveedor por nombre, código o RIF…" aria-label="Buscar proveedor" style="min-width:300px;flex:1;max-width:460px">
 <select data-expcat aria-label="Tipo de proveedor"><option value="">APH, Red y múltiples</option><option value="APH" ${kc==='APH'?'selected':''}>Solo APH</option><option value="RU" ${kc==='RU'?'selected':''}>Solo Red de urgencias</option><option value="MULTIPLE" ${kc==='MULTIPLE'?'selected':''}>Solo múltiples</option></select>
 ${q||kc?`<span class="small mut">${list.length} proveedor${list.length===1?'':'es'}</span><button class="btn" data-act="expLimpiar">Quitar filtros</button>`:''}</div>
 <div class="filters" role="group" aria-label="Filtrar expedientes">${F.map(([k,t,v])=>`<button data-act="expF" data-v="${k}" aria-pressed="${f===k}">${t} (${v})</button>`).join('')}</div>
 <div class="scroll"><table class="stack"><thead><tr><th>Proveedor</th><th>Semáforo Drive</th><th>Al día</th><th class="num">Vencidos</th><th class="num">Por vencer</th><th class="num">Faltantes</th><th></th></tr></thead><tbody>
 ${list.map(p=>{const s=st[p.id];return `<tr><td>${provCell(p.id)}</td><td>${semTag(p)||'<span class="mut small">—</span>'}</td><td>${s.has?`<span class="mini"><i style="width:${s.pct}%"></i></span>${s.pct} %`:'<span class="mut small">Sin expediente</span>'}</td><td class="num ${s.vencido?'p-bad':''}">${s.has?s.vencido:'—'}</td><td class="num ${s.porvencer?'p-warn':''}">${s.has?s.porvencer:'—'}</td><td class="num">${s.has?s.faltante:DATA.docs.length}</td><td><button class="btn" data-act="viewExp" data-id="${esc(p.id)}">Ver</button></td></tr>`}).join('')||'<tr><td colspan="7" class="mut">No hay proveedores en este filtro.</td></tr>'}</tbody></table></div></div>`},
rel(){const ord={recibida:0,revision:1,devuelta:2,revisada:3},fcar=x=>x.fecha||((x.archPath||'').match(/\/(\d{4}-\d{2}-\d{2})\//)||[])[1]||'',rp=S.relProv||'',re=S.relEst||'',ro=S.relOrd||'',r=[...S.rels].filter(x=>(!rp||x.prov===rp)&&(!re||x.estado===re)).sort((a,b)=>ro==='carga'?fcar(b).localeCompare(fcar(a)):ord[a.estado]-ord[b.estado]||b.desde.localeCompare(a.desde));
 const pcnt={};S.rels.forEach(x=>pcnt[x.prov]=(pcnt[x.prov]||0)+1);
 return `<div class="head"><div><h2>Relaciones de servicio</h2><p class="mut small" style="margin:6px 0 0">Revisa cada caso: aprobado, pendiente o no aprobado. Al cerrar la revisión se genera la relación corregida y la solicitud de factura por el total aprobado.</p></div></div>
 <div class="tools" style="margin-top:18px"><select data-relprov aria-label="Filtrar por proveedor" style="min-width:300px"><option value="">Todos los proveedores (${S.rels.length})</option>${Object.keys(pcnt).map(id=>[id,P(id).name||id]).sort((a,b)=>a[1].localeCompare(b[1],'es')).map(([id,n])=>`<option value="${esc(id)}" ${rp===id?'selected':''}>${esc(n)} · ${esc(id)} (${pcnt[id]})</option>`).join('')}</select>
 <select data-relest aria-label="Filtrar por estado"><option value="">Todos los estados</option>${Object.keys(ord).map(k=>`<option value="${k}" ${re===k?'selected':''}>${esc(RST[k][0])}</option>`).join('')}</select>
 <select data-relord aria-label="Ordenar"><option value="">Orden: por revisar primero</option><option value="carga" ${ro==='carga'?'selected':''}>Orden: fecha de carga (más reciente)</option></select>
 ${rp||re?`<span class="small mut">${r.length} relaci${r.length===1?'ón':'ones'}</span><button class="btn" data-act="relLimpiar">Quitar filtros</button>`:''}</div>
 <div class="scroll"><table class="stack"><thead><tr><th>Proveedor</th><th>Semana</th><th>Cargada el</th><th class="num">Casos</th><th class="num">Monto</th><th class="num">Tasa BCV</th><th>Resultado</th><th>Estado</th><th></th></tr></thead><tbody>
 ${r.map(x=>{const t=relTot(x);return `<tr><td>${provCell(x.prov)}</td><td>${esc(x.sem)}<div class="mut small">${fileLink(x.arch,x.archPath)}${ejTag(x)}</div></td><td>${fcar(x)?fd(fcar(x)):'<span class="mut small">—</span>'}${/^gno\//.test(x.archPath||'')?'<div class="mut small">Cargada por el equipo</div>':''}</td><td class="num">${t.n}</td><td class="num">${money(t.m)}</td><td class="num">${rateCell(x,true)}</td><td class="small">${x.casos.some(c=>c.st)||x.estado==='revisada'?`<span class="p-ok">${t.aprobado.n} aprob. ${money(t.aprobado.m)}</span><br><span class="p-warn">${t.pendiente.n} pend.</span> · <span class="p-bad">${t.no_aprobado.n} no aprob.</span>`:'—'}</td><td>${pill(...RST[x.estado])}</td>
 <td><div class="btns"><button class="btn ${x.estado==='revision'||x.estado==='recibida'?'pri':''}" data-act="revRel" data-id="${esc(x.id)}">${x.estado==='revision'||x.estado==='recibida'?'Revisar casos':'Ver casos'}</button><button class="btn" data-act="stRel" data-id="${esc(x.id)}">Cambiar estado</button><button class="btn" data-act="corrRel" data-id="${esc(x.id)}">Cargar corregida</button>${x.archPath?(x.valEnv?`<button class="btn ok" data-act="valEnvQuitar" data-id="${esc(x.id)}" title="Quitar de la lista del validador">✓ En el validador</button>`:`<button class="btn" data-act="valEnviar" data-id="${esc(x.id)}">Enviar al validador</button>`):''}${delBtn('rels',x.id)}${mailBtn(x.estado==='devuelta'?'relDevuelta':'relEstado',x.id,'rel')}</div>${x.corregida?`<div class="mut small">Corregida: ${fileLink(x.corregida,x.corrPath)} · ${fd(x.fcorr)}</div>`:''}${x.nota&&x.estado==='devuelta'?`<div class="small p-bad">${esc(x.nota)}</div>`:''}</td></tr>`}).join('')||`<tr><td colspan="9" class="mut">${rp||re?'No hay relaciones con este filtro.':'No hay relaciones cargadas.'}</td></tr>`}</tbody></table></div>`},
fac(){const ff=S.ff||'todas',fp=S.facProv||'',s=[...S.sols].filter(x=>(!fp||x.prov===fp)&&(ff==='todas'||(ff==='guardia'?isG(x):ff==='caso'?!!x.caso:ff==='rel'?!!x.rel:true))).sort((a,b)=>({enviada:0,validada:1,pendiente:2,rechazada:3,pagada:4}[a.estado]-{enviada:0,validada:1,pendiente:2,rechazada:3,pagada:4}[b.estado])||(b.fecha||'').localeCompare(a.fecha||''));
 const pag=S.sols.filter(x=>x.estado==='pagada');
 return `<div class="head"><div><h2>Facturas y pagos</h2><p class="mut small" style="margin:6px 0 0">Valida cada factura contra su solicitud. Al registrar el pago se calcula la nota de débito por diferencial cambiario con la tasa BCV. Pagadas: ${pag.length} por ${money(pag.reduce((t,x)=>t+x.monto,0))} · No pagadas (listas): ${S.sols.filter(x=>x.estado==='validada').length} por ${money(S.sols.filter(x=>x.estado==='validada').reduce((t,x)=>t+x.monto,0))}.</p></div><div class="btns"><button class="btn" data-act="newGuardia">Guardia de prevención</button><button class="btn pri" data-act="newSol">Nueva solicitud de factura</button></div></div>
 <div class="tools" style="margin:18px 0 10px"><select data-facprov aria-label="Filtrar por proveedor" style="min-width:300px"><option value="">Todos los proveedores</option>${(()=>{const c={};S.sols.forEach(x=>c[x.prov]=(c[x.prov]||0)+1);return [...S.provs].sort((a,b)=>a.name.localeCompare(b.name,'es')).map(p=>`<option value="${esc(p.id)}" ${fp===p.id?'selected':''}>${esc(p.name)} · ${esc(p.id)}${c[p.id]?` (${c[p.id]})`:''}</option>`).join('')})()}</select>${fp?`<span class="small mut">${s.length} solicitud${s.length===1?'':'es'} de este proveedor · el historial contable de abajo también queda filtrado</span><button class="btn" data-act="facProvLimpiar">Ver todos</button>`:''}</div>
 <div class="filters" role="group" aria-label="Filtrar solicitudes">${[['todas','Todas',S.sols.length],['rel','Relaciones',S.sols.filter(x=>x.rel).length],['guardia','Guardias de prevención',S.sols.filter(isG).length],...(S.sols.some(x=>x.caso)?[['caso','Casos',S.sols.filter(x=>x.caso).length]]:[])].filter(([k,t,n])=>n||k==='todas'||k===ff).map(([k,t,n])=>`<button data-act="ffil" data-v="${k}" aria-pressed="${ff===k}">${t} (${n})</button>`).join('')}</div>
 <div class="scroll"><table class="stack"><thead><tr><th>Proveedor</th><th>Solicitud</th><th>Factura</th><th>Físico</th><th class="num">Monto</th><th>Estado</th><th>Pago</th><th></th></tr></thead><tbody>
 ${s.map(x=>`<tr><td>${provCell(x.prov)}</td><td>${esc(x.id)}<div class="mut small">${(isG(x)?esc(gTxt(x)):x.caso?'Caso '+esc((S.cas.find(c=>c.id===x.caso)||{}).caso||x.caso):x.rel?'Rel. '+esc(x.rel):'Pago registrado')}${ejTag(x)}</div></td><td>${x.fac?`${fileLink(x.fac.num,x.fac.archPath)}<div class="mut small">${fd(x.fac.fecha)}${x.fac.tasa?` · tasa ${nf(x.fac.tasa,4)}<br>${bs(x.fac.bs)}`:''}</div>`:'<span class="mut">Sin cargar</span>'}</td><td>${fisCell(x,'fisico')}</td><td class="num">${money(x.monto)}</td><td>${pill(...SST[x.estado])}${x.estado==='pagada'?`<div class="mut small">${fd(x.pago.fecha)} · tasa ${nf(x.pago.tasa,4)}</div>`:''}${x.estado==='rechazada'?`<div class="mut small">${esc(x.motivo)}</div>`:''}</td>
 <td>${payTag(x)||'<span class="mut small">—</span>'}${x.estado==='validada'&&x.venc?`<div class="mut small">Prevista ${fd(x.venc)}</div>`:''}</td>
 <td><div class="btns">${x.estado!=='pagada'?delBtn('sols',x.id):''}${x.estado==='enviada'?`<button class="btn pri" data-act="review" data-id="${esc(x.id)}">Validar</button>`:x.estado==='validada'?`<button class="btn ok" data-act="pay" data-id="${esc(x.id)}">Marcar pagada</button>`:x.estado==='pagada'?`<button class="btn" data-act="unpay" data-id="${esc(x.id)}">Marcar no pagada</button>`:''}${['pendiente','rechazada','enviada'].includes(x.estado)?`<button class="btn" data-act="upFac" data-id="${esc(x.id)}">Cargar corregida</button>`:''}${x.estado==='pendiente'?`<button class="btn" data-act="attSol" data-id="${esc(x.id)}">Adjuntar corregida</button>`:''}${x.estado==='pendiente'?mailBtn('solicitud',x.id,'sol'):x.estado==='rechazada'?mailBtn('facRechazo',x.id,'sol'):x.estado==='validada'?mailBtn('facLista',x.id,'sol'):''}</div>${x.docSol?`<div class="mut small">Corregida: ${fileLink(x.docSol,x.docSolPath)}</div>`:''}${x.ai&&!x.ai.na?`<div class="small ${x.ai.estado==='ok'?'p-ok':'p-bad'}">IA: ${x.ai.estado==='ok'?'sin errores':x.ai.hallazgos.length+' hallazgos'}</div>`:''}${x.mails&&x.mails.length?`<div class="mut small">Correo: ${fd(x.mails[x.mails.length-1].fecha)}</div>`:''}</td></tr>`).join('')}</tbody></table></div>`},
nd(){const f=S.ndF||{},ORD={enviada:0,solicitada:1,rechazada:2,recibida:3},llego=x=>x.estado==='enviada'||x.estado==='recibida';
 const n=S.nds.filter(x=>(!f.e||(f.e==='llego'?llego(x):x.estado===f.e))&&(!f.pl||(f.pl==='-'?!x.plan:x.plan+'|'+x.fpag===f.pl))&&(!f.q||valN(P(x.prov).name+' '+x.fac+' '+(x.num||'')).includes(valN(f.q)))).sort((a,b)=>ORD[a.estado]-ORD[b.estado]||String(b.fpag).localeCompare(String(a.fpag))),sum=k=>S.nds.filter(x=>x.estado===k).reduce((t,x)=>t+x.bs,0);
 // Notas de débito solicitadas desde Planificación de pago, agrupadas por planificación (archivo + fecha de pago)
 const pls=[...S.nds.filter(x=>x.plan).reduce((m,x)=>{const k=x.plan+'|'+x.fpag;if(!m.has(k))m.set(k,{k,plan:x.plan,fpag:x.fpag,l:[]});m.get(k).l.push(x);return m},new Map()).values()].sort((a,b)=>String(b.fpag).localeCompare(String(a.fpag)));
 return `<div class="head"><div><h2>Notas de débito por diferencial cambiario</h2><p class="mut small" style="margin:6px 0 0">Se calculan solas al registrar un pago o desde Planificación de pago: monto en USD × (tasa BCV del pago − tasa BCV de la emisión). El proveedor emite la nota y la carga aquí.</p></div><button class="btn pri" data-act="newNd">Cargar nota de débito</button></div>
 <div class="kpis k4">${[['solicitada','Por emitir',S.nds.filter(x=>x.estado==='solicitada').length,'p-warn',bs(sum('solicitada'))],['enviada','Llegaron, por revisar',S.nds.filter(x=>x.estado==='enviada').length,'p-sl',''],['recibida','Recibidas',S.nds.filter(x=>x.estado==='recibida').length,'p-ok',bs(sum('recibida'))],['rechazada','Rechazadas',S.nds.filter(x=>x.estado==='rechazada').length,'p-bad','']].map(([k,t,v,c,m])=>`<button class="kpi ${f.e===k?'on':''}" data-act="ndFe" data-v="${k}"><b class="${c}">${v}</b>${t}${m?' · '+m:''}</button>`).join('')}</div>
 ${pls.length?`<div class="panel" style="margin-top:20px"><h3 style="margin:0 0 8px">Solicitadas desde Planificación de pago</h3><div class="scroll"><table><thead><tr><th>Planificación</th><th>Fecha de pago</th><th class="num">Solicitadas</th><th class="num">Llegaron</th><th class="num">Faltan</th><th class="num">Monto pendiente</th><th></th></tr></thead><tbody>
 ${pls.map(g=>{const ll=g.l.filter(llego).length,ft=g.l.filter(x=>x.estado==='solicitada'||x.estado==='rechazada');return `<tr><td>${esc(g.plan)}</td><td>${fd(g.fpag)}</td><td class="num">${g.l.length}</td><td class="num p-ok"><b>${ll}</b></td><td class="num ${ft.length?'p-warn':''}"><b>${ft.length}</b></td><td class="num">${bs(ft.reduce((t,x)=>t+x.bs,0))}</td><td><div class="btns"><button class="btn" data-act="ndFpl" data-v="${esc(g.k)}" data-e="llego">Ver las que llegaron</button><button class="btn" data-act="ndFpl" data-v="${esc(g.k)}" data-e="solicitada">Ver las que faltan</button></div></td></tr>`}).join('')}</tbody></table></div></div>`:''}
 <div class="btns" style="flex-wrap:wrap;margin:20px 0 8px"><input type="search" data-ndq value="${esc(f.q||'')}" placeholder="Buscar proveedor, factura o N.º de nota…" style="min-width:260px">
 <select data-ndsel="e" aria-label="Estado"><option value="">Todos los estados</option>${[['solicitada','Por emitir'],['llego','Llegaron (por revisar o recibidas)'],['enviada','Llegaron, por revisar'],['recibida','Recibidas'],['rechazada','Rechazadas']].map(([k,t])=>`<option value="${k}" ${f.e===k?'selected':''}>${t}</option>`).join('')}</select>
 ${pls.length?`<select data-ndsel="pl" aria-label="Origen"><option value="">Todas las notas</option>${pls.map(g=>`<option value="${esc(g.k)}" ${f.pl===g.k?'selected':''}>Planificación ${esc(g.plan)} · pago ${fd(g.fpag)}</option>`).join('')}<option value="-" ${f.pl==='-'?'selected':''}>Fuera de planificación</option></select>`:''}
 ${f.e||f.pl||f.q?`<span class="small mut">${n.length} nota${n.length===1?'':'s'}</span><button class="btn" data-act="ndLimpiar">Quitar filtros</button>`:''}</div>
 <div class="scroll"><table class="stack"><thead><tr><th>Proveedor</th><th>Factura</th><th class="num">USD</th><th class="num">Tasa emisión</th><th class="num">Tasa pago</th><th class="num">Nota de débito</th><th>N.º / control</th><th>Estado</th><th></th></tr></thead><tbody>
 ${n.map(x=>`<tr><td>${provCell(x.prov)}${x.plan?`<div class="small mut">Planificación · pago ${fd(x.fpag)}</div>`:''}</td><td>${esc(x.fac)}<div class="mut small">${fd(x.femi)}${ejTag(x)}</div></td><td class="num">${nf(x.usd)}</td><td class="num">${nf(x.te,4)}</td><td class="num">${nf(x.tp,4)}<div class="mut small">${fd(x.fpag)}</div></td><td class="num"><b>${bs(x.bs)}</b></td><td>${x.num?fileLink(x.num,x.archPath):'—'}<div class="mut small">${esc(x.ctrl||'')}</div></td><td>${pill(...NST[x.estado])}${x.fenv&&x.estado!=='solicitada'?`<div class="small mut">Llegó el ${fd(x.fenv)}</div>`:''}</td>
 <td><div class="btns">${x.estado==='enviada'?`<button class="btn pri" data-act="revNd" data-id="${esc(x.id)}">Revisar</button>`:''}${x.estado!=='recibida'?`<button class="btn" data-act="upNd" data-id="${esc(x.id)}">Cargar corregida</button>`:''}${x.estado==='solicitada'?mailBtn('ndSolicitud',x.id,'nd'):x.estado==='rechazada'?mailBtn('ndRechazo',x.id,'nd'):''}</div>${x.ai&&!x.ai.na?`<div class="small ${x.ai.estado==='ok'?'p-ok':'p-bad'}">IA: ${x.ai.estado==='ok'?'sin errores':x.ai.hallazgos.length+' hallazgos'}</div>`:''}${x.mails&&x.mails.length?`<div class="mut small">Correo: ${fd(x.mails[x.mails.length-1].fecha)}</div>`:''}</td></tr>`).join('')||'<tr><td colspan="9" class="mut">No hay notas de débito con estos filtros.</td></tr>'}</tbody></table></div>`},
inc(){const l=incList(S.incs),t=today();
 return `<div class="head"><div><h2>Incidencias</h2><p class="mut small" style="margin:6px 0 0">Las reportadas por proveedores y las que abrimos sobre su servicio.</p></div><div class="btns"><button class="btn" data-act="incXls">Descargar Excel</button><button class="btn pri" data-act="newInc">Abrir incidencia a proveedor</button></div></div>
 ${incFilters(S.incs)}
 ${l.length?`<div class="scroll"><table class="stack"><thead><tr><th>N.º</th><th>Proveedor</th><th>Asunto</th><th>Prioridad</th><th>Responsable</th><th class="num">Días</th><th>Estado</th><th></th></tr></thead><tbody>
 ${l.map(x=>`<tr><td><b>${esc(x.id)}</b><div class="mut small">${x.origen==='prov'?'Del proveedor':'Interna'}${ejTag(x)}</div></td><td>${provCell(x.prov)}</td><td>${esc(x.asunto)}<div class="mut small">${esc(x.cat)}${x.ref?' · '+esc(x.ref):''}</div></td><td>${prio(x.prio)}</td><td class="small">${esc(x.resp)}</td><td class="num">${days(x.fecha,x.cierre||t)}</td><td>${pill(...IST[x.estado])}</td><td><button class="btn" data-act="viewInc" data-id="${esc(x.id)}">Abrir</button></td></tr>`).join('')}</tbody></table></div>`:`<div class="empty">No hay incidencias en este filtro.</div>`}`}
};
/* ---------- Proveedores para suspender (equipo interno, solo consulta) ----------
   Tres criterios: nota global del último mes evaluado por debajo del mínimo (por defecto 3, «Regular» o menos),
   expediente con documentos vencidos, faltantes o rechazados (o sin expediente) y, para APH y múltiples, zonas de
   cobertura sin hoja o con parroquias sin llenar. Recomendación: «Suspender» con nota menor a 2 o con dos o más
   criterios; «En observación» con uno. Es una guía: el portal no suspende a nadie solo. */
function susEval(p){const min=+(S.susMin||3),ev=(p.evals||[]).filter(e=>e.nota!=null&&e.nota!=='').sort((a,b)=>claOrd(b.per).localeCompare(claOrd(a.per))),ult=ev[0],ant=ev[1];
 const st=expStat(p.id),aph=!isRU(p),ct=cobTot(p),mot=[];let grave=false;
 if(ult&&+ult.nota<min){mot.push({k:'nota',t:`Nota ${fmtN(ult.nota)} en ${ult.per.toLowerCase()} (${NIV[Math.max(1,Math.min(5,Math.round(+ult.nota)))]||''})${ant&&+ant.nota<min?` y ${fmtN(ant.nota)} el mes anterior`:''}`});if(+ult.nota<2||(ant&&+ant.nota<min))grave=true}
 if(!st.has)mot.push({k:'exp',t:'Sin expediente cargado'});
 else{const v=[st.vencido&&`${st.vencido} vencido${st.vencido>1?'s':''}`,st.faltante&&`${st.faltante} faltante${st.faltante>1?'s':''}`,st.rechazado&&`${st.rechazado} rechazado${st.rechazado>1?'s':''}`].filter(Boolean);if(v.length)mot.push({k:'exp',t:`Expediente: ${v.join(', ')} (${st.pct} % completo)`})}
 if(aph){if(!(p.cob||[]).length)mot.push({k:'cob',t:'Sin hoja de zonas de cobertura'});else if(ct.c<ct.t)mot.push({k:'cob',t:`Cobertura incompleta: ${ct.c} de ${ct.t} parroquias llenadas`})}
 const rec=!mot.length?'':grave||new Set(mot.map(m=>m.k)).size>=2?'suspender':'observacion';
 return{p,ult,ant,st,ct,aph,mot,rec}}
function susLista(){const f=S.susF||{};return S.provs.map(susEval).filter(x=>x.rec).filter(x=>(!f.r||x.rec===f.r)&&(!f.c||x.mot.some(m=>m.k===f.c))&&(!f.q||valN(x.p.name).includes(valN(f.q))))
 .sort((a,b)=>(a.rec===b.rec?0:a.rec==='suspender'?-1:1)||b.mot.length-a.mot.length||((a.ult?+a.ult.nota:9)-(b.ult?+b.ult.nota:9)))}
function susFilas(){const l=susLista();return l.map(x=>`<tr><td data-l="Proveedor"><b>${esc(x.p.name)}</b><div class="mut small">${esc(catTxt(x.p))}${x.p.estado?' · '+esc(x.p.estado):''}</div></td>
 <td data-l="Recomendación">${x.rec==='suspender'?pill('Suspender','p-bad'):pill('En observación','p-warn')}</td>
 <td data-l="Nota" class="num">${x.ult?`<b>${fmtN(x.ult.nota)}</b><div class="mut small">${esc(x.ult.per)}</div>`:'<span class="mut small">sin evaluación</span>'}</td>
 <td data-l="Expediente">${x.st.has?`${x.st.pct} %${x.st.vencido?`<div class="small p-bad">${x.st.vencido} vencido${x.st.vencido>1?'s':''}</div>`:''}${x.st.faltante?`<div class="small">${x.st.faltante} faltante${x.st.faltante>1?'s':''}</div>`:''}`:'<span class="small p-bad">sin expediente</span>'}</td>
 <td data-l="Cobertura">${x.aph?((x.p.cob||[]).length?`${x.ct.c} de ${x.ct.t}`:'<span class="small p-bad">sin hoja</span>'):'<span class="mut small">no aplica</span>'}</td>
 <td data-l="Motivos" class="small">${x.mot.map(m=>`<div>• ${esc(m.t)}</div>`).join('')}</td>
 <td><button class="btn" data-act="susAviso" data-id="${esc(x.p.id)}">Enviar aviso</button></td></tr>`).join('')||'<tr><td colspan="7" class="mut">Ningún proveedor cumple estos criterios.</td></tr>'}
EV.sus=function(){const all=S.provs.map(susEval).filter(x=>x.rec),f=S.susF||{},n=r=>all.filter(x=>x.rec===r).length,nc=k=>all.filter(x=>x.mot.some(m=>m.k===k)).length;
 return `<div class="head"><div><h2>Proveedores para suspender</h2><p class="mut small" style="margin:6px 0 0">Proveedores con nota baja en su última evaluación, expediente incompleto o vencido, o zonas de cobertura sin llenar. Es una recomendación: la decisión y la suspensión las hace el equipo.</p></div><div class="btns"><button class="btn" data-act="susXls">Descargar Excel</button></div></div>
 <div class="kpis k4">${[['suspender','Suspender',n('suspender'),'p-bad'],['observacion','En observación',n('observacion'),'p-warn']].map(([k,t,v])=>`<button class="kpi ${f.r===k?'on':''}" data-act="susR" data-v="${k}"><span>${t}</span><b>${v}</b></button>`).join('')}
 ${[['nota','Nota baja'],['exp','Expediente'],['cob','Cobertura']].map(([k,t])=>`<button class="kpi ${f.c===k?'on':''}" data-act="susC" data-v="${k}"><span>${t}</span><b>${nc(k)}</b></button>`).join('')}</div>
 <div class="btns" style="flex-wrap:wrap;margin:14px 0 10px;align-items:flex-end"><input type="search" data-sus="q" value="${esc(f.q||'')}" placeholder="Buscar proveedor…" style="min-width:220px">
 <label class="small" style="display:flex;gap:6px;align-items:center">Nota mínima<input type="number" step="0.1" min="1" max="5" data-sus="min" value="${esc(S.susMin||3)}" style="width:80px"></label>
 ${f.r||f.c||f.q?'<button class="btn" data-act="susLimpiar">Quitar filtros</button>':''}</div>
 <p class="small mut" style="margin:0 0 8px"><b>Suspender:</b> nota menor a 2, nota bajo el mínimo dos meses seguidos, o dos o más criterios a la vez. <b>En observación:</b> un solo criterio. La red de urgencias no lleva zonas de cobertura.</p>
 <div class="scroll"><table class="stack"><thead><tr><th>Proveedor</th><th>Recomendación</th><th class="num">Nota</th><th>Expediente</th><th>Cobertura</th><th>Motivos</th><th></th></tr></thead><tbody id="susBody">${susFilas()}</tbody></table></div>`};
document.addEventListener('input',ev=>{const t=ev.target;if(t.matches&&t.matches('[data-ndq]')){S.ndF={...(S.ndF||{}),q:t.value};const pos=t.selectionStart;render();const n=$('[data-ndq]');if(n){n.focus();n.setSelectionRange(pos,pos)}return}if(t.matches&&t.matches('[data-ndsel]')){S.ndF={...(S.ndF||{}),[t.dataset.ndsel]:t.value};render();return}});
document.addEventListener('input',ev=>{const t=ev.target;if(t.matches&&t.matches('[data-expq]')){S.expQ=t.value;const pos=t.selectionStart;render();const n=$('[data-expq]');if(n){n.focus();n.setSelectionRange(pos,pos)}return}if(t.matches&&t.matches('[data-expcat]')){S.expCat=t.value;render();return}});
document.addEventListener('input',ev=>{const t=ev.target;if(!t.matches||!t.matches('[data-sus]'))return;if(t.dataset.sus==='min'){S.susMin=+t.value||3}else S.susF={...(S.susF||{}),q:t.value};const b=$('#susBody');if(b)b.innerHTML=susFilas()});
/* ---------- Planificación de pago (equipo interno) ----------
   Se sube el Excel de pagos de la semana (exportado de Odoo: Número, Nombre del contacto…, Fecha de la factura,
   Referencia, Total en moneda firmado, Etiquetas De Contacto), se indica la fecha y la tasa BCV del pago y el portal
   calcula por factura: Bs a pagar = USD × tasa del pago y nota de débito = USD × (tasa del pago − tasa BCV del día de
   emisión). Se guarda en privado id «planpago» (solo equipo). Desde aquí: Excel con el cálculo, solicitar las notas de
   débito en el portal (quedan «solicitadas» para que el proveedor las cargue) y correo editable a cada proveedor. */
let PLAN=null,PLANLOAD=false;
const plN=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
const PLSTOP=new Set(['DE','LA','EL','Y','LOS','LAS','DEL','SC','SA','CA','COMPANIA','ANONIMA','CLINICA','CLINICO','CENTRO','MEDICO','MEDICA','MEDICOS','POLICLINICA','UNIDAD','GRUPO','SERVICIO','SERVICIOS','INVERSIONES','AMBULANCIA','AMBULANCIAS','CORPORACION','HOLDING','ESPECIALIDADES','ATENCION']);
const plW=t=>new Set(plN(t).replace(/\b([A-Z0-9])(?: ([A-Z0-9])\b)+/g,m=>m.replace(/ /g,'')).split(' ').filter(w=>w.length>1&&!PLSTOP.has(w)));
// Nombres de contabilidad (Odoo) que no salen en el historial con su proveedor: clínicas de la red y errores de tipeo.
const PL_ALIAS={'JAVIER STEFANELLI ARRECHEDERA':'PROV-046','CLINICA ALFA C A':'PROV-080','CENTRO CLINICO LOS CEDROS C A':'PROV-071','CENTRO POLIESPECIALISTICO DAY HOSPITAL C A':'PROV-089','CLINICA CALICANTO C A':'PROV-087','CLINICA DE ESPECIALIDADES MEDICAS LOS LLANOS C A':'PROV-070','CLINICA LOS COLORADOS C A':'PROV-086','I D B MED C A':'PROV-078','INVERSIONES MDICALCLIN C A':'PROV-010','POLICLINICA DEL ZULIANO C A':'PROV-066','POLICLINICA PARAGUANA C A':'PROV-081'};
function plProv(nombre,num){const n=plN(nombre),al=(PLAN&&PLAN.alias)||{};if(al[n])return al[n];if(PL_ALIAS[n]&&P(PL_ALIAS[n]))return PL_ALIAS[n];
 if(FH){const h=FH.find(x=>x.prov_id&&String(x.data.num)===String(num)&&plN(x.data.nombre)===n)||FH.find(x=>x.prov_id&&plN(x.data.nombre)===n);if(h)return h.prov_id}
 if(typeof FH_ALIAS!=='undefined'&&FH_ALIAS[nombre])return FH_ALIAS[nombre];
 // Todas las palabras propias de un nombre deben estar en el otro (sin las genéricas), y un solo proveedor puede cumplirlo.
 const a=plW(nombre);if(!a.size)return '';const ok=S.provs.map(p=>({id:p.id,b:plW(p.name)})).filter(({b})=>b.size&&(([...a].every(x=>b.has(x)))||([...b].every(x=>a.has(x))))&&[...a].filter(x=>b.has(x)).join('').length>=3);
 if(ok.length===1)return ok[0].id;const ex=ok.filter(({b})=>b.size===a.size);return ex.length===1?ex[0].id:''}
// «939,9151», «939.9151» o «1.234,5678» -> número
const plNum=v=>{let x=String(v||'').trim().replace(/[^\d.,]/g,'');if(x.includes(',')){x=x.replace(/\./g,'').replace(',','.')}else if((x.match(/\./g)||[]).length>1)x=x.replace(/\./g,'');return +x||0};
const plTe=f=>{const s=S.sols.find(x=>x.prov===f.prov&&x.fac&&String(x.fac.num)===String(f.num));if(s)return teDe(s);const r=rateOn(f.femi);return r?r4(r.v):0};
const plCalc=f=>{const tp=r4(PLAN.tasa||0),te=f.te||0,usd=+f.usd||0;return{te,bsPago:Math.round(usd*tp*100)/100,nd:tp&&te?Math.max(0,Math.round(usd*(tp-te)*100)/100):0}};
async function plGuardar(){if(!PLAN)return;try{const {error}=await SB.from('privado').upsert([{id:'planpago',data:PLAN}]);if(error)throw error}catch(e){toast('No se pudo guardar la planificación: '+(e.message||e))}}
const plGuardarYa=()=>{clearTimeout(plGuardarYa.t);plGuardarYa.t=setTimeout(plGuardar,600)};
async function plCargar(){if(PLANLOAD)return;PLANLOAD=true;try{PLAN=await valPriv('planpago')||null}catch(e){PLAN=null}
 if(!FH){try{const l=[];for(let i=0;;i+=1000){const {data,error}=await SB.from('facturas_hist').select('id,prov_id,data').order('id').range(i,i+999);if(error)throw error;l.push(...data);if(data.length<1000)break}FH=l}catch(e){}}
 const v=$('#planbox');if(v)v.innerHTML=planHTML()}
async function plImportar(file){const msg=$('#planmsg');if(msg)msg.innerHTML='<div class="aibox">Leyendo el Excel…</div>';
 try{await loadXLSX();const wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:true});const ws=wb.Sheets[wb.SheetNames[0]],rows=XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:null});
  const hi=rows.findIndex(r=>r&&r.some(c=>/^n[uú]mero$/i.test(String(c||'').trim())));if(hi<0)throw new Error('no encontré la columna «Número»');
  const H=rows[hi].map(c=>plN(c)),col=(...re)=>H.findIndex(h=>re.some(r=>r.test(h)));
  const cN=col(/^NUMERO$/),cP=col(/NOMBRE DEL CONTACTO/,/^PROVEEDOR/,/CONTACTO/),cF=col(/^FECHA DE LA FACTURA/,/^FECHA FACTURA/,/^FECHA$/),cR=col(/^REFERENCIA/),cU=col(/TOTAL EN MONEDA/,/^TOTAL FIRMADO/,/^TOTAL/,/IMPORTE/),cT=col(/ETIQUETA/);
  if(cP<0||cU<0||cF<0)throw new Error('faltan columnas: proveedor, fecha de la factura o total');
  const fecha=v=>{if(v instanceof Date)return new Date(v.getTime()-v.getTimezoneOffset()*6e4).toISOString().slice(0,10);if(typeof v==='number')return new Date(Math.round((v-25569)*864e5)).toISOString().slice(0,10);const m=String(v||'').match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:String(v||'').slice(0,10)};
  const filas=[];for(const r of rows.slice(hi+1)){if(!r||r[cP]==null||r[cU]==null)continue;const usd=Math.abs(+String(r[cU]).replace(/[^\d.\-]/g,''));if(!(usd>0))continue;
   const f={num:String(r[cN]??'').trim(),nombre:String(r[cP]).trim(),femi:fecha(r[cF]),ref:cR>=0?String(r[cR]||''):'',tag:cT>=0?String(r[cT]||''):'',usd:Math.round(usd*100)/100,inc:true};filas.push(f)}
  if(!filas.length)throw new Error('el Excel no trae facturas con monto');
  const lr=RK.length?{d:RK[RK.length-1],v:DATA.rates[RK[RK.length-1]]}:null;
  PLAN={archivo:file.name,cargado:today(),fecha:(PLAN&&PLAN.fecha)||today(),tasa:(PLAN&&PLAN.tasa)||(lr&&lr.d===today()?r4(lr.v):''),alias:(PLAN&&PLAN.alias)||{},filas,enviados:{}};
  for(const f of PLAN.filas){f.prov=plProv(f.nombre,f.num);f.te=plTe(f)}
  await plGuardar();$('#planbox').innerHTML=planHTML();toast(`${filas.length} facturas cargadas`)}
 catch(e){if(msg)msg.innerHTML=`<div class="aibox warn">No se pudo leer el Excel: ${esc(e.message||String(e))}.</div>`}}
/* Carga de tasas BCV desde Excel: sirve una tabla (columna de fecha y columna de tasa/USD) o el archivo del BCV con una hoja
   por día («Fecha Valor: dd/mm/aaaa» y la fila «USD»). Las tasas se guardan en el portal (catalogo tasas) y se recalcula todo. */
function plFecha(v){if(v instanceof Date&&!isNaN(v))return new Date(v.getTime()-v.getTimezoneOffset()*6e4).toISOString().slice(0,10);
 if(typeof v==='number'&&v>36000&&v<60000)return new Date(Math.round((v-25569)*864e5)).toISOString().slice(0,10);
 const t=String(v||''),m=t.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);if(m)return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;const m2=t.match(/(\d{4})-(\d{2})-(\d{2})/);return m2?m2[0]:''}
async function plTasasImportar(file){const msg=$('#planmsg');const say=h=>{if(msg)msg.innerHTML=h};say('<div class="aibox">Leyendo las tasas…</div>');
 try{await loadXLSX();const wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:true}),par=new Map();
  for(const sn of wb.SheetNames){const rows=XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,raw:true,defval:null});
   // Formato BCV: una hoja por día
   let fv='';for(const r of rows.slice(0,15))for(const c of r||[]){if(/fecha\s*valor/i.test(String(c||''))){fv=plFecha(c)||plFecha((r||[]).find(x=>plFecha(x)&&x!==c))}if(fv)break}
   const usd=rows.find(r=>r&&r.some(c=>String(c||'').trim().toUpperCase()==='USD'));
   if(fv&&usd){const n=usd.map(c=>typeof c==='number'?c:plNum(c)).filter(x=>x>1&&x<1e7);if(n.length){par.set(fv,n[n.length-1]);continue}}
   // Tabla: fecha + tasa
   const hi=rows.findIndex(r=>r&&r.some(c=>/fecha/i.test(String(c||''))));const H=hi>=0?rows[hi].map(c=>plN(c)):[];
   const cF=H.findIndex(h=>/FECHA/.test(h)),cV=H.findIndex(h=>/USD|DOLAR|TASA|BCV|VALOR/.test(h)&&!/FECHA/.test(h));
   for(const r of rows.slice(hi+1)){if(!r)continue;const f=cF>=0?plFecha(r[cF]):(r.map(plFecha).find(Boolean)||'');if(!f)continue;
    let v=cV>=0?(typeof r[cV]==='number'?r[cV]:plNum(r[cV])):0;if(!(v>1))v=r.map((c,i)=>i===cF?0:(typeof c==='number'&&!(c>36000&&c<60000)?c:plNum(c))).find(x=>x>1&&x<1e7)||0;if(v>1)par.set(f,v)}}
  if(!par.size)throw new Error('no encontré fechas con su tasa');
  let nuevas=0,cambian=0;for(const [d,v] of par){const x=r4(v);if(DATA.rates[d]==null)nuevas++;else if(r4(DATA.rates[d])!==x)cambian++;DATA.rates[d]=x}
  RK=Object.keys(DATA.rates).sort();save();
  if(PLAN&&PLAN.filas){for(const f of PLAN.filas)f.te=plTe(f);if(!PLAN.tasa&&DATA.rates[PLAN.fecha])PLAN.tasa=r4(DATA.rates[PLAN.fecha]);await plGuardar()}
  const ks=[...par.keys()].sort();const v=$('#planbox');if(v)v.innerHTML=planHTML();
  $('#planmsg')&&($('#planmsg').innerHTML=`<div class="aibox ok">Listo: ${par.size} tasa${par.size>1?'s':''} BCV leída${par.size>1?'s':''} (del ${fd(ks[0])} al ${fd(ks[ks.length-1])}): ${nuevas} nueva${nuevas===1?'':'s'}${cambian?`, ${cambian} corregida${cambian===1?'':'s'}`:''}. Ya se usan para calcular.</div>`)}
 catch(e){say(`<div class="aibox warn">No se pudieron leer las tasas: ${esc(e.message||String(e))}.</div>`)}}
function plGrupos(){const g=new Map();for(const [i,f] of PLAN.filas.entries()){const k=f.prov||'?'+plN(f.nombre);if(!g.has(k))g.set(k,{prov:f.prov,nombre:f.nombre,filas:[]});g.get(k).filas.push([i,f])}
 return [...g.values()].sort((a,b)=>String(a.prov?P(a.prov).name:a.nombre).localeCompare(String(b.prov?P(b.prov).name:b.nombre),'es'))}
function planHTML(){if(!PLANLOAD)return '<p class="mut">Cargando…</p>';
 const up=`<label class="btn ${PLAN?'':'pri'}" style="cursor:pointer">${PLAN?'Subir otro Excel':'Subir Excel de pagos'}<input type="file" accept=".xlsx,.xls,.csv" data-planimp hidden></label><label class="btn" style="cursor:pointer" title="Excel con fechas y tasas BCV del dólar (o el archivo del BCV, una hoja por día)">Cargar tasas BCV (Excel)<input type="file" accept=".xlsx,.xls,.csv" data-plantasas hidden></label>`;
 if(!PLAN)return `<div class="panel"><p>Sube el Excel de pagos de la semana tal como sale de contabilidad (columnas Número, Nombre del contacto, Fecha de la factura, Referencia y Total en moneda).</p><div class="btns">${up}</div><div id="planmsg"></div></div>`;
 const tp=r4(PLAN.tasa||0),inc=PLAN.filas.filter(f=>f.inc),sum=k=>inc.reduce((t,f)=>t+plCalc(f)[k],0),usd=inc.reduce((t,f)=>t+(+f.usd),0),nd=sum('nd'),gs=plGrupos(),sinP=gs.filter(g=>!g.prov),sinTe=inc.filter(f=>!f.te).length;
 const provOpts=sel=>`<option value="">Elegir proveedor…</option>${[...S.provs].sort((a,b)=>a.name.localeCompare(b.name,'es')).map(p=>`<option value="${esc(p.id)}" ${p.id===sel?'selected':''}>${esc(p.name)}</option>`).join('')}`;
 return `<div class="panel" style="margin-bottom:16px"><div style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-end">
 <label style="min-width:170px">Fecha de pago<input type="date" data-plan="fecha" value="${esc(PLAN.fecha||'')}"></label>
 <label style="min-width:200px">Tasa BCV del pago (4 decimales)<input type="text" inputmode="decimal" data-plan="tasa" value="${PLAN.tasa?nf(PLAN.tasa,4):''}" placeholder="Ej.: 939,9151"></label>
 <div class="btns" style="margin-left:auto">${up}<button class="btn" data-act="planXls" ${tp?'':'disabled'}>Descargar Excel</button><button class="btn" data-act="planNd" ${tp?'':'disabled'}>Solicitar notas de débito</button><button class="btn pri" data-act="planMail" ${tp?'':'disabled'}>Enviar correos</button></div></div>
 ${(()=>{const tes=inc.map(f=>f.te).filter(Boolean),mn=tes.length?Math.min(...tes):0,lr=RK.length?RK[RK.length-1]:'',lv=lr?r4(DATA.rates[lr]):0,usar=lv&&Math.abs(lv-tp)>1e-4?` <button type="button" class="btn" style="padding:3px 10px" data-act="planTasaBcv">Usar ${nf(lv,4)} (BCV del ${fd(lr)})</button>`:'';
  if(tp&&mn&&tp<mn)return `<div class="aibox warn" style="margin-top:10px">La tasa del pago (<b>${nf(tp,4)}</b>) es menor que la tasa de emisión de las facturas (desde ${nf(mn,4)}), así que no da nota de débito. Revisa que esté bien escrita.${usar}</div>`;
  if(!tp&&lv)return `<div class="aibox" style="margin-top:10px">Coloca la tasa BCV del día de pago.${usar}</div>`;return ''})()}
 <p class="small mut" style="margin:8px 0 0">Tasas BCV registradas en el portal: ${RK.length?`del ${fd(RK[0])} al <b>${fd(RK[RK.length-1])}</b>`:'ninguna'}. Archivo: ${esc(PLAN.archivo)} · cargado el ${fd(PLAN.cargado)}. ${tp?'':'<b>Coloca la tasa BCV del pago para calcular.</b>'} La tasa de emisión es la BCV registrada para la fecha de cada factura (la del portal si la factura se cargó allí).</p><div id="planmsg"></div></div>
 <div style="display:flex;gap:12px;flex-wrap:wrap;margin:0 0 16px">
 <div class="panel" style="flex:1;min-width:150px"><div class="mut small">Facturas a pagar</div><b style="font-size:22px">${inc.length}</b><span class="mut"> de ${PLAN.filas.length}</span><div class="mut small">${gs.length} proveedores</div></div>
 <div class="panel" style="flex:1;min-width:150px"><div class="mut small">Total en dólares</div><b style="font-size:22px">${money(usd)}</b></div>
 <div class="panel" style="flex:1;min-width:150px"><div class="mut small">Total a pagar en bolívares</div><b style="font-size:22px">${tp?bs(sum('bsPago')):'—'}</b>${tp?`<div class="mut small">a ${nf(tp,4)}</div>`:''}</div>
 <div class="panel" style="flex:1;min-width:150px"><div class="mut small">Notas de débito</div><b style="font-size:22px;color:var(--acc,#e8661f)">${tp?bs(nd):'—'}</b>${tp?`<div class="mut small">${inc.filter(f=>plCalc(f).nd>0).length} facturas con diferencial</div>`:''}</div></div>
 ${sinP.length?`<div class="aibox warn" style="margin-bottom:12px">${sinP.length} nombre(s) del Excel sin proveedor en el portal: elígelo en la tabla (queda recordado). Sin proveedor no se le puede enviar correo ni solicitar la nota de débito.</div>`:''}
 ${sinTe?`<div class="aibox warn" style="margin-bottom:12px">${sinTe} factura(s) sin tasa BCV registrada para su fecha de emisión: no se calcula su nota de débito.</div>`:''}
 <div class="scroll"><table class="stack"><thead><tr><th></th><th>Factura</th><th>Emisión</th><th>Concepto</th><th class="num">USD</th><th class="num">Tasa emisión</th><th class="num">Bs a pagar</th><th class="num">Nota de débito</th></tr></thead><tbody>
 ${gs.map(g=>{const p=g.prov?P(g.prov):null,l=g.filas,ti=l.filter(([,f])=>f.inc),env=g.prov&&PLAN.enviados&&PLAN.enviados[g.prov];
  return `<tr style="background:var(--pan,#eaf2fa)"><td colspan="8"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b>${p?esc(p.name):esc(g.nombre)}</b>${p&&plN(p.name)!==plN(g.nombre)?`<span class="mut small">(${esc(g.nombre)})</span>`:''}
  ${p?(firstEmail(p)?`<span class="mut small">${esc(firstEmail(p))}</span>`:'<span class="small p-bad">sin correo</span>'):`<select data-planprov="${esc(plN(g.nombre))}" aria-label="Proveedor de ${esc(g.nombre)}">${provOpts('')}</select>`}
  ${env?`<span class="small p-ok">Correo enviado ${fd(env)}</span>`:''}<span class="small" style="margin-left:auto">${money(ti.reduce((t,[,f])=>t+(+f.usd),0))}${tp?` · ${bs(ti.reduce((t,[,f])=>t+plCalc(f).bsPago,0))} · ND <b>${bs(ti.reduce((t,[,f])=>t+plCalc(f).nd,0))}</b>`:''}</span></div></td></tr>
  ${l.map(([i,f])=>{const c=plCalc(f),n=g.prov&&S.nds.find(x=>x.prov===g.prov&&String(x.fac)===String(f.num));return `<tr style="${f.inc?'':'opacity:.5'}"><td><input type="checkbox" data-planinc="${i}" ${f.inc?'checked':''} aria-label="Incluir factura ${esc(f.num)}"></td>
  <td data-l="Factura"><b>${esc(f.num)}</b>${f.tag?`<div class="mut small">${esc(f.tag)}</div>`:''}</td><td data-l="Emisión">${fd(f.femi)}</td><td data-l="Concepto" class="small">${esc(f.ref)}</td>
  <td data-l="USD" class="num">${money(f.usd)}</td><td data-l="Tasa emisión" class="num">${f.te?nf(f.te,4):'<span class="p-bad small">sin tasa</span>'}</td>
  <td data-l="Bs a pagar" class="num">${tp?bs(c.bsPago):'—'}</td><td data-l="Nota de débito" class="num"><b>${tp&&f.te?bs(c.nd):'—'}</b>${n?`<div class="small mut">${esc((NST[n.estado]||[n.estado])[0]||n.estado)}</div>`:''}</td></tr>`}).join('')}`}).join('')}
 </tbody></table></div>
 <p class="small mut" style="margin-top:8px">Nota de débito = USD × (tasa BCV del pago − tasa BCV del día de emisión). Si la tasa del pago es menor o igual, no corresponde nota de débito.</p>`}
function plTexto(g){const p=P(g.prov),tp=r4(PLAN.tasa),l=g.filas.map(([,f])=>f).filter(f=>f.inc),nd=l.reduce((t,f)=>t+plCalc(f).nd,0);
 const det=l.map(f=>{const c=plCalc(f);return `• Factura ${f.num} (emitida el ${fd(f.femi)}): ${money(f.usd)} → ${bs(c.bsPago)}${c.nd>0?` · nota de débito ${bs(c.nd)} (tasa de emisión ${nf(f.te,4)})`:''}`}).join('\n');
 return {saludo:`Buenos días, ${p.contacto||p.name}:`,det:`${det}\n\nTotal: ${money(l.reduce((t,f)=>t+(+f.usd),0))} · ${bs(l.reduce((t,f)=>t+plCalc(f).bsPago,0))} a tasa BCV ${nf(tp,4)}.`+(nd>0?`\n\nNota de débito a emitir por el diferencial cambiario: ${bs(nd)}${l.filter(f=>plCalc(f).nd>0).length>1?' (una por cada factura indicada arriba)':''}. Emítala a nombre de ${S.cfg.razon||'GRUPO NUEVE ONCE, C.A.'}${S.cfg.rif?' (RIF '+S.cfg.rif+')':''} y cárguela en el portal de proveedores, en Notas de débito.`:'\n\nEn este pago no corresponde nota de débito.'),n:l.length,nd}}
function plMail(){const tp=r4(PLAN.tasa);if(!tp){toast('Coloca la tasa BCV del pago');return}
 const gs=plGrupos().filter(g=>g.prov&&g.filas.some(([,f])=>f.inc)),con=gs.filter(g=>firstEmail(P(g.prov))),sin=gs.filter(g=>!firstEmail(P(g.prov)));if(!con.length){toast('No hay proveedores con correo en esta planificación');return}
 const ej=plTexto(con[0]),pre=`Le informamos el pago programado para el ${fd(PLAN.fecha)} de las siguientes facturas:`,pos=`Cualquier duda, puede responder este correo.\n\nSaludos,\n${S.cfg.firma||'Coordinación de proveedores'}`;
 modal(`<form><h2 style="margin-bottom:6px">Correo a los proveedores</h2><p class="small">Se enviará un correo a <b>${con.length} proveedor${con.length>1?'es':''}</b>, cada uno con sus facturas, el monto en bolívares y su nota de débito.${sin.length?` Sin correo registrado: ${esc(sin.map(g=>P(g.prov).name).join(', '))}.`:''}</p>
 <label>Copia<input name="cc" value="${esc(S.cfg.cc||'')}"></label><label>Asunto<input name="subject" required value="${esc(`Pago programado ${fd(PLAN.fecha)} y nota de débito`)}"></label>
 <label>Texto antes del detalle (puedes editarlo)<textarea name="pre" rows="3">${esc(pre)}</textarea></label><label>Texto después del detalle (puedes editarlo)<textarea name="pos" rows="4">${esc(pos)}</textarea></label>
 <label>Así le llega a ${esc(P(con[0].prov).name)}<textarea rows="12" readonly id="plprev">${esc(`${ej.saludo}\n\n${pre}\n\n${ej.det}\n\n${pos}`)}</textarea></label>
 <div id="mailmsg" aria-live="polite"></div><div class="foot"><button type="button" class="btn" data-act="close">Cerrar</button><button class="btn pri" type="submit" id="msend">Enviar a ${con.length}</button></div></form>`,async f=>{
  const d=new FormData(f),msg=$('#mailmsg'),btn=$('#msend');btn.disabled=true;let ok=0;const err=[];
  for(const g of con){const p=P(g.prov),t=plTexto(g);msg.innerHTML=`<div class="aibox">Enviando ${ok+err.length+1} de ${con.length}…</div>`;
   try{await fn('correo',{to:firstEmail(p),cc:d.get('cc'),subject:d.get('subject'),body:`${t.saludo}\n\n${d.get('pre')}\n\n${t.det}\n\n${d.get('pos')}`});ok++;PLAN.enviados[g.prov]=today()}catch(e){err.push(p.name+' ('+e.message+')')}}
  await plGuardar();msg.innerHTML=`<div class="aibox ${err.length?'warn':'ok'}">Enviados: ${ok}.${err.length?' No se pudieron enviar: '+esc(err.join('; ')):''}</div>`;btn.textContent='Listo';const v=$('#planbox');if(v)v.innerHTML=planHTML()});
 const f=$('#modal form'),upd=()=>{const t=plTexto(con[0]);$('#plprev').value=`${t.saludo}\n\n${f.pre.value}\n\n${t.det}\n\n${f.pos.value}`};f.pre.addEventListener('input',upd);f.pos.addEventListener('input',upd)}
function plNd(){const tp=r4(PLAN.tasa);if(!tp){toast('Coloca la tasa BCV del pago');return}
 const l=PLAN.filas.filter(f=>f.inc&&f.prov&&plCalc(f).nd>0),ya=l.filter(f=>{const n=S.nds.find(x=>x.prov===f.prov&&String(x.fac)===String(f.num));return n&&!['solicitada','rechazada'].includes(n.estado)});
 const nuevas=l.filter(f=>!ya.includes(f));if(!nuevas.length){toast(l.length?'Esas notas de débito ya fueron cargadas por los proveedores':'No hay notas de débito que solicitar');return}
 modal(`<form><h2 style="margin-bottom:6px">Solicitar notas de débito</h2><p>Se crearán <b>${nuevas.length} solicitudes de nota de débito</b> por un total de <b>${bs(nuevas.reduce((t,f)=>t+plCalc(f).nd,0))}</b>. Cada proveedor las verá en su pestaña Notas de débito con el monto exacto que debe emitir.${ya.length?` ${ya.length} ya estaban cargadas y no se tocan.`:''}</p>
 <div class="foot"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn pri" type="submit">Solicitar ${nuevas.length}</button></div></form>`,()=>{
  for(const f of nuevas){const c=plCalc(f),prev=S.nds.find(x=>x.prov===f.prov&&String(x.fac)===String(f.num)),nd={id:prev?prev.id:'ND-'+f.num,prov:f.prov,fac:f.num,usd:+f.usd,femi:f.femi,te:f.te,fpag:PLAN.fecha,tp,bs:c.nd,estado:'solicitada',num:'',ctrl:'',frec:'',plan:PLAN.archivo};if(prev)Object.assign(prev,nd);else S.nds.push(nd)}
  save();close();toast(`${nuevas.length} notas de débito solicitadas`);const v=$('#planbox');if(v)v.innerHTML=planHTML()})}
async function plXls(){await loadXLSX();const tp=r4(PLAN.tasa),cols=['Proveedor','Nombre en el Excel','Factura','Fecha de emisión','Concepto','USD','Tasa emisión','Fecha de pago','Tasa pago','Bs a pagar','Nota de débito (Bs)','Correo'];
 const rows=plGrupos().flatMap(g=>g.filas.filter(([,f])=>f.inc).map(([,f])=>{const c=plCalc(f),p=g.prov?P(g.prov):null;return [p?p.name:'(sin proveedor)',f.nombre,f.num,f.femi,f.ref,+f.usd,f.te||'',PLAN.fecha,tp,c.bsPago,c.nd,p?firstEmail(p):'']}));
 const ws=XLSX.utils.aoa_to_sheet([cols,...rows]);ws['!cols']=cols.map(c=>({wch:/Proveedor|Nombre|Concepto/.test(c)?34:14}));const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Planificación');XLSX.writeFile(wb,`planificacion_pago_${PLAN.fecha}.xlsx`)}
document.addEventListener('change',ev=>{const t=ev.target;if(!t.matches)return;
 if(t.matches('[data-planimp]')&&t.files&&t.files[0]){const f=t.files[0];t.value='';plImportar(f)}
 else if(t.matches('[data-plantasas]')&&t.files&&t.files[0]){const f=t.files[0];t.value='';plTasasImportar(f)}
 else if(t.matches('[data-plan]')&&PLAN){PLAN[t.dataset.plan]=t.dataset.plan==='tasa'?r4(plNum(t.value)):t.value;if(t.dataset.plan==='fecha'&&!PLAN.tasa&&DATA.rates[t.value])PLAN.tasa=r4(DATA.rates[t.value]);plGuardarYa();$('#planbox').innerHTML=planHTML()}
 else if(t.matches('[data-planinc]')&&PLAN){PLAN.filas[+t.dataset.planinc].inc=t.checked;plGuardarYa();$('#planbox').innerHTML=planHTML()}
 else if(t.matches('[data-planprov]')&&PLAN&&t.value){const k=t.dataset.planprov;PLAN.alias[k]=t.value;for(const f of PLAN.filas)if(plN(f.nombre)===k){f.prov=t.value;f.te=plTe(f)}plGuardar();$('#planbox').innerHTML=planHTML()}});
EV.plan=function(){setTimeout(()=>{PLANLOAD?($('#planbox').innerHTML=planHTML()):plCargar()},0);
 return `<div class="head"><div><h2>Planificación de pago</h2><p class="mut small" style="margin:6px 0 0">Sube el Excel de pagos de la semana, coloca la tasa BCV del pago y el portal calcula lo que corresponde a cada proveedor y su nota de débito. Luego puedes solicitar las notas de débito en el portal y enviar el correo a cada proveedor.</p></div></div><div id="planbox"><p class="mut">Cargando…</p></div>`};
/* ---------- Mapa de cobertura (municipios de Venezuela) ----------
   Base: catalogo.mapave (geoBoundaries, ODbL; «Municipios de Venezuela», C. E. Porto Tapiquén 2015), ya proyectada a
   SVG {w,h,m:[[estado,municipio,path,cx,cy]],e:[[estado,path,cx,cy]]}. Se carga solo al abrir la pestaña.
   Color: municipio con alguna parroquia 24 horas (azul) o solo diurno/nocturno (celeste). Ambulancia: el proveedor
   marcó «Ambulancia: S» en alguna parroquia del municipio. */
let MAPA=null,MAPAERR='';
const mNorm=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').replace(/\b(MUNICIPIO|BOLIVARIANO|TURISTICO)\b/g,' ').replace(/\s+/g,' ').trim();
const MALIAS={'ANZOATEGUI|DIEGO BAUTISTA URBANEJA':'DIEGO BAUTISTA URBANEJO','BOLIVAR|ANGOSTURA':'HERES','COJEDES|EZEQUIEL ZAMORA':'SAN CARLOS','COJEDES|TINAQUILLO':'FALCON'};
const mKey=(e,m)=>{const E=mNorm(e),M=mNorm(m);return E+'|'+(MALIAS[E+'|'+M]||M)};
function mapaCob(provId){const by={};for(const p of cobProvs()){if(provId&&p.id!==provId)continue;for(const x of p.cob||[])for(const [mun,rows] of Object.entries(x.z||{})){
  const k=mKey(x.estado,mun),o=by[k]=by[k]||{p24:0,pdn:0,amb:0,provs:new Set(),par:new Set()};
  for(const r of rows){o.par.add(r[0]);if(r[1]==='24')o.p24++;else o.pdn++;if(r[2]==='S')o.amb++}o.provs.add(p.id)}}return by}
async function mapaCargar(){if(MAPA||MAPAERR)return;try{const {data,error}=await SB.from('catalogo').select('data').eq('id','mapave').maybeSingle();if(error)throw error;if(!data)throw new Error('falta el mapa base');MAPA=data.data}catch(e){MAPAERR=e.message||String(e)}mapaPintar()}
const AMB_SYM=`<symbol id="amb" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11.5" fill="#e8661f" stroke="#fff" stroke-width="1.5"/><path d="M5 14.5V9.6c0-.6.4-1 1-1h7.2v5.9zM13.2 10.3h2.6l2.4 2.6v1.6h-5zM6 15.2h12.4" fill="#fff"/><circle cx="8.3" cy="15.6" r="1.4" fill="#fff" stroke="#e8661f" stroke-width=".8"/><circle cx="15.6" cy="15.6" r="1.4" fill="#fff" stroke="#e8661f" stroke-width=".8"/><path d="M9.1 9.6v3.2M7.5 11.2h3.2" stroke="#e8661f" stroke-width="1.1"/></symbol>`;
function mapaPintar(){const box=$('#mapaCob');if(!box)return;if(!MAPA){box.innerHTML=`<p class="mut small">${MAPAERR?'No se pudo cargar el mapa ('+esc(MAPAERR)+').':'Cargando el mapa…'}</p>`;return}
 const prov=S.zmp||'',by=mapaCob(prov),E=S.ze?mNorm(S.ze):'',vis=MAPA.m.filter(x=>!E||mNorm(x[0])===E);
 const cub=MAPA.m.filter(x=>by[mKey(x[0],x[1])]),nAmb=cub.filter(x=>by[mKey(x[0],x[1])].amb).length,nEst=new Set(cub.map(x=>x[0])).size;
 let vb=`0 0 ${MAPA.w} ${MAPA.h}`;if(E&&vis.length){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const x of vis)for(const [,a,b] of x[2].matchAll(/([\d.]+),([\d.]+)/g)){x0=Math.min(x0,+a);x1=Math.max(x1,+a);y0=Math.min(y0,+b);y1=Math.max(y1,+b)}const pad=Math.max(x1-x0,y1-y0)*.08;vb=`${x0-pad} ${y0-pad} ${x1-x0+2*pad} ${y1-y0+2*pad}`}
 const z=E?Math.max(1,MAPA.w/(+vb.split(' ')[2])):1,ic=(E?24:15)/z,sw=.5/z;
 const fill=o=>!o?'#eef2f6':o.p24?'#0e5291':'#7cc7e6';
 const prov2=id=>(P(id)||{name:id}).name;
 const tit=(x,o)=>`${x[1]} (${x[0]})${o?` · ${o.par.size} parroquia${o.par.size>1?'s':''} con cobertura${o.p24?' · 24 horas':' · diurno o nocturno'}${o.amb?' · con ambulancia':''} · ${[...o.provs].map(prov2).join(', ')}`:' · sin cobertura'}`;
 box.innerHTML=`<div style="display:flex;gap:18px;flex-wrap:wrap;align-items:flex-start">
 <svg viewBox="${vb}" role="img" aria-label="Mapa de Venezuela con los municipios cubiertos" style="flex:3;min-width:300px;max-height:620px;background:#f7fafc;border-radius:12px"><defs>${AMB_SYM}</defs>
 <g stroke="#fff" stroke-width="${sw}">${MAPA.m.map(x=>{const o=by[mKey(x[0],x[1])];return `<path d="${x[2]}" fill="${fill(o)}" data-mun="${esc(mKey(x[0],x[1]))}" style="cursor:pointer"><title>${esc(tit(x,o))}</title></path>`}).join('')}</g>
 <g fill="none" stroke="#052651" stroke-width="${sw*2.4}" pointer-events="none">${MAPA.e.map(x=>`<path d="${x[1]}"/>`).join('')}</g>
 <g pointer-events="none">${cub.filter(x=>by[mKey(x[0],x[1])].amb).map(x=>`<use href="#amb" x="${x[3]-ic/2}" y="${x[4]-ic/2}" width="${ic}" height="${ic}"/>`).join('')}</g>
 ${E?'':`<g pointer-events="none" font-size="11" fill="#052651" font-weight="700" text-anchor="middle" style="paint-order:stroke" stroke="#fff" stroke-width="3">${MAPA.e.filter(x=>x[0]!=='Dependencias Federales').map(x=>`<text x="${x[2]}" y="${x[3]+(cub.some(c=>c[0]===x[0]&&by[mKey(c[0],c[1])].amb)?16:0)}">${esc(x[0])}</text>`).join('')}</g>`}
 ${E?`<g pointer-events="none" font-size="${11/z}" fill="#052651" font-weight="600" text-anchor="middle" style="paint-order:stroke" stroke="#fff" stroke-width="${3/z}">${vis.map(x=>`<text x="${x[3]}" y="${x[4]+(by[mKey(x[0],x[1])]&&by[mKey(x[0],x[1])].amb?ic*0.95:0)}">${esc(x[1])}</text>`).join('')}</g>`:''}</svg>
 <div style="flex:1;min-width:220px"><div style="display:grid;grid-template-columns:1fr;gap:10px">
 <div class="panel"><div class="mut small">Municipios cubiertos</div><b style="font-size:26px">${cub.length}</b><span class="mut"> de ${MAPA.m.length}</span><div class="mut small">en ${nEst} estado${nEst===1?'':'s'}</div></div>
 <div class="panel"><div class="mut small">Con ambulancia</div><b style="font-size:26px;color:#e8661f">${nAmb}</b><span class="mut"> municipios</span></div></div>
 <div class="small" style="margin-top:12px;display:grid;gap:6px"><span><i style="display:inline-block;width:14px;height:14px;border-radius:3px;background:#0e5291;vertical-align:-2px"></i> Cobertura 24 horas</span><span><i style="display:inline-block;width:14px;height:14px;border-radius:3px;background:#7cc7e6;vertical-align:-2px"></i> Solo diurno o nocturno</span><span><i style="display:inline-block;width:14px;height:14px;border-radius:3px;background:#eef2f6;border:1px solid #d3dbe0;vertical-align:-2px"></i> Sin cobertura</span><span><svg width="16" height="16" style="vertical-align:-3px"><use href="#amb"/></svg> Llegamos con ambulancia</span></div>
 <div id="mapaDet" class="small" style="margin-top:14px"><span class="mut">Toca un municipio para ver quién lo cubre.</span></div>
 <p class="mut small" style="margin-top:14px">Según las hojas de cobertura de los proveedores. Límites: geoBoundaries (ODbL), «Municipios de Venezuela», C. E. Porto Tapiquén, 2015.</p></div></div>`;
 box.querySelector('svg').addEventListener('click',ev=>{const t=ev.target.closest('[data-mun]');if(!t)return;const k=t.dataset.mun,x=MAPA.m.find(y=>mKey(y[0],y[1])===k),o=by[k],d=$('#mapaDet');if(!d||!x)return;
  d.innerHTML=`<b>${esc(x[1])}</b> <span class="mut">· ${esc(x[0])}</span>${o?`<div style="margin-top:6px">${o.par.size} parroquia${o.par.size>1?'s':''} con cobertura${o.p24?` (${o.p24} de 24 horas)`:''}${o.amb?' · <b style="color:#e8661f">con ambulancia</b>':''}</div><div style="margin-top:6px">${[...o.provs].map(id=>`<div>${esc(prov2(id))}</div>`).join('')}</div><div class="mut" style="margin-top:6px">${esc([...o.par].join(', '))}</div>`:'<div class="mut" style="margin-top:6px">Ningún proveedor marcó cobertura aquí.</div>'}`})}
EV.cob=function(){setTimeout(()=>MAPA?mapaPintar():mapaCargar(),0);const l=cobProvs(),n=k=>l.filter(p=>cobSt(p)===k).length,est=[...new Set(l.flatMap(p=>(p.cob||[]).map(x=>x.estado)))].sort((a,b)=>a.localeCompare(b,'es'));
 return `<div class="head"><div><h2>Zonas de cobertura</h2><p class="mut small" style="margin:6px 0 0">Cobertura declarada por cada proveedor APH y Múltiple en su hoja por estado. Solo consulta: los proveedores la editan en su hoja de Google. ${cobFecha()}</p>
 <p class="small" style="margin:6px 0 0">${l.length} proveedores · ${pill(n('completa')+' completas','p-ok')} ${pill(n('parcial')+' incompletas','p-warn')} ${pill((n('sin')+n('vacia'))+' sin llenar','p-bad')}</p></div></div>
 <div class="tools"><input type="search" data-in="zq" placeholder="Buscar proveedor" value="${esc(S.zq||'')}" aria-label="Buscar proveedor">
 <select data-in="ze" aria-label="Filtrar por estado"><option value="">Todos los estados</option>${est.map(e=>`<option ${S.ze===e?'selected':''}>${esc(e)}</option>`).join('')}</select>
 <select data-in="zf" aria-label="Filtrar por avance"><option value="">Todo avance</option>${Object.entries(COBST).map(([k,v])=>`<option value="${k}" ${S.zf===k?'selected':''}>${v[0]}</option>`).join('')}</select></div>
 <div class="panel" style="margin-bottom:22px"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><h3 style="margin:0">Mapa de cobertura de la red</h3><select data-in="zmp" aria-label="Proveedor en el mapa" style="width:auto;max-width:100%"><option value="">Toda la red</option>${l.filter(p=>(p.cob||[]).some(x=>x.z&&Object.keys(x.z).length)).map(p=>`<option value="${esc(p.id)}" ${S.zmp===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div><div id="mapaCob" style="margin-top:12px"></div></div>
 <div class="scroll"><table class="stack"><thead><tr><th>Proveedor</th><th>Estados (llenadas/total)</th><th>Avance</th><th>Con cobertura</th><th>Nota en evaluación</th><th></th></tr></thead><tbody id="cobBody">${cobRows()}</tbody></table></div>
 <div class="panel" style="margin-top:28px"><h3>Cobertura de la red por estado</h3><div style="margin-top:10px">${cobPorEstado()}</div></div>`};
/* ---------- Clasificación: vista del equipo interno, mes a mes (solo consulta) ----------
   Ranking de los proveedores evaluados en el mes elegido: tipo, nota, puesto, variación contra el mes anterior
   (evaluación anterior o, si no está en el portal, la «nota anterior» que trae la evaluación) y nota por área. */
const CLA_AREAS=[['Disponibilidad','Disp.'],['Disponibilidad en la mañana','Mañana'],['Rapidez de respuesta','Rapidez'],['Seguimiento del caso','Seguim.'],['Envío de la bio','Bio'],['Entrega del informe','Informe'],['Calidad del informe','Calidad inf.'],['Zonas de cobertura','Cobertura']];
const claOrd=per=>{const m=String(per||'').match(/([A-Za-zÁÉÍÓÚáéíóú]+)\s+(\d{4})/);if(!m)return '0000-00';const i=VAL_MESES.findIndex(x=>valN(x)===valN(m[1]));return `${m[2]}-${String(i+1).padStart(2,'0')}`};
const claMeses=()=>[...new Set(S.provs.flatMap(p=>(p.evals||[]).map(e=>e.per)).filter(Boolean))].sort((a,b)=>claOrd(b).localeCompare(claOrd(a)));
const claPrevNota=(p,e)=>{const l=(p.evals||[]).filter(x=>x.nota!=null&&claOrd(x.per)<claOrd(e.per)).sort((a,b)=>claOrd(b.per).localeCompare(claOrd(a.per)));return l.length?l[0].nota:(e.notaAnt!=null?+e.notaAnt:null)};
const claEvo=(p,e)=>{const l=(p.evals||[]).filter(x=>x.nota!=null&&claOrd(x.per)<=claOrd(e.per)).sort((a,b)=>claOrd(a.per).localeCompare(claOrd(b.per))),v=l.map(x=>x.nota);if(l.length&&l[0].notaAnt!=null&&l.length<2)v.unshift(+l[0].notaAnt);return v};
const claArea=(e,a)=>{const x=(e.areas||[]).find(z=>z.a===a),n=x?num(x.n):null;return n!=null&&isFinite(n)&&n>0?n:null};
function claLista(mes){return S.provs.map(p=>({p,e:(p.evals||[]).find(x=>x.per===mes)})).filter(x=>x.e&&x.e.nota!=null).map(x=>({...x,r:rankOf(x.p,x.e),ant:claPrevNota(x.p,x.e),tipo:x.e.tipo||x.p.clase||''})).sort((a,b)=>(a.r?a.r[0]:999)-(b.r?b.r[0]:999)||b.e.nota-a.e.nota)}
function claFiltrada(){const q=valN(S.cq),l=claLista(S.clm||claMeses()[0]);return l.filter(x=>(!q||valN(x.p.name+' '+x.p.id+' '+(x.p.estado||'')).includes(q))&&(!S.ct||(S.ct==='-'?!x.tipo:x.tipo===S.ct))&&(!S.ce||x.p.estado===S.ce))}
const claVar=(n,a)=>a==null?'<span class="mut small">—</span>':(d=>`<span class="small" style="color:${d>0?'var(--ok)':d<0?'var(--red)':'var(--mut)'}">${d>0?'▲':d<0?'▼':'='} ${d?fmtN(Math.abs(Math.round(d*10)/10)):''}</span><div class="mut small">antes ${fmtN(a)}</div>`)(Math.round((n-a)*10)/10);
function claRows(){const l=claFiltrada();if(!l.length)return `<tr><td colspan="${6+CLA_AREAS.length}" class="mut">Ningún proveedor con ese filtro.</td></tr>`;
 return l.map(({p,e,r,ant,tipo})=>{const bono=(e.areas||[]).find(a=>/^Bono/.test(a.a)),evo=claEvo(p,e);return `<tr>
 <td data-l="Puesto"><b>${r?r[0]:'—'}</b>${r?`<span class="mut small"> de ${r[1]}</span>`:''}</td>
 <td data-l="Proveedor"><b>${esc(p.name)}</b><div class="mut small">${esc(p.id)} · ${esc(p.estado||'')}</div></td>
 <td data-l="Tipo">${claseTag(tipo)}</td>
 <td data-l="Nota"><b style="font-size:18px;color:${noteColor(e.nota)}">${fmtN(e.nota)}</b><span class="mut"> / 5</span>${bono?`<div class="small p-ok">bono ${esc(bono.n)}</div>`:''}${+e.nota>=LOGRO?`<div class="small" style="color:var(--acc,#e8661f)">Certificado de logro</div>`:''}</td>
 <td data-l="Variación">${claVar(e.nota,ant)}${evo.length>1?`<div class="mut small">${evo.map(fmtN).join(' → ')}</div>`:''}</td>
 ${CLA_AREAS.map(([a,c])=>{const n=claArea(e,a);return `<td data-l="${esc(c)}" style="text-align:center">${n==null?'<span class="mut">—</span>':`<b style="color:${noteColor(n)}">${fmtN(n)}</b>`}</td>`}).join('')}
 <td><button class="btn" data-act="verEvalMes" data-id="${esc(p.id)}" data-per="${esc(e.per)}">Ver</button></td></tr>`}).join('')}
EV.cla=function(){const meses=claMeses();if(!meses.length)return '<div class="head"><div><h2>Clasificación</h2></div></div><div class="empty">Todavía no hay evaluaciones registradas.</div>';
 if(!meses.includes(S.clm))S.clm=meses[0];const mes=S.clm,l=claLista(mes),n=k=>l.filter(x=>x.tipo===k).length,avg=l.reduce((t,x)=>t+x.e.nota,0)/(l.length||1),
  ants=l.filter(x=>x.ant!=null),avgAnt=ants.reduce((t,x)=>t+x.ant,0)/(ants.length||1),sube=ants.filter(x=>x.e.nota>x.ant).length,baja=ants.filter(x=>x.e.nota<x.ant).length,
  sinEval=S.provs.filter(p=>!isRU(p)&&!(p.evals||[]).some(x=>x.per===mes)).length,est=[...new Set(l.map(x=>x.p.estado).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
 return `<div class="head"><div><h2>Clasificación de proveedores</h2><p class="mut small" style="margin:6px 0 0">Ranking del mes según la evaluación de desempeño. Solo consulta: las evaluaciones se registran desde Proveedores › Evaluación.</p></div>
 <div class="btns"><select data-in="clm" aria-label="Mes">${meses.map(m=>`<option ${m===mes?'selected':''}>${esc(m)}</option>`).join('')}</select><button class="btn" data-act="claXls">Descargar Excel</button></div></div>
 <div class="kpis" style="display:flex;gap:12px;flex-wrap:wrap;margin:0 0 14px">
  <div class="panel" style="flex:1;min-width:150px"><div class="mut small">Evaluados en ${esc(mes)}</div><b style="font-size:22px">${l.length}</b>${sinEval?`<div class="mut small">${sinEval} APH sin evaluación</div>`:''}</div>
  <div class="panel" style="flex:1;min-width:150px"><div class="mut small">Nota media</div><b style="font-size:22px;color:${noteColor(avg)}">${fmtN(Math.round(avg*10)/10)}</b><span class="mut"> / 5</span>${ants.length?`<div class="mut small">mes anterior ${fmtN(Math.round(avgAnt*10)/10)}</div>`:''}</div>
  <div class="panel" style="flex:1;min-width:150px"><div class="mut small">Por tipo</div>${claseTag('A')} <b>${n('A')}</b> ${claseTag('B')} <b>${n('B')}</b> ${claseTag('C')} <b>${n('C')}</b></div>
  <div class="panel" style="flex:1;min-width:150px"><div class="mut small">Contra el mes anterior</div><span class="p-ok">▲ ${sube} suben</span> · <span class="p-bad">▼ ${baja} bajan</span><div class="mut small">${ants.length-sube-baja} igual</div></div></div>
 <div class="tools"><input type="search" data-in="cq" placeholder="Buscar proveedor" value="${esc(S.cq||'')}" aria-label="Buscar proveedor">
 <select data-in="ct" aria-label="Filtrar por tipo"><option value="">Todos los tipos</option>${['A','B','C'].map(k=>`<option value="${k}" ${S.ct===k?'selected':''}>Tipo ${k}</option>`).join('')}<option value="-" ${S.ct==='-'?'selected':''}>Sin tipo</option></select>
 <select data-in="ce" aria-label="Filtrar por estado"><option value="">Todos los estados</option>${est.map(e=>`<option ${S.ce===e?'selected':''}>${esc(e)}</option>`).join('')}</select></div>
 <div class="scroll"><table class="stack"><thead><tr><th>Puesto</th><th>Proveedor</th><th>Tipo</th><th>Nota</th><th>Vs. mes anterior</th>${CLA_AREAS.map(([a,c])=>`<th title="${esc(a)}" style="text-align:center">${esc(c)}</th>`).join('')}<th></th></tr></thead><tbody id="claBody">${claRows()}</tbody></table></div>
 <p class="small mut" style="margin:8px 0 0">Notas por área de 1 a 5. «Vs. mes anterior» compara con la evaluación anterior registrada en el portal; para octubre usa la nota anterior que trae la evaluación de noviembre.</p>`};

let USERS=[];
async function loadUsers(){const b=$('#accBody');if(b)b.innerHTML='<tr><td colspan="4" class="mut">Cargando accesos…</td></tr>';try{USERS=await fn('usuarios',{accion:'listar'});renderUsers()}catch(e){if(b)b.innerHTML=`<tr><td colspan="4"><div class="why">${esc(e.message)}</div></td></tr>`}}
function renderUsers(){const b=$('#accBody');if(!b)return;const q=(S.aq||'').trim().toLowerCase(),f=S.af||'';
 const uRow=u=>`<div class="urow"><span><b>${esc(u.email)}</b>${u.nombre?' · '+esc(u.nombre):''}<span class="mut small"> · ${u.ultimo?'último ingreso '+fd(u.ultimo.slice(0,10)):'nunca ha entrado'}</span>${u.bloqueado?' '+pill('Bloqueado','p-bad'):''}</span><span class="btns"><button class="btn" data-act="accPass" data-id="${esc(u.user_id)}">Nueva contraseña</button><button class="btn ${u.bloqueado?'':'bad'}" data-act="accBan" data-id="${esc(u.user_id)}">${u.bloqueado?'Activar':'Bloquear'}</button></span></div>`;
 const rows=S.provs.filter(p=>(!q||[p.name,p.rif,p.email,p.id].join(' ').toLowerCase().includes(q))).map(p=>({p,us:USERS.filter(u=>u.rol==='proveedor'&&u.prov_id===p.id)})).filter(x=>!f||(f==='con'?x.us.length:!x.us.length));
 const gno=USERS.filter(u=>u.rol==='gno');
 b.innerHTML=rows.map(({p,us})=>`<tr><td>${provCell(p.id)}</td><td class="small" style="overflow-wrap:anywhere">${esc(p.email)}</td><td>${us.length?us.map(uRow).join(''):'<span class="mut small">Sin acceso</span>'}</td><td><button class="btn ${us.length?'':'pri'}" style="white-space:nowrap" data-act="accNew" data-prov="${esc(p.id)}">Crear acceso</button></td></tr>`).join('')||'<tr><td colspan="4" class="mut">Ningún proveedor coincide.</td></tr>';
 const g=$('#accGno');if(g)g.innerHTML=gno.map(uRow).join('')||'<p class="mut">Sin usuarios internos.</p>';
 const k=$('#accKpi');if(k){const con=S.provs.filter(p=>USERS.some(u=>u.prov_id===p.id)).length;k.textContent=`${con} de ${S.provs.length} proveedores tienen acceso · ${gno.length} usuarios del equipo interno`}}

/* ---------- Lectura del Excel de relación ---------- */
function loadXLSX(){return window.XLSX?Promise.resolve():new Promise((ok,ko)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=ok;s.onerror=ko;document.head.appendChild(s)})}
function parseRows(rows){const h=rows.findIndex(r=>String(r[0]).trim().toLowerCase().startsWith('fecha del servicio'));if(h<0)return null;
 const oi=rows[h].findIndex(c=>/observaci/i.test(String(c)));const casos=[];let blank=0;
 for(const r of rows.slice(h+1)){const m=num(r[2]);if(m==null||!r[0]){if(++blank>5)break;continue}blank=0;
  const f=r[0] instanceof Date?ymd(r[0]):typeof r[0]==='number'?ymd(new Date(Math.round((r[0]-25569)*864e5)+43200000)):String(r[0]).slice(0,10);
  casos.push({fecha:f,cliente:String(r[1]).trim(),monto:m,tipo:String(r[3]).trim(),turno:String(r[4]).trim(),dist:String(r[5]).trim(),est:String(r[6]).trim(),ciudad:String(r[7]).trim(),caso:String(r[8]).trim(),st:'',obs:oi>=0?String(r[oi]).trim():''})}
 return casos}
async function parseBook(file){await loadXLSX();const wb=XLSX.read(await file.arrayBuffer(),{cellDates:true});let rango='';
 const sheets=wb.SheetNames.map(name=>{const rows=XLSX.utils.sheet_to_json(wb.Sheets[name],{header:1,raw:true,defval:''});
  if(!rango){const rr=rows.find(r=>r.some(c=>/rango de fechas/i.test(String(c))))||[],ri=rr.findIndex(c=>/rango de fechas/i.test(String(c)));rango=ri>=0?String(rr.slice(ri+1).find(c=>String(c).trim())||'').trim():''}
  return{name,casos:parseRows(rows)}}).filter(s=>s.casos);
 if(!sheets.length)throw new Error('No encontré la fila «Fecha del Servicio».');return{sheets,rango}}
async function parseRel(file){const b=await parseBook(file);const s=b.sheets.find(x=>/relaci/i.test(x.name))||b.sheets[0];return{casos:s.casos.map(c=>({...c,obs:''})),rango:b.rango}}
const sheetSt=n=>/no\s*aprob|rechaz/i.test(n)?'no_aprobado':/pendiente/i.test(n)?'pendiente':'aprobado';
async function parseCorr(file){const b=await parseBook(file);const casos=[];b.sheets.forEach(s=>{const st=sheetSt(s.name);s.casos.forEach(c=>casos.push({...c,st}))});return{casos,rango:b.rango,hojas:b.sheets.map(s=>`${s.name}: ${s.casos.length}`)}}


/* ---------- Validación con IA y correo ---------- */
const loadScript=src=>new Promise((ok,ko)=>{if(document.querySelector(`script[src="${src}"]`))return ok();const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>ko(new Error('No se pudo cargar '+src.split('/').pop()));document.head.appendChild(s)});
async function loadPdf(){if(window.pdfjsLib)return;await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js');await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js')}
async function readDoc(file){
 if(/^image\//.test(file.type))return{text:'',img:file};
 await loadPdf();const pdf=await pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;let text='';
 for(let i=1;i<=Math.min(pdf.numPages,2);i++){const pg=await pdf.getPage(i);const tc=await pg.getTextContent();text+=tc.items.map(t=>t.str).join(' ')+'\n'}
 const pg=await pdf.getPage(1),v0=pg.getViewport({scale:1}),v=pg.getViewport({scale:Math.min(2.2,1500/v0.width)}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;
 await pg.render({canvasContext:c.getContext('2d'),viewport:v}).promise;const img=await new Promise(r=>c.toBlob(r,'image/png'));return{text:text.slice(0,6000),img}}
let sampleP=null;const getSample=()=>sampleP||(sampleP=window.claude&&claude.use?claude.use('sample'):Promise.resolve(null));
async function aiCheck(kind,file,exp){if(file.size>4.5e6)return{estado:'ilegible',resumen:'El archivo pesa más de 4,5 MB: súbelo más liviano para que la IA lo revise.',hallazgos:[]};
 const b64=await new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=ko;r.readAsDataURL(file)});
 const j=await fn('validar',{kind,exp,cliente:{razon:S.cfg.razon,rif:S.cfg.rif,dir:S.cfg.dir||''},file:b64,mime:file.type||'application/pdf'});return{...j,hallazgos:Array.isArray(j.hallazgos)?j.hallazgos:[],fecha:today()}}
const aiBox=a=>{if(!a)return'';if(a.na)return`<div class="aibox"><b>Validación con IA no disponible.</b> Revisa el documento manualmente.</div>`;
 const cls=a.estado==='ok'?'ok':a.estado==='errores'?'bad':'warn';
 return `<div class="aibox ${cls}"><b>${a.estado==='ok'?'IA: sin errores detectados':a.estado==='errores'?'IA: posibles errores':'IA: no pudo leer bien el documento'}</b>${a.resumen?` · ${esc(a.resumen)}`:''}
 ${Array.isArray(a.checks)&&a.checks.length?`<ul class="ul" style="list-style:none;padding:0;margin-top:6px">${a.checks.map(c=>`<li class="${c.ok?'p-ok':'p-bad'}">${c.ok?'✓':'✗'} <b>${c.n}. ${esc(c.nombre)}</b>${c.detalle?` <span class="small" style="color:var(--ink)">· ${esc(c.detalle)}</span>`:''}</li>`).join('')}</ul>`:''}
 ${a.hallazgos.length?`<ul class="ul">${a.hallazgos.map(h=>`<li><span class="${h.gravedad==='error'?'p-bad':'p-warn'}">${esc(h.gravedad==='error'?'Error':'Advertencia')}</span> · <b>${esc(h.campo)}:</b> ${esc(h.detalle)}</li>`).join('')}</ul>`:''}</div>`};
function aiWire(form,kind,expFn,holder){const out=form.querySelector('.aiout'),btn=form.querySelector('[data-ai]');let busy=false;
 const run=async()=>{const fl=form.querySelector('input[type=file]').files[0];if(!fl||busy)return;busy=true;btn.disabled=true;out.innerHTML='<div class="aibox">La IA está leyendo el documento…</div>';
  const ex=expFn();holder.err=null;holder.ai=undefined;holder.busy=true;try{holder.ai=await aiCheck(kind,fl,ex);holder.exp=JSON.stringify(ex);out.innerHTML=aiBox(holder.ai)}catch(err){holder.ai=null;holder.err=err.message||err.code||'error';holder.exp=JSON.stringify(ex);out.innerHTML=`<div class="aibox warn">No se pudo validar (${esc(holder.err)}). ${kind==='fac'?'La factura no se puede enviar sin esta revisión: pulsa «Validar con IA» de nuevo en unos minutos.':'Puedes enviar y el equipo lo revisará.'}</div>`}holder.busy=false;
  busy=false;btn.disabled=false};
 form.querySelector('input[type=file]').addEventListener('change',run);btn.addEventListener('click',run)}
const aiSlot=`<div class="full"><div class="aiout" aria-live="polite"></div><button type="button" class="btn" data-ai>Validar con IA</button></div>`;

const firstEmail=p=>(p.email||'').split(/[;,\s]+/).filter(x=>x.includes('@'))[0]||'';
function mailFor(kind,o){const p=o._p||P(o.prov),hi=`Buenos días, ${p.contacto||p.name}:\n\n`,bye=`\n\nPuede cargar o consultar el documento en el portal de proveedores.\n\nSaludos,\n${S.cfg.firma}`;
 const M={
  riesgo:[`Aviso: revisión de su desempeño como proveedor de Grupo Nueve Once`,`${hi}Al revisar su desempeño y su información en el portal de proveedores encontramos lo siguiente:\n\n${o.motivos||''}\n\n${o.rec==='suspender'?'Esta situación puede llevar a la suspensión de su servicio como proveedor de la red.':'Por esta situación quedó en observación.'} Le pedimos regularizarla a la brevedad: actualice su expediente y sus zonas de cobertura en el portal y revise los compromisos de su evaluación.${bye}`],
  acceso:[`Acceso al portal de proveedores de Grupo Nueve Once`,`${hi}Le damos acceso al portal de proveedores de Grupo Nueve Once, donde podrá ver su clasificación y evaluaciones, mantener su expediente, cargar relaciones de servicio, facturas y notas de débito, y reportar incidencias.\n\n• Dirección: ${location.origin+location.pathname}\n• Usuario: ${o.email}\n• Contraseña temporal: ${o.password}\n\nAl entrar, cámbiela desde «Cambiar contraseña».\n\nSaludos,\n${S.cfg.firma}`],
  casoEstado:[`Caso ${o.caso}: ${(KST[o.estado]||[o.estado])[0]}`,`${hi}Revisamos el caso ${o.caso} (${o.servicio}, atención del ${fd(o.fecha)}). Resultado: ${(KST[o.estado]||[o.estado])[0]}.${o.obs?'\n\n'+o.obs:''}${o.estado==='devuelto'?'\n\nPor favor corrija y reenvíe el caso desde el portal.':''}${bye}`],
  minuta:[`Minuta: ${o.titulo} (${fd(o.fecha)})`,`${hi}Publicamos en el portal la minuta de la reunión del ${fd(o.fecha)}: ${o.titulo}.${o.resumen?'\n\n'+o.resumen:''}${(o.acuerdos||[]).length?'\n\nAcuerdos:\n'+o.acuerdos.map(a=>`• ${a.texto} (responsable: ${a.resp}${a.fecha?', fecha límite '+fd(a.fecha):''})`).join('\n'):''}\n\nPor favor confirme su lectura en el portal.${bye}`],
  solicitud:[`Solicitud de factura ${o.id} · ${p.name}`,`${hi}Le solicitamos emitir la factura correspondiente a ${o.concepto||('la relación '+(o.rel||''))}.\n\n• Monto a facturar: ${money(o.monto)}${o.tasa?`\n• Referencia en bolívares: ${bs(o.monto*o.tasa.v)} a tasa BCV ${nf(o.tasa.v,4)} del ${fd(o.tasa.d)}`:''}\n• Cliente: ${S.cfg.razon}${S.cfg.rif?' · RIF '+S.cfg.rif:''}\n• Referencia: ${o.id}${o.docSol?'\n• Relación corregida (solicitud de factura): '+o.docSol:''}\n\nEl monto debe coincidir exactamente con esta solicitud.${bye}`],
  facRechazo:[`Factura ${o.fac&&o.fac.num} rechazada · ${o.id}`,`${hi}Su factura ${o.fac&&o.fac.num} (solicitud ${o.id}) no pudo ser aceptada por lo siguiente:\n\n${o.motivo}\n\nPor favor emita la factura corregida y anule la anterior.${bye}`],
  facLista:[`Factura ${o.fac&&o.fac.num} recibida conforme`,`${hi}Su factura ${o.fac&&o.fac.num} por ${money(o.monto)} fue validada y quedó programada para pago${o.venc?' a partir del '+fd(o.venc):''}.${bye}`],
  facPagada:[`Factura ${o.fac&&o.fac.num} pagada`,`${hi}Le informamos que su factura ${o.fac&&o.fac.num} por ${money(o.monto)} fue pagada el ${o.pago?fd(o.pago.fecha):''} a tasa BCV ${o.pago?nf(o.pago.tasa,4):''}: ${o.pago?bs(o.monto*o.pago.tasa):''}.${bye}`],
  facNoPagada:[`Factura ${o.fac&&o.fac.num}: estado de pago actualizado`,`${hi}Su factura ${o.fac&&o.fac.num} por ${money(o.monto)} quedó como no pagada.${o.pagoAnulado&&o.pagoAnulado.motivo?'\n\nMotivo: '+o.pagoAnulado.motivo:''}\n\nLe avisaremos cuando se registre el pago.${bye}`],
  pago:[`Pago del ${fd(o.fecha)} · ${bs(o.bs)}`,`${hi}Le informamos que el ${fd(o.fecha)} realizamos un pago por ${bs(o.bs)} (${money(o.usd)} a tasa BCV ${nf(o.tasa,4)})${o.banco?' desde '+o.banco:''}${o.ref?', referencia '+o.ref:''}, correspondiente a:\n\n${pagSols(o).map(x=>{const n=ndDe(x);return `• Factura ${x.fac?x.fac.num:x.id}: ${money(x.monto)} → ${bs(Math.round(x.monto*o.tasa*100)/100)}${n&&n.estado==='solicitada'?` · nota de débito por emitir: ${bs(n.bs)}`:''}`}).join('\n')}${pagSols(o).some(x=>{const n=ndDe(x);return n&&n.estado==='solicitada'})?`\n\nPor el diferencial cambiario entre la fecha de emisión y la de pago, le solicitamos emitir las notas de débito indicadas a nombre de ${S.cfg.razon}${S.cfg.rif?' (RIF '+S.cfg.rif+')':''} y cargarlas en la pestaña Pagos del portal.`:''}${o.arch?'\n\nEl comprobante está disponible en la pestaña Pagos del portal.':''}${bye}`],
  ndSolicitud:[`Factura ${o.fac} pagada · solicitud de nota de débito`,`${hi}El ${fd(o.fpag)} pagamos su factura ${o.fac} (${money(o.usd)}) a tasa BCV ${nf(o.tp,4)}. Por el diferencial con la tasa de emisión (${nf(o.te,4)} del ${fd(o.femi)}), le solicitamos emitir una nota de débito por:\n\n• Monto: ${bs(o.bs)}\n• Factura afectada: ${o.fac}\n• Cliente: ${S.cfg.razon}${S.cfg.rif?' · RIF '+S.cfg.rif:''}${bye}`],
  relDevuelta:[`Relación ${o.sem} devuelta para corregir`,`${hi}Revisamos su relación de servicios de ${o.sem} y necesitamos que la corrija antes de continuar:\n\n${o.nota||''}\n\nPor favor cargue la nueva versión en el portal.${bye}`],
  relEstado:[`Relación ${o.sem}: ${(RST[o.estado]||[o.estado])[0]}`,`${hi}Su relación de servicios de ${o.sem} está en estado «${(RST[o.estado]||[o.estado])[0]}».${o.casos&&o.casos.some(c=>c.st)?(t=>`\n\n• Casos aprobados: ${t.aprobado.n} (${money(t.aprobado.m)})\n• Pendientes: ${t.pendiente.n}\n• No aprobados: ${t.no_aprobado.n}`)(relTot(o)):''}${(tr=>tr?`\n• Tasa BCV de referencia: ${nf(tr.v,4)} del ${fd(tr.d)}`:'')(o.casos?relRate(o):null)}${o.corregida?'\n• Relación corregida: '+o.corregida:''}${o.nota?'\n\n'+o.nota:''}${bye}`],
  ndRechazo:[`Nota de débito ${o.num} rechazada · factura ${o.fac}`,`${hi}La nota de débito ${o.num} de la factura ${o.fac} no pudo ser aceptada:\n\n${o.motivo}\n\nPor favor emita la nota corregida por ${bs(o.bs)}.${bye}`]};
 const [subject,body]=M[kind];return{to:o.email||firstEmail(p),subject,body}}
/* Archivos que se adjuntan al correo (el servidor los toma del depósito privado): la relación corregida en la
   solicitud de factura y en el estado de la relación; el comprobante en el aviso de pago. */
function adjDe(kind,o){const l=[],add=(path,name)=>{if(path&&!l.some(x=>x.path===path))l.push({path,name:name||String(path).split('/').pop().replace(/^[a-z0-9]+-/,'')})};
 if(kind==='solicitud'){add(o.docSolPath,o.docSol);const r=o.rel&&S.rels.find(x=>x.id===o.rel);if(r&&r.corrPath)add(r.corrPath,r.corregida)}
 if(kind==='relEstado'||kind==='relDevuelta')add(o.corrPath,o.corregida);
 if(kind==='pago')add(o.archPath,o.arch);
 if(kind==='minuta')add(o.archPath,o.arch);
 return l}
function mailModal(kind,o){const m=mailFor(kind,o);m.cc=S.cfg.cc;const adj=adjDe(kind,o);
 modal(`<form><div class="mut small">Correo · ${esc((o._p||P(o.prov)||{}).name||o.email||'')}</div><h2 style="margin:4px 0 12px">Enviar por correo</h2>
 <label>Para<input name="to" type="email" required value="${esc(m.to)}"></label><label>Copia<input name="cc" value="${esc(m.cc)}"></label><label>Asunto<input name="subject" value="${esc(m.subject)}"></label><label>Mensaje<textarea name="body" rows="11">${esc(m.body)}</textarea></label>
 ${adj.length?`<div><b class="small">Adjuntos</b>${adj.map((a,i)=>`<label class="chk" style="margin:4px 0"><input type="checkbox" name="adj${i}" checked><span>📎 ${fileLink(a.name,a.path)}</span></label>`).join('')}</div>`:''}
 <div id="mailmsg" aria-live="polite"></div>
 <div class="foot"><button type="button" class="btn" data-act="close">Cerrar</button><button type="button" class="btn" id="mcopy">Copiar mensaje</button><button class="btn pri" type="submit" id="msend">Enviar correo</button></div></form>`,async f=>{
 const d=Object.fromEntries(new FormData(f)),msg=$('#mailmsg'),btn=$('#msend');d.adj=adj.filter((a,i)=>d['adj'+i]);adj.forEach((a,i)=>delete d['adj'+i]);btn.disabled=true;msg.innerHTML='<div class="aibox">Enviando…</div>';
 try{await fn('correo',d);if(!o._p){(o.mails=o.mails||[]).push({fecha:today(),asunto:d.subject,via:'correo'});save()}msg.innerHTML=`<div class="aibox ok">Correo enviado a ${esc(d.to)}${d.adj.length?` con ${d.adj.length} adjunto(s)`:''}.</div>`;btn.textContent='Enviado'}
 catch(err){btn.disabled=false;msg.innerHTML=`<div class="aibox warn">No se pudo enviar (${esc(err.message)}). Copia el mensaje y envíalo a ${esc(d.to)}.</div>`}});
 $('#mcopy').addEventListener('click',async()=>{const f=$('#modal form'),d=new FormData(f);try{await navigator.clipboard.writeText(`Para: ${d.get('to')}\nAsunto: ${d.get('subject')}\n\n${d.get('body')}`);(o.mails=o.mails||[]).push({fecha:today(),asunto:d.get('subject'),via:'copiado'});save();toast('Mensaje copiado')}catch(e){toast('Selecciona el texto y cópialo a mano')}});
}
const mailBtn=(kind,id,coll)=>`<button class="btn" data-act="mail" data-k="${kind}" data-id="${esc(id)}" data-c="${coll}" title="Enviar por correo">Correo</button>`;

const rateFor=d=>{const x=rateOn(d);return x?{v:r4(x.v),d,src:x.d}:null};
const relRate=r=>r.tasa&&r.tasa.v?r.tasa:null;
const rateNote=t=>t.src&&t.src!==t.d?` · tabla al ${fd(t.src)}, confírmala`:'';
const rateCell=(r,emp)=>{const t=relRate(r),tt=relTot(r),base=r.estado==='revisada'||r.casos.some(c=>c.st)?tt.aprobado.m:tt.m;return t?`<b>${nf(t.v,4)}</b><div class="mut small">BCV del ${fd(t.d)}${rateNote(t)}</div><div class="small">${bs(base*t.v)}</div>${emp?`<button class="linkbtn" data-act="rateRel" data-id="${esc(r.id)}">Editar tasa</button>`:''}`:`<span class="mut small">Se fija al enviar la corregida</span>${emp?`<br><button class="linkbtn" data-act="rateRel" data-id="${esc(r.id)}">Indicar tasa</button>`:''}`};
const rateFields=()=>{const t=rateFor(today());return `<div class="form rf"><label>Fecha de la tasa<input type="date" name="td" value="${today()}"></label><label>Tasa BCV (4 decimales)<input type="number" name="tv" step="0.0001" min="0.0001" value="${t?t.v.toFixed(4):''}"></label><p class="full small" data-tnote style="margin:-6px 0 8px"></p></div>`};
function wireRate(f){const td=f.querySelector('[name=td]'),tv=f.querySelector('[name=tv]'),nt=f.querySelector('[data-tnote]');const up=ev=>{const x=rateOn(td.value);if(ev&&ev.target===td&&x&&x.d===td.value)tv.value=r4(x.v).toFixed(4);nt.className='full small '+(x&&x.d===td.value?'mut':'p-warn');nt.textContent=x&&x.d===td.value?`Tasa BCV oficial del ${fd(td.value)} según la tabla.`:`No hay tasa del ${fd(td.value)} en la tabla${x?` (último dato ${nf(x.v,4)} del ${fd(x.d)})`:''}: escribe la oficial del día.`};td.addEventListener('change',up);up()}
const readRate=f=>{const d=f.querySelector('[name=td]').value,v=r4(f.querySelector('[name=tv]').value),x=rateOn(d);return v>0?{v,d,src:x?x.d:''}:null};
function closeRel(r){r.estado='revisada';r.frev=today();if(!r.tasa||!r.tasa.v)r.tasa=rateFor(today());const ap=r.casos.length?relTot(r).aprobado.m:(r.apManual||0);
 if(ap>0&&!S.sols.some(s=>s.rel===r.id)){const tr=relRate(r),sol={id:nextId('SF',S.sols.filter(s=>/^SF-/.test(s.id))),prov:r.prov,rel:r.id,concepto:'la relación '+r.sem,monto:ap,estado:'pendiente',fecha:today(),docSol:r.corregida||'',docSolPath:r.corrPath||'',tasa:tr?{v:tr.v,d:tr.d}:null};S.sols.push(sol);return sol}return null}
const logRel=(r,estado,nota,por)=>{(r.hist=r.hist||[]).push({fecha:today(),estado,nota:nota||'',por})};
const rateList=()=>'Últimas tasas: '+RK.slice(-6).reverse().map(d=>`${fd(d)}: <b>${nf(DATA.rates[d],4)}</b>`).join(' · ');
/* ---------- Acciones ---------- */
const A={
role(e){if(!ME||ME.rol!=='gno')return;S.role=e.dataset.v;S.tab=tabsNow()[0][0];render()},
tab(e){S.tab=e.dataset.v;close();render();window.scrollTo({top:0})},
close,
kf(e){S.kf=e.dataset.v;render()},
newPago(e){const pre=e&&e.dataset&&e.dataset.sol?S.sols.find(x=>x.id===e.dataset.sol):null,porPagar=S.sols.filter(x=>x.estado==='validada'),provs=[...new Set(porPagar.map(x=>x.prov))].map(P).sort((a,b)=>a.name.localeCompare(b.name)),lr=rateOn('9999');
 if(!provs.length){toast('No hay facturas validadas por pagar');return}
 const p0=pre?pre.prov:provs[0].id;
 modal(`<form class="form"><h2 class="full" style="margin-bottom:6px">Registrar pago</h2><p class="full small mut" style="margin:0 0 12px">Marca las facturas que cubre este pago. Por cada factura se calcula el diferencial con la tasa de emisión y, si es positivo, se le pide al proveedor la nota de débito.</p>
 <label class="full">Proveedor<select name="prov">${provs.map(p=>`<option value="${esc(p.id)}" ${p.id===p0?'selected':''}>${esc(p.name)} (${porPagar.filter(x=>x.prov===p.id).length})</option>`).join('')}</select></label>
 <div class="full" id="pfacs"></div>
 <label>Fecha de pago<input type="date" name="fp" required value="${today()}"></label><label>Tasa BCV del pago (4 decimales)<input type="number" name="tp" step="0.0001" min="0" required value="${lr?r4(lr.v).toFixed(4):''}"></label>
 <label>Banco<input name="banco" placeholder="Ej.: Banesco"></label><label>Referencia<input name="ref" placeholder="N.º de transferencia"></label>
 <label class="full">Comprobante (PDF o imagen, opcional)<input type="file" name="arch" accept=".pdf,image/*"></label><label class="full">Nota para el proveedor (opcional)<input name="nota"></label>
 <div class="full" id="ptot"></div><p class="full small mut">${lr?`Última tasa en la tabla: ${nf(lr.v,4)} del ${fd(lr.d)}. Confirma la tasa del día de pago.`:''}</p>
 <label class="chk full"><input type="checkbox" name="mail" checked><span>Preparar el correo al proveedor con el pago y las notas de débito</span></label><div class="full">${foot('Registrar pago','ok')}</div></form>`,f=>{
 const d=new FormData(f),prov=d.get('prov'),tp=r4(d.get('tp')),sel=[...f.querySelectorAll('[name=ps]:checked')].map(x=>S.sols.find(s=>s.id===x.value)).filter(Boolean);
 if(!sel.length){toast('Marca al menos una factura');return}if(!(tp>0)){toast('Indica la tasa BCV del pago');return}
 const fp=d.get('fp'),a=d.get('arch'),id=nextId('PG'),usd=Math.round(sel.reduce((t,x)=>t+x.monto,0)*100)/100;
 const g={id,prov,fecha:fp,tasa:tp,banco:d.get('banco').trim(),ref:d.get('ref').trim(),nota:d.get('nota').trim(),sols:sel.map(x=>x.id),usd,bs:Math.round(sel.reduce((t,x)=>t+Math.round(x.monto*tp*100)/100,0)*100)/100,...(fileOK(a)?{arch:a.name,archPath:UP.arch||''}:{}),freg:today()};
 let nnd=0;sel.forEach(s=>{const te=teDe(s),dif=Math.round(s.monto*(tp-te)*100)/100;s.estado='pagada';s.pago={fecha:fp,tasa:tp,id,ref:g.ref};
  const prev=ndDe(s);if(prev&&!['solicitada','rechazada'].includes(prev.estado))return;
  if(dif>0){const nd={id:prev?prev.id:'ND-'+s.fac.num,prov:s.prov,fac:s.fac.num,usd:s.monto,femi:s.fac.fecha,te,fpag:fp,tp,bs:dif,estado:'solicitada',num:'',ctrl:'',frec:'',pago:id};if(prev)Object.assign(prev,nd);else S.nds.push(nd);nnd++}else if(prev&&prev.estado==='solicitada')S.nds.splice(S.nds.indexOf(prev),1)});
 S.pags.push(g);render();if(d.get('mail'))mailModal('pago',g);else{close();toast(`Pago registrado: ${bs(g.bs)}${nnd?` · ${nnd} nota${nnd>1?'s':''} de débito solicitada${nnd>1?'s':''}`:''}`)}},true);
 const f=$('#modal form'),q=n=>f.querySelector(`[name=${n}]`);
 const lista=()=>{const pr=q('prov').value;f.dataset.prov=pr;const l=porPagar.filter(x=>x.prov===pr);$('#pfacs').innerHTML=`<p class="small" style="margin:0 0 6px"><b>Facturas validadas por pagar</b></p>${l.map(x=>`<label class="chk"><input type="checkbox" name="ps" value="${esc(x.id)}" ${!pre||x.id===pre.id?'checked':''}><span>Factura ${esc(x.fac?x.fac.num:x.id)} · ${money(x.monto)} · emitida ${x.fac?fd(x.fac.fecha):''} a ${nf(teDe(x),4)}${isG(x)?' · '+esc(gTxt(x)):x.rel?' · Rel. '+esc(x.rel):''}</span></label>`).join('')}`;tot()};
 const tot=()=>{const tp=r4(q('tp').value),sel=[...f.querySelectorAll('[name=ps]:checked')].map(x=>S.sols.find(s=>s.id===x.value));const usd=sel.reduce((t,x)=>t+x.monto,0),b=sel.reduce((t,x)=>t+Math.round(x.monto*tp*100)/100,0),dif=sel.reduce((t,x)=>{const v=Math.round(x.monto*(tp-teDe(x))*100)/100;return t+(v>0?v:0)},0);
  $('#ptot').innerHTML=sel.length?`<div class="aibox ok"><b>Total a pagar: ${bs(b)}</b> · ${money(usd)} × ${nf(tp,4)}${dif>0?`<br>Notas de débito a solicitar: ${bs(dif)}`:'<br>Sin diferencial cambiario'}</div>`:''};
 q('prov').addEventListener('change',lista);f.addEventListener('input',tot);f.addEventListener('change',e=>{if(e.target.name==='ps')tot()});lista()},
valPendXls(){valPendExcel()},
valVerAp(){valVerAprobados()},
valVerPend(){valVerPendientes()},
valTodas(){const cb=[...document.querySelectorAll('[data-vrel]')],all=cb.every(c=>c.checked);cb.forEach(c=>c.checked=!all);S.valSel=cb.filter(c=>c.checked).map(c=>c.value)},
valPasar(){pasarAlValidador([...document.querySelectorAll('[data-vrel]:checked')].map(c=>c.value))},
valDrvTodas(){const cb=[...document.querySelectorAll('[data-vdrel]:not(:disabled)')],all=cb.every(c=>c.checked);cb.forEach(c=>c.checked=!all);S.valDrvSel=cb.filter(c=>c.checked).map(c=>c.value)},
valDrvPasar(){pasarAlValidador([...document.querySelectorAll('[data-vdrel]:checked')].map(c=>c.value),true)},
cobEdAbrir(){cobEdAbrir()},
cobEdCerrar(){S.cobEd=null;render()},
cobEdGuardar(){const p=P(S.prov),ed=S.cobEd;if(!ed)return;const f=dmyHoy(),cp={};
 for(const e of ed.sel){const r={};for(const [k,v] of Object.entries(ed.r[e]||{}))if(v&&(v[0]||v[1]||v[2]||v[3]))r[k]=v.map(x=>String(x||'').trim());cp[e]={f,r}}
 const antes=p.cobP||{};const base=(p.cob||[]).filter(x=>x.src!=='portal'&&!cp[x.estado]);
 p.cob=[...base,...Object.entries(cp).map(([e,x])=>cobDesdePortal(e,x,PARR[e]))].sort((a,b)=>a.estado.localeCompare(b.estado,'es'));
 if(Object.keys(cp).length)p.cobP=cp;else delete p.cobP;if(!p.cob.length)delete p.cob;
 const quitados=Object.keys(antes).filter(e=>!cp[e]).length;S.cobEd=null;save();render();
 const {t,c}=cobTot(p);toast(`Planilla guardada: ${c} de ${t} parroquias llenadas.${quitados?' Quitaste '+quitados+' estado(s).':''}`)},
valEnviar(e){const r=S.rels.find(x=>x.id===e.dataset.id);if(!r)return;r.valEnv=today();delete r.valPas;save();render();toast('Enviada al validador: la verás en la pestaña Validador, en «Enviadas desde Relaciones».')},
valEnvQuitar(e){const r=S.rels.find(x=>x.id===e.dataset.id);if(!r)return;delete r.valEnv;delete r.valPas;save();const v=$('#valenv');if(v)v.innerHTML=valEnvHTML();else render()},
valEnvTodas(){const cb=[...document.querySelectorAll('[data-venv]')],all=cb.every(c=>c.checked);cb.forEach(c=>c.checked=!all)},
async valEnvPasar(){const ids=[...document.querySelectorAll('[data-venv]:checked')].map(c=>c.value);if(!ids.length){toast('Marca al menos una relación');return}
 await pasarAlValidador(ids,false,'#valenvmsg');ids.forEach(id=>{const r=S.rels.find(x=>x.id===id);if(r)r.valPas=today()});save();const v=$('#valenvlist');if(v)v.innerHTML=valEnvLista()},
valRel(e){S.valPend=[e.dataset.id];S.tab='val';const fr=$('#valframe');if(fr&&VALPATH){pasarAlValidador(S.valPend);S.valPend=null;return}render()},
valFull(){const b=$('#valbox');if(!b)return;const on=!b.classList.contains('vfull');b.classList.toggle('vfull',on);document.body.style.overflow=on?'hidden':'';
 let x=$('#valfullx');if(on&&!x){x=document.createElement('button');x.id='valfullx';x.className='btn pri';x.textContent='✕ Salir de pantalla completa';x.dataset.act='valFull';b.prepend(x)}else if(!on&&x)x.remove()},
valWin(){if(!VALHTML){toast('El validador aún no ha cargado');return}const u=URL.createObjectURL(new Blob([valDoc(VALHTML)],{type:'text/html'}));window.open(u,'_blank');setTimeout(()=>URL.revokeObjectURL(u),60000)},
mailPago(e){mailModal('pago',S.pags.find(g=>g.id===e.dataset.id))},
borrar(e){if(S.role!=='emp')return;const k=e.dataset.k,g=e.dataset.g,lista=g?S[k].filter(x=>x.grupo===g):S[k].filter(x=>x.id===e.dataset.id);if(!lista.length)return;const o=lista[0];
 let que='',aviso='',bloqueo='';
 if(k==='sols'){que=`la solicitud ${o.id} de ${P(o.prov).name} (${isG(o)?gTxt(o):o.caso?'caso':o.rel?'relación '+o.rel:'factura'} · ${money(o.monto)})`;
  if(o.estado==='pagada')bloqueo='Está pagada: primero márcala como no pagada.';
  else if(o.fac&&S.nds.some(n=>n.prov===o.prov&&n.fac===o.fac.num&&n.estado!=='solicitada'))bloqueo='Ya tiene una nota de débito emitida por el proveedor.';
  if(o.fac)aviso='Se eliminará también la factura que el proveedor cargó para esta solicitud.';
  if(o.rel)aviso+=(aviso?' ':'')+'La relación no se borra: podrás crear la solicitud de nuevo desde ella.'}
 else if(k==='mins'){que=g?`la minuta «${o.titulo}» para los ${lista.length} proveedores (${o.alcance||'varios'})`:`la minuta «${o.titulo}» de ${P(o.prov).name}`;const c=lista.filter(x=>x.conforme).length;if(c)aviso=`${c} proveedor${c>1?'es ya la confirmaron':' ya la confirmó'}; su confirmación también se borrará.`}
 else if(k==='pags'){const l=pagSols(o),nds=l.map(ndDe).filter(Boolean);que=`el pago ${o.id} del ${fd(o.fecha)} a ${P(o.prov).name} (${bs(o.bs)})`;if(nds.some(n=>!['solicitada','rechazada'].includes(n.estado)))bloqueo='El proveedor ya emitió una nota de débito por este pago.';else aviso=`Las ${l.length} factura${l.length>1?'s':''} vuelven a «lista por pagar»${nds.length?' y se anulan las notas de débito solicitadas':''}.`}
 else if(k==='rels'){que=`la relación ${o.sem||o.id} de ${P(o.prov).name}`;const sol=S.sols.find(x=>x.rel===o.id);if(sol)bloqueo=`Ya tiene la solicitud de factura ${sol.id}: elimina primero la solicitud en Facturas y pagos${sol.estado==='pagada'?' (está pagada: márcala antes como no pagada)':''}.`;else aviso='Se eliminará con sus casos, la relación corregida y su historial.'}
 else if(k==='cas'){que=`el caso ${o.caso} de ${P(o.prov).name}`;if(S.sols.some(x=>x.caso===o.id))bloqueo='Ya tiene solicitud de factura: elimina primero la solicitud.'}
 modal(`<form><h2 style="margin-bottom:8px">Eliminar</h2><p>¿Seguro que quieres eliminar ${esc(que)}?</p>${bloqueo?`<div class="why"><b>No se puede eliminar:</b> ${esc(bloqueo)}</div>`:''}${aviso&&!bloqueo?`<div class="aibox warn">${esc(aviso)}</div>`:''}
 <p class="small mut">${bloqueo?'':'Esta acción no se puede deshacer.'}</p><div class="foot"><button type="button" class="btn" data-act="close">${bloqueo?'Cerrar':'Cancelar'}</button>${bloqueo?'':'<button class="btn bad" type="submit">Eliminar</button>'}</div></form>`,()=>{
  if(bloqueo)return;if(k==='pags')lista.forEach(g=>pagSols(g).forEach(x=>{const n=ndDe(x);if(n&&['solicitada','rechazada'].includes(n.estado))S.nds.splice(S.nds.indexOf(n),1);x.estado='validada';delete x.pago}));if(k==='sols')lista.forEach(x=>{S.nds=S.nds.filter(n=>!(x.fac&&n.prov===x.prov&&n.fac===x.fac.num&&n.estado==='solicitada'))});
  const ids=new Set(lista.map(x=>x.id));S[k]=S[k].filter(x=>!ids.has(x.id));close();render();toast(g?`Minuta eliminada para ${lista.length} proveedores`:'Eliminado')})},
ffil(e){S.ff=e.dataset.v;render()},
certPrint(e){certVer(P(S.role==='prov'?S.prov:e.dataset.id),e.dataset.per)},
verEvalMes(e){const p=P(e.dataset.id),ev=(p.evals||[]).find(x=>x.per===e.dataset.per)||last(p);
 modal(`<div class="mut small">${esc(p.id)} · ${claseTag(ev.tipo||p.clase)}</div><h2 style="margin:6px 0 14px">${esc(p.name)}</h2>${evalDetail(p,ev,true)}<div class="foot"><button type="button" class="btn" data-act="close">Cerrar</button></div>`,null,true)},
ndFe(e){const f=S.ndF||{};S.ndF={...f,e:f.e===e.dataset.v?'':e.dataset.v};render()},
ndFpl(e){S.ndF={pl:e.dataset.v,e:e.dataset.e};render();setTimeout(()=>{const t=$('#view table.stack');if(t)t.scrollIntoView({behavior:'smooth',block:'start'})},50)},
ndLimpiar(){S.ndF={};render()},
expLimpiar(){S.expQ='';S.expCat='';S.expProv='';render()},relLimpiar(){S.relProv='';S.relEst='';render()},facProvLimpiar(){S.facProv='';if(S.fhf)S.fhf.p='';render()},
susR(e){const f=S.susF||{};S.susF={...f,r:f.r===e.dataset.v?'':e.dataset.v};render()},
susC(e){const f=S.susF||{};S.susF={...f,c:f.c===e.dataset.v?'':e.dataset.v};render()},
susLimpiar(){S.susF={};render()},
susAviso(e){const x=susEval(P(e.dataset.id));mailModal('riesgo',{prov:x.p.id,motivos:x.mot.map(m=>'• '+m.t).join('\n'),rec:x.rec})},
susXls(){(async()=>{try{await loadXLSX();const l=susLista(),cols=['Proveedor','Categoría','Recomendación','Último mes evaluado','Nota','Expediente %','Vencidos','Faltantes','Parroquias llenadas','Parroquias totales','Motivos','Correo'];
 const rows=l.map(x=>[x.p.name,catTxt(x.p),x.rec==='suspender'?'Suspender':'En observación',x.ult?x.ult.per:'',x.ult?+x.ult.nota:'',x.st.has?x.st.pct:'',x.st.vencido||0,x.st.faltante||0,x.aph?x.ct.c:'',x.aph?x.ct.t:'',x.mot.map(m=>m.t).join(' · '),firstEmail(x.p)]);
 const ws=XLSX.utils.aoa_to_sheet([cols,...rows]);ws['!cols']=cols.map(c=>({wch:/Proveedor|Motivos/.test(c)?44:14}));const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Para suspender');XLSX.writeFile(wb,`proveedores_para_suspender_${today()}.xlsx`)}catch(err){toast('No se pudo crear el Excel: '+(err.message||err))}})()},
planTasaBcv(){if(!PLAN||!RK.length)return;PLAN.tasa=r4(DATA.rates[RK[RK.length-1]]);plGuardarYa();$('#planbox').innerHTML=planHTML()},planXls(){plXls().catch(e=>toast('No se pudo crear el Excel: '+(e.message||e)))},planNd(){plNd()},planMail(){plMail()},
claXls(){(async()=>{try{await loadXLSX();const l=claFiltrada(),cols=['Puesto','Código','Proveedor','Estado','Tipo','Nota','Nota mes anterior','Variación',...CLA_AREAS.map(x=>x[0]),'Bono'];
 const rows=l.map(({p,e,r,ant,tipo})=>{const b=(e.areas||[]).find(a=>/^Bono/.test(a.a));return[r?r[0]:'',p.id,p.name,p.estado||'',tipo,e.nota,ant==null?'':ant,ant==null?'':Math.round((e.nota-ant)*10)/10,...CLA_AREAS.map(([a])=>claArea(e,a)??''),b?b.n:'']});
 const ws=XLSX.utils.aoa_to_sheet([cols,...rows]);ws['!cols']=cols.map(c=>({wch:c==='Proveedor'?36:14}));const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Clasificación');XLSX.writeFile(wb,`clasificacion_${claOrd(S.clm)}_${today()}.xlsx`)}catch(e){toast('No se pudo generar el Excel: '+(e.message||e))}})()},
verCob(e){const p=P(e.dataset.id),l=p.cob||[];
 modal(`<div class="mut small">${esc(p.id)} · ${esc(cobTxt(p))}</div><h2 style="margin:6px 0 12px">Zonas de cobertura · ${esc(p.name)}</h2>
 ${cobDetail(p)}
 <div class="foot"><button type="button" class="btn" data-act="close">Cerrar</button></div>`,null,true)},
newCaso(e){const rep=e&&e.dataset&&e.dataset.id?S.cas.find(x=>x.id===e.dataset.id):null,c=rep||{},dv=!!(rep&&rep.drive),ab=dv&&rep.estado==='abierto';
 modal(`<form class="form"><h2 class="full" style="margin-bottom:6px">${ab?'Completar caso '+esc(rep.caso):rep?'Corregir caso '+esc(rep.caso):'Cargar caso'}</h2>${rep&&rep.obs?`<div class="full why"><b>Qué corregir:</b> ${esc(rep.obs)}</div>`:''}${dv?`<p class="full small mut" style="margin:0 0 8px">El expediente de coordinación (informe inicial y demás documentos de la carpeta del caso) ya está incluido. Indica el monto y agrega tus soportes.</p>`:''}
 <label>N.º de caso<input name="caso" required value="${esc(c.caso||'')}" ${dv?'readonly':''}></label><label>Fecha de la atención<input type="date" name="fecha" required value="${c.fecha||today()}"></label>
 <label>Servicio<select name="servicio">${['Atención de urgencia','Hospitalización','Laboratorio','Imagenología','Cirugía','Consulta','Otro'].map(x=>`<option ${c.servicio===x?'selected':''}>${x}</option>`).join('')}</select></label>
 <label>Monto (USD)<input type="number" name="monto" step="0.01" min="0.01" required value="${c.monto||''}"></label>
 <label class="full">Ciudad<input name="ciudad" value="${esc(c.ciudad||'')}"></label>
 <h3 class="full" style="margin:8px 0 4px">Expediente del caso</h3><p class="full small mut" style="margin:0 0 8px">${dv?'Opcional: agrega soportes que no estén en la carpeta del caso.':'Sube al menos el informe médico.'} ${rep&&!ab?'Los documentos que ya cargaste se conservan; agrega los que falten o estén corregidos.':''}</p>
 ${KDOCS.map((t,i)=>`<label>${t}${i===0&&!rep?' *':''}<input type="file" name="d${i}" accept=".pdf,image/*" ${i===0&&!rep?'required':''}></label>`).join('')}
 <label class="full">Comentario (opcional)<input name="com" value=""></label><div class="full">${foot(rep?'Reenviar caso':'Enviar caso')}</div></form>`,f=>{
 const d=new FormData(f),docs=KDOCS.map((t,i)=>{const fl=d.get('d'+i);return fileOK(fl)?{tipo:t,name:fl.name,path:UP['d'+i]||''}:null}).filter(Boolean);
 const base={caso:d.get('caso').trim(),fecha:d.get('fecha'),servicio:d.get('servicio'),monto:+(+d.get('monto')).toFixed(2),ciudad:d.get('ciudad').trim(),com:d.get('com').trim(),fcarga:today(),estado:'recibido',obs:''};
 if(rep){if(dv)base.caso=rep.caso;Object.assign(rep,base,{docs:[...(rep.docs||[]),...docs]});close();render();toast(ab?'Caso enviado a revisión':'Caso reenviado');return}
 const id=nextId('CA');S.cas.push({id,prov:S.prov,...base,docs});close();render();toast(`Caso ${base.caso} enviado`)})},
revCaso(e){const c=S.cas.find(x=>x.id===e.dataset.id),p=P(c.prov),ver=e.dataset.ver==='1'||!['recibido','revision'].includes(c.estado);
 if(!ver&&c.estado==='recibido'){c.estado='revision';render()}
 modal(`<form><div class="mut small">${esc(c.id)} · ${esc(p.name)}</div><h2 style="margin:4px 0 8px">Caso ${esc(c.caso)} · ${esc(c.servicio)}</h2>
 <p class="small" style="margin:0 0 8px">Atención del ${fd(c.fecha)}${c.ciudad?' · '+esc(c.ciudad):''} · ${c.monto==null?'<span class="mut">monto por definir: indícalo al aprobar</span>':`monto solicitado <b>${money(c.monto)}</b>`}${c.com?' · '+esc(c.com):''}</p>
 ${c.drive?`<div style="display:grid;gap:8px">${casoDrive(c)}</div>`:''}
 ${(c.docs||[]).length||!c.drive?`<h3 style="margin:8px 0 4px">Documentos</h3><ul class="ul">${docList(c)}</ul>`:''}
 ${ver?`<p style="margin-top:12px">Estado: ${pill(...KST[c.estado])}${c.obs?' · '+esc(c.obs):''}</p><div class="foot"><button type="button" class="btn" data-act="close">Cerrar</button></div>`:`
 <label style="margin-top:12px">Resultado<select name="st"><option value="aprobado">Aprobar</option><option value="devuelto">Devolver para corregir</option><option value="no_aprobado">No aprobar</option></select></label>
 <label id="kap">Monto aprobado (USD)<input type="number" name="ap" step="0.01" min="0" value="${c.monto==null?'':c.monto}"${c.drive&&c.drive.protocolo?` placeholder="Según baremo: ${esc(c.drive.protocolo)}"`:''}></label>
 <label>Observación para el proveedor<textarea name="obs" rows="2" placeholder="Obligatoria si se devuelve o no se aprueba"></textarea></label>
 <label class="chk"><input type="checkbox" name="mail" checked><span>Preparar el correo al proveedor</span></label>${foot('Guardar revisión','ok')}`}</form>`,ver?null:f=>{
 const d=new FormData(f),st=d.get('st'),obs=d.get('obs').trim();if(st!=='aprobado'&&!obs){f.querySelector('[name=obs]').focus();toast('Escribe la observación para el proveedor');return}
 c.estado=st;c.obs=obs;c.frev=today();let sol=null;
 if(st==='aprobado'){c.aprobado=+(+d.get('ap')).toFixed(2);if(!(c.aprobado>0)){toast('Indica el monto aprobado');return}
  if(!S.sols.some(s=>s.caso===c.id)){const t=rateFor(today());sol={id:nextId('SF'),prov:c.prov,caso:c.id,rel:'',concepto:`el caso ${c.caso} (${c.servicio}, ${fd(c.fecha)})`,monto:c.aprobado,estado:'pendiente',fecha:today(),tasa:t};S.sols.push(sol)}}
 render();if(d.get('mail'))mailModal(sol?'solicitud':'casoEstado',sol||c);else{close();toast(sol?`Caso aprobado. Solicitud ${sol.id} creada`:'Revisión guardada')}},true);
 if(!ver){const f=$('#modal form'),sy=()=>{$('#kap').hidden=f.querySelector('[name=st]').value!=='aprobado'};f.addEventListener('change',sy);sy()}},
editMin(e){const gid=e&&e.dataset&&e.dataset.g,grupo=gid?S.mins.filter(x=>x.grupo===gid):null,m0=grupo?grupo[0]:e&&e.dataset&&e.dataset.id?S.mins.find(x=>x.id===e.dataset.id):null,m=m0||{acuerdos:[]};
 const all=[...S.provs].sort((a,b)=>a.name.localeCompare(b.name)),nRU=all.filter(tieneRU).length,nAPH=all.filter(tieneAPH).length;
 const row=(a,i)=>`<div class="form ac" style="grid-template-columns:minmax(0,3fr) minmax(0,1fr) minmax(0,1fr) auto;gap:8px;align-items:end"><label>Acuerdo<input name="at${i}" value="${esc(a.texto||'')}"></label><label>Responsable<select name="ar${i}"><option ${a.resp==='Proveedor'?'selected':''}>Proveedor</option><option ${a.resp==='Grupo Nueve Once'?'selected':''}>Grupo Nueve Once</option></select></label><label>Fecha límite<input type="date" name="af${i}" value="${a.fecha||''}"></label><label class="chk" style="margin-bottom:12px"><input type="checkbox" name="ac${i}" ${a.estado==='cumplido'?'checked':''}><span>Cumplido</span></label></div>`;
 modal(`<form class="form"><h2 class="full" style="margin-bottom:12px">${m0?'Editar minuta':'Nueva minuta'}</h2>
 <label class="full">Enviar a<select name="prov" ${m0?'disabled':''}>${grupo?`<option value="*grupo">${esc(m.alcance||'Varios proveedores')} (${grupo.length})</option>`:`<optgroup label="Varios a la vez"><option value="*todos">Todos los proveedores (${all.length})</option>${nAPH&&nRU?`<option value="*aph">Todos APH (${nAPH})</option>`:''}${nRU?`<option value="*ru">Toda la red de urgencias (${nRU})</option>`:''}</optgroup><optgroup label="Un proveedor">${all.map(p=>`<option value="${esc(p.id)}" ${p.id===m.prov?'selected':''}>${esc(p.name)}</option>`).join('')}</optgroup>`}</select></label>
 <label>Fecha de la reunión<input type="date" name="fecha" required value="${m.fecha||today()}"></label><label>Título<input name="titulo" required value="${esc(m.titulo||'')}" placeholder="Ej.: Reunión de seguimiento de noviembre"></label>
 <label class="full">Participantes<input name="part" value="${esc(m.participantes||'')}"></label>
 <label class="full">Resumen<textarea name="res" rows="3">${esc(m.resumen||'')}</textarea></label>
 <div class="full" id="acus">${[...(m.acuerdos||[]),{},{}].map(row).join('')}</div>
 <label class="full">Documento de la minuta firmada (opcional)<input type="file" name="arch" accept=".pdf,image/*"></label>
 <label class="chk full"><input type="checkbox" name="mail" checked><span>Preparar el correo ${grupo?'a todos':'al proveedor'}</span></label><div class="full">${foot(m0?'Guardar cambios':'Publicar minuta')}</div></form>`,f=>{
 const d=new FormData(f),acuerdos=[];let i=0;while(f.querySelector(`[name=at${i}]`)){const t=d.get('at'+i).trim();if(t)acuerdos.push({texto:t,resp:d.get('ar'+i),fecha:d.get('af'+i)||'',estado:d.get('ac'+i)?'cumplido':'pendiente'});i++}
 const a=d.get('arch'),base={fecha:d.get('fecha'),titulo:d.get('titulo').trim(),participantes:d.get('part').trim(),resumen:d.get('res').trim(),acuerdos,...(fileOK(a)?{arch:a.name,archPath:UP.arch||''}:{})};
 if(grupo){grupo.forEach(x=>Object.assign(x,structuredClone(base)));render();if(d.get('mail'))mailBulk(grupo);else{close();toast('Minuta actualizada para '+grupo.length+' proveedores')}return}
 const dest=d.get('prov');if(dest&&dest.startsWith('*')){const sel=dest==='*ru'?all.filter(tieneRU):dest==='*aph'?all.filter(tieneAPH):all,g=nextId('MG'),alcance={'*todos':'Todos los proveedores','*aph':'Todos APH','*ru':'Red de urgencias'}[dest];
  const lista=sel.map(p=>({id:nextId('MI'),prov:p.id,grupo:g,alcance,...structuredClone(base),conforme:null,fpub:today()}));S.mins.push(...lista);render();if(d.get('mail'))mailBulk(lista);else{close();toast(`Minuta publicada para ${lista.length} proveedores`)}return}
 let mm=m0;if(m0)Object.assign(m0,base);else{mm={id:nextId('MI'),prov:dest,...base,conforme:null,fpub:today()};S.mins.push(mm)}
 render();if(d.get('mail'))mailModal('minuta',mm);else{close();toast(m0?'Minuta actualizada':'Minuta publicada')}},true);
 const f=$('#modal form');if(!m0){const ps=f.querySelector('[name=prov]');f.dataset.prov=ps.value;ps.addEventListener('change',()=>f.dataset.prov=ps.value)}else f.dataset.prov=m0.prov},
mailMin(e){mailBulk(S.mins.filter(x=>x.grupo===e.dataset.g))},
okMin(e){const m=S.mins.find(x=>x.id===e.dataset.id);modal(`<form><h2 style="margin-bottom:8px">Confirmar lectura</h2><p>${esc(m.titulo)} · ${fd(m.fecha)}</p><label>Comentario (opcional)<textarea name="c" rows="3"></textarea></label>${foot('Confirmo que leí la minuta','ok')}</form>`,f=>{m.conforme={fecha:today(),comentario:new FormData(f).get('c').trim()};close();render();toast('Lectura confirmada')})},
newProv(){const n=Math.max(0,...S.provs.map(p=>+(String(p.id).split('-')[1])||0))+1,id='PROV-'+String(n).padStart(3,'0');
 const EST=['Amazonas','Anzoátegui','Apure','Aragua','Barinas','Bolívar','Carabobo','Cojedes','Delta Amacuro','Distrito Capital','Falcón','Guárico','La Guaira','Lara','Mérida','Miranda','Monagas','Nueva Esparta','Portuguesa','Sucre','Táchira','Trujillo','Yaracuy','Zulia'];
 modal(`<form class="form" id="npform"><h2 class="full" style="margin-bottom:4px">Nuevo proveedor</h2><p class="full small mut" style="margin:0 0 12px">Se crea como ${id}. Elige si es APH, Red de urgencias o los dos: el expediente y las pestañas que verá se ajustan solos.</p>
 <label class="full">Categoría<select name="cat" id="npcat"><option value="APH">APH (atención prehospitalaria)</option><option value="RED URGENCIAS">Red de urgencias (clínica)</option><option value="MULTIPLE">Múltiple (APH y Red de urgencias)</option></select></label>
 <label class="full">Razón social<input name="name" required autocomplete="off"></label><label>RIF<input name="rif" placeholder="J-00000000-0" autocomplete="off"></label><label>Estatus<select name="status"><option>ACTIVO</option><option>EN PROCESO</option></select></label>
 <div class="full small" id="npdup" aria-live="polite"></div>
 <label>Estado<select name="estado" required><option value="">Elegir…</option>${EST.map(e=>`<option>${e}</option>`).join('')}</select></label><label>Ciudad<input name="ciudad" required></label>
 <label class="full">Dirección<input name="direccion"></label>
 <label>Persona de contacto<input name="contacto"></label><label>Teléfono<input name="tel"></label>
 <label class="full">Correo (si son varios, sepáralos con coma)<input name="email" type="text" required placeholder="correo@empresa.com"></label>
 <label>Horario<input name="horario" value="24 HORAS"></label>
 <label data-np="aph">Tipo<select name="clase"><option value="">Sin tipo</option><option>A</option><option>B</option><option>C</option></select></label>
 <label data-np="aph" class="chk"><input type="checkbox" name="amb" checked> Tiene ambulancias propias (pide documentos de flota)</label>
 <label data-np="aph" class="chk"><input type="checkbox" name="sede" checked> Tiene sede física (pide permiso sanitario de sede)</label>
 <label data-np="ru">Tipo de centro<input name="tipoCentro" placeholder="Clínica, policlínica, hospital…"></label>
 <label data-np="ru">Contrato firmado<select name="contrato"><option value="">Sin indicar</option><option>SI</option><option>NO</option></select></label>
 <label class="full chk"><input type="checkbox" name="acceso" checked> Crear ahora su acceso al portal (con el primer correo)</label>
 <div class="full">${foot('Crear proveedor')}</div></form>`,f=>{const d=Object.fromEntries(new FormData(f)),nm=d.name.trim().toUpperCase(),dig=t=>String(t||'').replace(/\W/g,'').toUpperCase();
  const dup=S.provs.find(p=>(d.rif&&dig(p.rif)&&dig(p.rif)===dig(d.rif))||valN(p.name)===valN(nm));if(dup&&!f.dataset.ok){f.dataset.ok='1';$('#npdup').innerHTML=`<div class="aibox warn">Ya existe <b>${esc(dup.name)}</b> (${esc(dup.id)}${dup.rif?' · '+esc(dup.rif):''}). Si de verdad es otro proveedor, pulsa «Crear proveedor» de nuevo.</div>`;return}
  const ru=d.cat==='RED URGENCIAS',p={id,name:nm,rif:d.rif.trim().toUpperCase(),cat:d.cat,status:d.status,estado:d.estado,ciudad:d.ciudad.trim(),direccion:d.direccion.trim(),contacto:d.contacto.trim(),tel:d.tel.trim(),email:d.email.trim(),horario:d.horario.trim(),clase:ru?'':d.clase,claseExcel:ru?'':d.clase,evals:[],sem:[],serv:'',origen:'Portal ('+fd(today())+')'};
  if(!ru){p.amb=!!d.amb;p.sede=!!d.sede}if(d.cat!=='APH'){if(d.tipoCentro)p.tipoCentro=d.tipoCentro.trim();if(d.contrato)p.contrato=d.contrato}
  S.provs.push(p);save();close();render();toast(`Proveedor ${id} creado`);if(d.acceso&&firstEmail(p))setTimeout(()=>A.accNew({dataset:{prov:id}}),300)});
 const sync=()=>{const c=$('#npcat').value;document.querySelectorAll('#npform [data-np]').forEach(el=>{const show=el.dataset.np==='aph'?c!=='RED URGENCIAS':c!=='APH';el.style.display=show?'':'none'})};$('#npcat').addEventListener('change',sync);sync()},
open(e){const w=window.open('','_blank');SB.storage.from('documentos').createSignedUrl(e.dataset.path,600).then(({data,error})=>{if(error||!data){if(w)w.close();toast('No se pudo abrir el archivo');return}if(w)w.location=data.signedUrl;else location.href=data.signedUrl})},
logout(){SB.auth.signOut()},
myPass(){modal(`<form><h2 style="margin-bottom:12px">Cambiar mi contraseña</h2><label>Nueva contraseña (mínimo 8 caracteres)<input type="password" name="p1" minlength="8" required autocomplete="new-password"></label><label>Repítela<input type="password" name="p2" minlength="8" required autocomplete="new-password"></label>${foot('Guardar')}</form>`,async f=>{const d=new FormData(f);if(d.get('p1')!==d.get('p2')){toast('Las contraseñas no coinciden');return}const {error}=await SB.auth.updateUser({password:d.get('p1')});if(error){toast(error.message);return}close();toast('Contraseña actualizada')})},
accRefresh(){loadUsers()},
accNew(e){const pid=e.dataset.prov||'',p=pid?P(pid):null,pw=genPass();
 modal(`<form class="form"><h2 class="full" style="margin-bottom:6px">Crear acceso</h2><p class="full small mut" style="margin:0 0 14px">La persona entra con su correo y esta contraseña temporal, y puede cambiarla al entrar.</p>
 <label class="full">Tipo de acceso<select name="rol"><option value="proveedor" ${p?'selected':''}>Proveedor</option><option value="gno" ${p?'':''}>Equipo interno</option></select></label>
 <label class="full" id="accprov">Proveedor<select name="prov_id">${[...S.provs].sort((a,b)=>a.name.localeCompare(b.name)).map(x=>`<option value="${esc(x.id)}" ${x.id===pid?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
 <label>Correo<input type="email" name="email" required value="${esc(p?firstEmail(p):'')}"></label><label>Nombre (opcional)<input name="nombre" value="${esc(p?p.contacto:'')}"></label>
 <label class="full">Contraseña temporal<input name="password" required minlength="8" value="${esc(pw)}"></label>
 <label class="chk full"><input type="checkbox" name="mail" checked><span>Preparar el correo con el acceso</span></label><div class="full">${foot('Crear acceso')}</div></form>`,async f=>{
 const d=Object.fromEntries(new FormData(f));try{await fn('usuarios',{accion:'crear',...d,prov_id:d.rol==='proveedor'?d.prov_id:null});toast('Acceso creado');loadUsers();
  if(d.mail){const pp=P(d.prov_id)||{id:'',name:'',contacto:d.nombre,email:d.email};mailModal('acceso',{prov:d.rol==='proveedor'?d.prov_id:'',email:d.email,password:d.password,nombre:d.nombre,_p:pp})}else close()}catch(err){toast(err.message)}});
 const f=$('#modal form'),sy=()=>{$('#accprov').hidden=f.querySelector('[name=rol]').value!=='proveedor'};f.querySelector('[name=rol]').addEventListener('change',sy);f.querySelector('[name=prov_id]').addEventListener('change',ev=>{const x=P(ev.target.value);f.querySelector('[name=email]').value=firstEmail(x);f.querySelector('[name=nombre]').value=x.contacto||''});sy()},
accPass(e){const u=USERS.find(x=>x.user_id===e.dataset.id),pw=genPass();modal(`<form><h2 style="margin-bottom:6px">Nueva contraseña</h2><p class="small mut" style="margin:0 0 12px">${esc(u.email)}</p><label>Contraseña temporal<input name="password" required minlength="8" value="${esc(pw)}"></label><label class="chk"><input type="checkbox" name="mail" checked><span>Preparar el correo con la nueva contraseña</span></label>${foot('Cambiar contraseña')}</form>`,async f=>{const d=Object.fromEntries(new FormData(f));try{await fn('usuarios',{accion:'clave',user_id:u.user_id,password:d.password});toast('Contraseña cambiada');if(d.mail)mailModal('acceso',{prov:u.prov_id||'',email:u.email,password:d.password,nombre:u.nombre,_p:P(u.prov_id)||{contacto:u.nombre,email:u.email}});else close()}catch(err){toast(err.message)}})},
accBan(e){const u=USERS.find(x=>x.user_id===e.dataset.id),ban=!u.bloqueado;fn('usuarios',{accion:ban?'bloquear':'activar',user_id:u.user_id}).then(()=>{toast(ban?'Acceso bloqueado':'Acceso activado');loadUsers()}).catch(err=>toast(err.message))},
addRate(){const f=$('#modal form'),d=f.querySelector('[name=rd]').value,v=r4(f.querySelector('[name=rv]').value);if(!d||!(v>0)){toast('Indica fecha y tasa');return}DATA.rates[d]=v;RK=Object.keys(DATA.rates).sort();save();$('#ratelist').innerHTML=rateList();toast(`Tasa del ${fd(d)} guardada`)},
incF(e){S.incF=e.dataset.v;render()},
expF(e){S.expF=e.dataset.v;render()},
newRel(e){let parsed=null;const rep=e&&e.dataset&&e.dataset.id?S.rels.find(x=>x.id===e.dataset.id):null;
 modal(`<form class="form"><h2 class="full" style="margin-bottom:6px">${rep?'Nueva versión de '+esc(rep.sem):'Cargar relación semanal'}</h2><p class="full small mut" style="margin:0 0 14px">Usa el formato «Relación de servicios para asistencias médicas». El portal lee los casos; los nombres y cédulas de titulares y pacientes no se guardan aquí.</p>
 <label>Desde<input type="date" name="desde" required value="${rep?rep.desde:addDays(-6)}"></label><label>Hasta<input type="date" name="hasta" required value="${rep?rep.hasta:today()}"></label>
 <label class="full">Archivo Excel de la relación<input type="file" name="arch" accept=".xlsx,.xls" required></label>
 <div class="full" id="prev" aria-live="polite"></div>
 <div class="full" id="manual" hidden><div class="form"><label>Número de casos<input type="number" name="mn" min="1"></label><label>Monto total (USD)<input type="number" name="mm" min="0.01" step="0.01"></label></div></div>
 <div class="full">${foot('Enviar a revisión')}</div></form>`,f=>{
 const d=new FormData(f),desde=d.get('desde'),hasta=d.get('hasta');let casos=parsed?parsed.casos:[],manual=null;
 if(!casos.length){manual={n:+d.get('mn'),m:+d.get('mm')};if(!manual.n||!manual.m){toast('Indica el número de casos y el monto total');return}}
 if(rep){Object.assign(rep,{desde,hasta,arch:d.get('arch').name,archPath:UP.arch||'',estado:'recibida',fecha:today(),casos,manual,nota:''});logRel(rep,'recibida','Nueva versión cargada','Proveedor');close();render();toast('Nueva versión enviada');return}
 const id=nextId('RS',S.rels),r={id,prov:S.prov,sem:`Semana del ${fd(desde)} al ${fd(hasta)}`,desde,hasta,arch:d.get('arch').name,archPath:UP.arch||'',estado:'recibida',fecha:today(),casos,manual};logRel(r,'recibida','','Proveedor');S.rels.push(r);close();render();toast(`Relación ${id} recibida`)});
 $('#modal [name=arch]').addEventListener('change',async ev=>{const fl=ev.target.files[0],pv=$('#prev'),mn=$('#manual');parsed=null;if(!fl)return;pv.innerHTML='<p class="small mut">Leyendo el archivo…</p>';
  try{parsed=await parseRel(fl);if(!parsed.casos.length)throw new Error('No encontré casos con monto.');const t=parsed.casos.reduce((s,c)=>s+c.monto,0);mn.hidden=true;
   pv.innerHTML=`<div class="info"><b>${parsed.casos.length} casos · ${money(t)}</b>${parsed.rango?` · ${esc(parsed.rango)}`:''}</div>`}
  catch(err){mn.hidden=false;pv.innerHTML=`<div class="why">No pude leer los casos (${esc(err.message||'formato distinto')}). Indica el total a mano.</div>`}})},
rateRel(e){const r=S.rels.find(x=>x.id===e.dataset.id),t=relRate(r)||rateFor(today())||{v:'',d:today()};
 modal(`<form class="form"><h2 class="full" style="margin-bottom:6px">Tasa BCV de la relación</h2><p class="full small mut" style="margin:0 0 14px">${esc(P(r.prov).name)} · ${esc(r.sem)}. La tabla de tasas del Excel llega hasta el ${fd(rateOn('9999').d)}.</p>
 <label>Fecha de la tasa<input type="date" name="d" required value="${t.d}"></label><label>Tasa BCV (4 decimales)<input type="number" name="v" step="0.0001" min="0.0001" required value="${t.v?(+t.v).toFixed(4):''}"></label>
 <div class="full" id="rinfo"></div><div class="full">${foot('Guardar tasa')}</div></form>`,f=>{const d=new FormData(f),x=rateOn(d.get('d'));r.tasa={v:r4(d.get('v')),d:d.get('d'),src:x?x.d:'',manual:true};const s=S.sols.find(x=>x.rel===r.id&&x.estado==='pendiente');if(s)s.tasa={...r.tasa};logRel(r,r.estado,`Tasa BCV ${nf(r.tasa.v,4)} del ${fd(r.tasa.d)}`,'Equipo interno');close();render();toast('Tasa guardada')});
 const f=$('#modal form'),upd=ev=>{const d=f.querySelector('[name=d]').value,x=rateOn(d);if(ev&&ev.target.name==='d'&&x)f.querySelector('[name=v]').value=r4(x.v).toFixed(4);const tt=relTot(r),base=r.casos.some(c=>c.st)?tt.aprobado.m:tt.m,v=+f.querySelector('[name=v]').value;$('#rinfo').innerHTML=`<div class="info">${x&&x.d!==d&&ev&&ev.target.name==='d'?`No hay tasa para el ${fd(d)} en la tabla; se usó la del ${fd(x.d)}. Corrígela si hace falta. `:''}Equivalente: <b>${bs(base*v)}</b> (${money(base)})</div>`};
 f.addEventListener('input',upd);f.addEventListener('change',upd);upd()},
stRel(e){const r=S.rels.find(x=>x.id===e.dataset.id),t=relTot(r),hasSol=S.sols.some(s=>s.rel===r.id);
 modal(`<form><div class="mut small">${esc(r.id)} · ${esc(P(r.prov).name)}</div><h2 style="margin:4px 0 12px">Cambiar estado · ${esc(r.sem)}</h2>
 <p class="small" style="margin:0 0 12px">Estado actual: ${pill(...RST[r.estado])}</p>
 <label>Nuevo estado<select name="st">${Object.entries(RST).map(([k,[l]])=>`<option value="${k}" ${k===r.estado?'selected':''}>${l}</option>`).join('')}</select></label>
 <div id="stinfo" class="small mut" style="margin:-4px 0 12px"></div>
 <div id="strate" hidden>${rateFields()}</div>
 <label>Comentario para el proveedor<textarea name="nota" rows="3" placeholder="Obligatorio si la devuelves"></textarea></label>
 <label class="chk"><input type="checkbox" name="mail" checked><span>Preparar el correo al proveedor</span></label>
 ${r.hist&&r.hist.length?`<details><summary>Historial (${r.hist.length})</summary><ul class="ul">${r.hist.map(h=>`<li>${fd(h.fecha)} · ${esc(RST[h.estado]?RST[h.estado][0]:h.estado)}${h.nota?' · '+esc(h.nota):''}${h.por?' · '+esc(h.por):''}</li>`).join('')}</ul></details>`:''}
 ${foot('Guardar estado')}</form>`,f=>{
 const d=new FormData(f),st=d.get('st'),nota=d.get('nota').trim();if(st==='devuelta'&&!nota){f.querySelector('[name=nota]').focus();toast('Indica qué debe corregir el proveedor');return}
 if(st==='revisada'&&r.casos.some(c=>!c.st)){toast('Quedan casos sin revisar: revísalos o carga la relación corregida');return}
 r.nota=nota;let sol=null;if(st==='revisada'){const rt=readRate(f);if(!rt){toast('Indica la tasa BCV');return}r.tasa=rt;sol=closeRel(r)}else r.estado=st;logRel(r,st,nota,'Equipo interno');render();
 if(d.get('mail')){if(sol)mailModal('solicitud',sol);else mailModal(st==='devuelta'?'relDevuelta':'relEstado',r)}else{close();toast('Estado actualizado')}});
 const f=$('#modal form');wireRate(f);const info=()=>{const v=f.querySelector('[name=st]').value;$('#strate').hidden=v!=='revisada';$('#stinfo').textContent=v==='revisada'?(t.sin.n?`Quedan ${t.sin.n} casos sin revisar: revísalos o carga la relación corregida.`:hasSol?'Ya tiene solicitud de factura.':`Se creará la solicitud de factura por ${money(t.aprobado.m)} (casos aprobados).`):v==='devuelta'?'El proveedor podrá cargar una nueva versión de la relación.':''};f.addEventListener('change',info);info()},
corrRel(e){const r=S.rels.find(x=>x.id===e.dataset.id);let parsed=null;
 MP=r.prov; modal(`<form><div class="mut small">${esc(r.id)} · ${esc(P(r.prov).name)} · ${esc(r.sem)}</div><h2 style="margin:4px 0 6px">Cargar relación corregida</h2>
 <p class="small mut" style="margin:0 0 14px">Sube el Excel corregido con sus hojas «Relación corregida» (aprobados), «Pendiente» y «Casos no aprobados». El portal toma el resultado de cada caso según la hoja donde está.</p>
 <label>Archivo Excel corregido<input type="file" name="arch" accept=".xlsx,.xls" required></label><div id="cprev" aria-live="polite"></div>
 <div id="cman" hidden><label>Monto aprobado (USD)<input type="number" name="ap" min="0" step="0.01"></label></div>
 <h3 style="margin:14px 0 6px">Tasa BCV del día de envío</h3>${rateFields()}
 <label class="chk"><input type="checkbox" name="cerrar" checked><span>Marcar como revisada y crear la solicitud de factura por el total aprobado</span></label>
 <label class="chk"><input type="checkbox" name="mail" checked><span>Preparar el correo al proveedor</span></label>
 ${foot('Guardar relación corregida','ok')}</form>`,f=>{
 const d=new FormData(f);if(parsed){r.casos=parsed.casos}else{const ap=+d.get('ap');if(!(ap>=0)||d.get('ap')===''){toast('Indica el monto aprobado');return}r.apManual=ap;if(!r.casos.length)r.manual=r.manual||{n:0,m:ap}}
 r.corregida=d.get('arch').name;r.corrPath=UP.arch||'';r.fcorr=today();const rt=readRate(f);if(!rt){toast('Indica la tasa BCV');return}r.tasa=rt;{const s0=S.sols.find(x=>x.rel===r.id&&x.estado==='pendiente');if(s0)s0.tasa={...rt}}let sol=null;if(d.get('cerrar')){if(parsed||!r.casos.length)sol=closeRel(r);else{r.casos.forEach(c=>{if(!c.st)c.st='aprobado'});sol=closeRel(r)}}else r.estado='revision';
 logRel(r,r.estado,'Relación corregida cargada: '+r.corregida,'Equipo interno');valOlvidarRel(r.id);render();
 if(d.get('mail')){if(sol)mailModal('solicitud',sol);else mailModal('relEstado',r)}else{close();toast('Relación corregida guardada')}});
 wireRate($('#modal form'));$('#modal [name=arch]').addEventListener('change',async ev=>{const fl=ev.target.files[0],pv=$('#cprev'),mn=$('#cman');parsed=null;if(!fl)return;pv.innerHTML='<p class="small mut">Leyendo el archivo…</p>';
  try{parsed=await parseCorr(fl);if(!parsed.casos.length)throw new Error('sin casos');const t={casos:parsed.casos,manual:null};const tt=relTot(t);mn.hidden=true;
   pv.innerHTML=`<div class="info"><b>${tt.n} casos</b> · <span class="p-ok">aprobados ${tt.aprobado.n} · ${money(tt.aprobado.m)}</span> · <span class="p-warn">pendientes ${tt.pendiente.n}</span> · <span class="p-bad">no aprobados ${tt.no_aprobado.n}</span><div class="small mut">Hojas: ${esc(parsed.hojas.join(' · '))}</div></div>`}
  catch(err){mn.hidden=false;pv.innerHTML=`<div class="why">No pude leer los casos (${esc(err.message||'formato distinto')}). Indica el monto aprobado.</div>`}})},
revRel(e){const r=S.rels.find(x=>x.id===e.dataset.id),edit=r.estado==='revision'||r.estado==='recibida',p=P(r.prov);if(r.estado==='recibida'){r.estado='revision';logRel(r,'revision','','Equipo interno');render()}
 const totHtml=()=>{const t=relTot(r);return `<div class="tots"><span>${t.n} casos · ${money(t.m)}</span><span class="p-ok">Aprobados: ${t.aprobado.n} · ${money(t.aprobado.m)}</span><span class="p-warn">Pendientes: ${t.pendiente.n}</span><span class="p-bad">No aprobados: ${t.no_aprobado.n}</span>${t.sin.n?`<span class="p-sl">Sin revisar: ${t.sin.n}</span>`:''}</div>`};
 modal(`<form><div class="mut small">${esc(r.id)} · ${esc(p.name)} · ${esc(r.arch)}</div><h2 style="margin:4px 0 6px">${esc(r.sem)}</h2>${(tr=>tr?`<p class="small" style="margin:0 0 12px">Tasa BCV ${nf(tr.v,4)} del ${fd(tr.d)}${tr.auto?' (según tabla)':''} · <button type="button" class="linkbtn" data-act="rateRel" data-id="${esc(r.id)}">Editar tasa</button></p>`:'')(relRate(r))}
 ${r.casos.length?`${edit?`<div class="btns" style="margin-bottom:10px"><button type="button" class="btn" data-act="allOk">Aprobar todos los casos sin revisar</button></div>`:''}${casesTable(r,edit)}`:`<p>Relación sin detalle de casos: ${r.manual.n} casos por ${money(r.manual.m)}.</p>${edit?`<label>Monto aprobado (USD)<input type="number" name="ap" min="0" step="0.01" value="${r.manual.m}"></label>`:''}`}
 <div id="tot">${r.casos.length?totHtml():''}</div>
 ${edit?foot('Cerrar revisión y solicitar factura','ok'):`<div class="foot"><button type="button" class="btn" data-act="close">Cerrar</button></div>`}</form>`,edit?f=>{
 if(r.casos.some(c=>!c.st)){toast('Quedan casos sin revisar');return}
 if(!r.casos.length)r.apManual=+new FormData(f).get('ap');const sol=closeRel(r);logRel(r,'revisada','','Equipo interno');render();
 if(sol){toast(`Revisión cerrada. Solicitud ${sol.id} por ${money(sol.monto)}`);mailModal('solicitud',sol)}else{close();toast('Revisión cerrada')}}:null,true);
 if(edit){const m=$('#modal form');m.addEventListener('input',ev=>{const i=ev.target.dataset.ci;if(i==null)return;r.casos[+i][ev.target.dataset.f]=ev.target.value;if(ev.target.dataset.f==='st')$('#tot').innerHTML=totHtml();save()});
  A.allOk=()=>{r.casos.forEach(c=>{if(!c.st)c.st='aprobado'});m.querySelectorAll('select[data-ci]').forEach(s=>s.value=r.casos[+s.dataset.ci].st);$('#tot').innerHTML=totHtml();save()}}},
mail(e){const o=({nd:S.nds,rel:S.rels}[e.dataset.c]||S.sols).find(x=>x.id===e.dataset.id);mailModal(e.dataset.k,o)},
upFac(e){const s=S.sols.find(x=>x.id===e.dataset.id),emp=S.role==='emp',hold={},r=S.rels.find(x=>x.id===s.rel),tr=s.tasa||(r&&relRate(r)),f0=today(),t0=rateFor(f0);
 const relBox=r?(t=>`<div class="full info"><b>${esc(r.sem)}</b> · relación ${esc(r.id)}${r.corregida?' · corregida '+esc(r.corregida):''}<br>${t.aprobado.n} casos aprobados · <b>${money(t.aprobado.m)}</b>${tr?` · tasa de referencia ${nf(tr.v,4)} del ${fd(tr.d)}`:''}${r.casos.length?`<details><summary>Ver casos aprobados</summary>${casesTable({...r,casos:r.casos.filter(c=>c.st==='aprobado')},false)}</details>`:''}</div>`)(relTot(r)):(c=>c?`<div class="full info"><b>Caso ${esc(c.caso)}</b> · ${esc(c.servicio)} · atención del ${fd(c.fecha)}<br>Monto aprobado: <b>${money(s.monto)}</b>${tr?` · tasa de referencia ${nf(tr.v,4)} del ${fd(tr.d)}`:''}<details><summary>Documentos del caso</summary><ul class="ul">${docList(c)}</ul></details></div>`:isG(s)?`<div class="full info"><b>${esc(gTxt(s))}</b><br>Monto a facturar: <b>${money(s.monto)}</b>${tr?` · tasa de referencia ${nf(tr.v,4)} del ${fd(tr.d)}`:''}</div>`:`<div class="full info">${esc(s.concepto||'Solicitud '+s.id)} · <b>${money(s.monto)}</b></div>`)(S.cas.find(x=>x.id===s.caso));
 MP=s.prov; modal(`<form class="form"><h2 class="full" style="margin-bottom:6px">${emp?'Cargar factura corregida':'Cargar factura de '+esc(s.id)}</h2><p class="full small mut" style="margin:0 0 10px">${esc(P(s.prov).name)}${emp?' · se carga en nombre del proveedor y pasa a validación':''}</p>${relBox}
 <label>N.º de factura<input name="num" required inputmode="numeric" value="${esc(s.fac&&emp?s.fac.num:'')}"></label><label>N.º de control<input name="ctrl" required placeholder="00-000000"></label>
 <label>Fecha de emisión<input type="date" name="fecha" required value="${f0}"></label><label>Tasa BCV de emisión (4 decimales)<input name="tasa" type="number" step="0.0001" min="0.0001" required value="${t0?t0.v.toFixed(4):''}"></label>
 <label>Monto en dólares (USD)<input name="monto" type="number" min="0.01" step="0.01" required value="${(+s.monto).toFixed(2)}"></label><label>Monto en bolívares (Bs.)<input name="bs" type="number" min="0.01" step="0.01" required></label>
 <div class="full" id="conc" aria-live="polite"></div>
 <label class="full">Factura (PDF o imagen)<input type="file" name="arch" accept=".pdf,image/*" required></label>${aiSlot}${emp?`<label class="chk full"><input type="checkbox" name="forzar"><span>Equipo interno: guardar aunque la IA marque errores o no responda</span></label>`:''}<div class="full">${foot(emp?'Guardar factura corregida':'Enviar factura')}</div></form>`,f=>{
 const c=conc();if(c.block.length){toast(c.block[0]);$('#conc').scrollIntoView({block:'nearest'});return}
 if(!(emp&&f.querySelector('[name=forzar]')&&f.querySelector('[name=forzar]').checked)){const a=hold.ai,ao=f.querySelector('.aiout');
  if(hold.busy){toast('Espera a que la IA termine de revisar la factura');return}
  if(hold.err){toast('La IA no pudo revisar la factura ('+hold.err+'). Vuelve a pulsar «Validar con IA»');ao&&ao.scrollIntoView({block:'nearest'});return}
  if(a===undefined){toast('Primero valida la factura con IA');ao&&ao.scrollIntoView({block:'nearest'});return}
  if(hold.exp&&hold.exp!==JSON.stringify(hold.expFn())){toast('Cambiaste datos de la factura: vuelve a pulsar «Validar con IA»');ao&&ao.scrollIntoView({block:'nearest'});return}
  if(a&&a.estado!=='ok'){const malos=(a.checks||[]).filter(x=>!x.ok).map(x=>x.n+'. '+x.nombre);toast(a.estado==='ilegible'?'La IA no pudo leer la factura: sube un PDF o imagen más nítida':'No se puede enviar: corrige '+(malos.join(', ')||'los errores señalados'));ao&&ao.scrollIntoView({block:'nearest'});return}}
 const d=new FormData(f);s.fac={num:d.get('num').trim(),ctrl:d.get('ctrl').trim(),fecha:d.get('fecha'),tasa:r4(d.get('tasa')),monto:+(+d.get('monto')).toFixed(2),bs:+(+d.get('bs')).toFixed(2),arch:d.get('arch').name,archPath:UP.arch||'',por:emp?'GNO':'proveedor'};s.ai=hold.ai||null;s.estado='enviada';s.motivo='';close();render();toast(emp?'Factura corregida cargada; queda por validar':'Factura enviada a validación')});
 const f=$('#modal form'),q=n=>f.querySelector(`[name=${n}]`);let bsTouched=false;
 function conc(){const usd=+q('monto').value,tv=+q('tasa').value,bsv=+q('bs').value,fe=q('fecha').value,bcv=rateOn(fe),exact=bcv&&bcv.d===fe,calc=Math.round(usd*tv*100)/100,dec=(String(q('tasa').value).split('.')[1]||'').length,rows=[],block=[];
  const add=(ok,txt,blk,warn)=>{rows.push(`<li class="${ok?'p-ok':warn?'p-warn':'p-bad'}">${ok?'✓':warn?'!':'✗'} ${txt}</li>`);if(!ok&&blk)block.push(txt)};
  add(Math.abs(usd-s.monto)<.005,`Monto en dólares ${money(usd)} ${Math.abs(usd-s.monto)<.005?'igual al':'distinto del'} solicitado (${money(s.monto)})`,true);
  add(dec<=4&&tv>0,`Tasa con ${dec} decimales${dec>4?': usa máximo 4':''}`,true);
  if(exact)add(Math.abs(tv-r4(bcv.v))<.00005,`Tasa BCV del ${fd(fe)}: ${nf(bcv.v,4)}${Math.abs(tv-r4(bcv.v))<.00005?'':' · la indicada no coincide'}`,true);
  else add(false,`No hay tasa BCV del ${fd(fe)} en la tabla${bcv?` (último dato: ${nf(bcv.v,4)} del ${fd(bcv.d)})`:''}; verifica que sea la oficial de ese día`,false,true);
  add(Math.abs(bsv-calc)<=.01,`Bolívares ${bs(bsv)} ${Math.abs(bsv-calc)<=.01?'concuerdan con':'no concuerdan con'} ${money(usd)} × ${nf(tv,4)} = ${bs(calc)}`,true);
  $('#conc').innerHTML=`<div class="aibox ${block.length?'bad':'ok'}"><b>Concordancia de montos</b><ul class="ul" style="list-style:none;padding:0">${rows.join('')}</ul></div>`;return{block}}
 const sync=ev=>{const n=ev&&ev.target.name;if(n==='bs')bsTouched=true;if(n==='fecha'){const x=rateOn(q('fecha').value);if(x&&x.d===q('fecha').value)q('tasa').value=r4(x.v).toFixed(4)}if(!bsTouched||n==='monto'||n==='tasa'||n==='fecha'){if(n!=='bs')q('bs').value=(Math.round(+q('monto').value*+q('tasa').value*100)/100).toFixed(2)}conc()};
 f.addEventListener('input',sync);f.addEventListener('change',sync);sync();
 hold.expFn=()=>{const d=new FormData(f);return{'Emisor':P(s.prov).name+(P(s.prov).rif?' · RIF '+P(s.prov).rif:''),'Número de factura':d.get('num'),'Número de control':d.get('ctrl'),'Fecha de emisión':fd(d.get('fecha')),'Tasa BCV de emisión':nf(+d.get('tasa'),4),'Monto en USD esperado':nf(s.monto),'Monto en Bs. esperado (USD × tasa)':nf(Math.round(+d.get('monto')*+d.get('tasa')*100)/100),'Concepto':r?'Servicios de atención prehospitalaria, relación '+r.sem:isG(s)?gTxt(s):(s.concepto||'')}};aiWire(f,'fac',hold.expFn,hold)},
newGuardia(){const l=S.provs.filter(p=>!isRU(p)).sort((a,b)=>a.name.localeCompare(b.name)),t=rateFor(today());
 modal(`<form class="form"><h2 class="full" style="margin-bottom:6px">Guardia de prevención</h2><p class="full small mut" style="margin:0 0 14px">Solicitud de factura por una guardia de prevención: solo el monto. El proveedor carga la factura y pasa por la misma validación (concordancia USD × tasa y revisión con IA).</p>
 <label class="full">Proveedor<select name="prov" required>${l.map(p=>`<option value="${esc(p.id)}">${esc(p.name)} · ${esc(p.estado||'')}</option>`).join('')}</select></label>
 <label>Monto a facturar (USD)<input name="monto" type="number" min="0.01" step="0.01" required></label><label>Fecha de la guardia (opcional)<input name="gfecha" type="date"></label>
 <label class="full">Descripción (opcional)<input name="gdesc" placeholder="Ej.: evento, lugar u horario"></label>
 <label>Tasa BCV (Bs por USD)<input name="tasa" type="number" min="0.0001" step="0.0001" required value="${t?t.v:''}" placeholder="Ej.: 934.2954"></label>
 <p class="small mut" style="margin:24px 0 0">${t?`Tasa registrada en el portal: ${nf(t.v,4)} del ${fd(t.src||t.d)}. Cámbiala si la del día es otra.`:'No hay tasa BCV registrada para hoy: indícala.'}</p>
 <label class="chk full"><input type="checkbox" name="mail" checked><span>Preparar el correo al proveedor con la solicitud</span></label><div class="full">${foot('Crear solicitud')}</div></form>`,f=>{
 const d=new FormData(f),m=+(+d.get('monto')).toFixed(2),tv=r4(d.get('tasa'));if(!(m>0)){toast('Indica el monto');return}if(!(tv>0)){toast('Indica la tasa BCV');return}
 // La tasa indicada queda guardada como tasa BCV del día si aún no había una registrada.
 if(!DATA.rates[today()]){DATA.rates[today()]=tv;RK=Object.keys(DATA.rates).sort()}
 const s={id:nextId('SF',S.sols.filter(x=>/^SF-/.test(x.id))),prov:d.get('prov'),tipo:'guardia',rel:'',gfecha:d.get('gfecha')||'',gdesc:d.get('gdesc').trim(),monto:m,estado:'pendiente',fecha:today(),tasa:{v:tv,d:today(),src:today()}};
 s.concepto='la guardia de prevención'+(s.gdesc?' ('+s.gdesc+')':'')+(s.gfecha?' del '+fd(s.gfecha):'');
 S.sols.push(s);render();if(d.get('mail'))mailModal('solicitud',s);else{close();toast(`Solicitud ${s.id} creada`)}});
 const f=$('#modal form'),ps=f.querySelector('[name=prov]');f.dataset.prov=ps.value;ps.addEventListener('change',()=>f.dataset.prov=ps.value)},
newSol(){const rels=S.rels.filter(r=>r.estado==='revisada'&&!S.sols.some(s=>s.rel===r.id)).sort((a,b)=>P(a.prov).name.localeCompare(P(b.prov).name));
 if(!rels.length){modal(`<div><h2 style="margin-bottom:8px">Nueva solicitud de factura</h2><p>La solicitud se hace con la relación corregida que se envía al proveedor, y no hay relaciones revisadas pendientes de solicitud.</p><p class="small mut">En Relaciones, usa «Cargar corregida» (o «Cambiar estado» a Revisada): la solicitud se crea sola con el monto aprobado.</p>
 <div class="foot"><button type="button" class="btn" data-act="close">Cerrar</button><button type="button" class="btn pri" data-act="tab" data-v="rel">Ir a Relaciones</button></div></div>`);return}
 const sum=r=>{const t=relTot(r),tr=relRate(r);return `<div class="info"><b>${esc(P(r.prov).name)}</b> · ${esc(r.sem)}<br>Relación corregida: <b>${esc(r.corregida||'sin archivo cargado')}</b>${r.fcorr?' · enviada el '+fd(r.fcorr):''}<br>${t.aprobado.n} casos aprobados · monto a facturar <b>${money(t.aprobado.m||r.apManual||0)}</b>${tr?` · tasa BCV ${nf(tr.v,4)} del ${fd(tr.d)}`:''}</div>`};
 modal(`<form class="form"><h2 class="full" style="margin-bottom:6px">Nueva solicitud de factura</h2><p class="full small mut" style="margin:0 0 14px">La solicitud es la relación corregida que enviamos al proveedor: el monto es el total aprobado en ella.</p>
 <label class="full">Relación corregida<select name="rel" required>${rels.map(r=>`<option value="${esc(r.id)}">${esc(P(r.prov).name)} · ${esc(r.sem)} · ${money(relTot(r).aprobado.m||r.apManual||0)}</option>`).join('')}</select></label>
 <div class="full" id="solsum"></div>
 <div class="full" id="solfile"><label>Archivo de la relación corregida<input type="file" name="doc" accept=".xlsx,.xls,.pdf"></label></div>
 <label class="chk full"><input type="checkbox" name="mail" checked><span>Preparar el correo al proveedor con la solicitud</span></label><div class="full">${foot('Crear solicitud')}</div></form>`,f=>{
 const d=new FormData(f),r=S.rels.find(x=>x.id===d.get('rel')),doc=d.get('doc');if(fileOK(doc)){r.corregida=doc.name;r.corrPath=UP.doc||'';r.fcorr=r.fcorr||today()}
 if(!r.corregida){toast('Adjunta el archivo de la relación corregida');return}if(!r.tasa)r.tasa=rateFor(r.fcorr||today());
 const m=relTot(r).aprobado.m||r.apManual||0;if(!(m>0)){toast('La relación no tiene monto aprobado');return}
 const s={id:nextId('SF',S.sols.filter(x=>/^SF-/.test(x.id))),prov:r.prov,rel:r.id,concepto:'la relación '+r.sem,monto:m,estado:'pendiente',fecha:today(),docSol:r.corregida,docSolPath:r.corrPath||'',tasa:{...r.tasa}};
 S.sols.push(s);logRel(r,r.estado,'Solicitud de factura '+s.id,'Equipo interno');render();if(d.get('mail'))mailModal('solicitud',s);else{close();toast(`Solicitud ${s.id} creada`)}});
 const f=$('#modal form'),upd=()=>{const r=S.rels.find(x=>x.id===f.querySelector('[name=rel]').value);f.dataset.prov=r.prov;$('#solsum').innerHTML=sum(r);$('#solfile').hidden=!!r.corregida};f.querySelector('[name=rel]').addEventListener('change',upd);upd()},
attSol(e){const s=S.sols.find(x=>x.id===e.dataset.id);modal(`<form><h2 style="margin-bottom:12px">Relación corregida de ${esc(s.id)}</h2><label>Archivo (PDF, Excel o imagen)<input type="file" name="doc" accept=".pdf,.xlsx,image/*" required></label>${foot('Adjuntar')}</form>`,f=>{s.docSol=new FormData(f).get('doc').name;s.docSolPath=UP.doc||'';const r=S.rels.find(x=>x.id===s.rel);if(r){r.corregida=s.docSol;r.corrPath=s.docSolPath;r.fcorr=r.fcorr||today()}close();render();toast('Relación corregida adjuntada a la solicitud')})},
review(e){const s=S.sols.find(x=>x.id===e.dataset.id),p=P(s.prov),eq=Math.abs(s.fac.monto-s.monto)<.005;
 const bcv=s.fac.fecha&&rateOn(s.fac.fecha),tOk=s.fac.tasa&&bcv&&bcv.d===s.fac.fecha&&Math.abs(s.fac.tasa-r4(bcv.v))<.00005,bOk=s.fac.tasa&&Math.abs((s.fac.bs||0)-Math.round(s.fac.monto*s.fac.tasa*100)/100)<=.01;
 const checks=[['m',`Monto facturado (${money(s.fac.monto)}) igual al solicitado (${money(s.monto)})`,eq],...(s.fac.tasa?[['t',`Tasa de emisión ${nf(s.fac.tasa,4)} igual a la BCV del ${fd(s.fac.fecha)}${bcv&&bcv.d===s.fac.fecha?' ('+nf(bcv.v,4)+')':' (no está en la tabla)'}`,!!tOk],['b',`Bolívares ${bs(s.fac.bs)} = ${money(s.fac.monto)} × ${nf(s.fac.tasa,4)}`,!!bOk]]:[]),['r',`RIF del emisor corresponde a ${p.rif||'el proveedor'}`,false],['c','Número de control presente y legible',false],['d',`Datos fiscales de ${S.cfg.razon} correctos`,false],['f','Fecha de emisión válida y PDF legible',false]];
 MP=s.prov; modal(`<form><h2 style="margin-bottom:6px">Validar factura ${esc(s.fac.num)}</h2><p class="small mut" style="margin:0 0 12px">${esc(p.name)} · ${esc(s.id)} · ${fileLink(s.fac.arch||'',s.fac.archPath)}${s.fac.por==='GNO'?' · cargada por el equipo interno':''}</p>
 ${aiBox(s.ai)||'<div class="aibox">Sin validación de IA para este documento.</div>'}
 ${checks.map(([k,t,v])=>`<label class="chk"><input type="checkbox" name="${k}" data-t="${esc(t)}" ${v?'checked':''}><span>${esc(t)}${k==='m'&&!eq?' <b class="p-bad">· no coincide</b>':''}</span></label>`).join('')}
 <label style="margin-top:14px">Fecha prevista de pago<input type="date" name="venc" value="${addDays(7)}"></label>
 <label>Observaciones para el proveedor (obligatorio si se rechaza)<textarea name="obs" rows="3">${esc(s.ai&&s.ai.hallazgos?s.ai.hallazgos.filter(h=>h.gravedad==='error').map(h=>h.campo+': '+h.detalle).join('. '):'')}</textarea></label>
 <label class="chk"><input type="checkbox" name="mail" checked><span>Preparar el correo al proveedor</span></label>
 <div class="foot"><button type="button" class="btn" data-act="close">Cancelar</button><button type="button" class="btn bad" data-act="facNo" data-id="${esc(s.id)}">Rechazar</button><button class="btn ok" type="submit" id="valBtn">Factura lista</button></div></form>`,f=>{const d=new FormData(f);s.estado='validada';s.venc=d.get('venc');render();if(d.get('mail'))mailModal('facLista',s);else{close();toast('Factura lista para pago')}});
 const sync=()=>{$('#valBtn').disabled=[...document.querySelectorAll('#modal .chk input[name]:not([name=mail])')].some(i=>!i.checked)};$('#modal form').addEventListener('change',sync);sync()},
facNo(e){const s=S.sols.find(x=>x.id===e.dataset.id),m=$('#modal'),miss=[...m.querySelectorAll('.chk input:not([name=mail])')].filter(i=>!i.checked).map(i=>'No cumple: '+i.dataset.t),obs=m.querySelector('[name=obs]').value.trim(),wm=m.querySelector('[name=mail]').checked;
 if(!obs&&!miss.length){m.querySelector('[name=obs]').focus();toast('Escribe el motivo del rechazo');return}
 s.estado='rechazada';s.motivo=[obs,...miss].filter(Boolean).join('. ');render();if(wm)mailModal('facRechazo',s);else{close();toast('Factura rechazada; el proveedor verá el motivo')}},
fisico(e){if(S.role!=='emp')return;const x=S.sols.find(s=>s.id===e.dataset.id);if(!x)return;if(x.fisico)delete x.fisico;else x.fisico={fecha:today(),por:(SESSION&&SESSION.user&&SESSION.user.email)||''};render();toast(x.fisico?'Factura marcada como entregada en físico':'Entrega en físico desmarcada')},
async fhFisico(e){if(S.role!=='emp'||!FH)return;const x=FH.find(r=>r.id===e.dataset.id);if(!x)return;const d={...x.data};if(d.fisico)delete d.fisico;else d.fisico={fecha:today(),por:(SESSION&&SESSION.user&&SESSION.user.email)||''};
 const {error}=await SB.from('facturas_hist').update({data:d}).eq('id',x.id);if(error){toast('No se pudo guardar: '+error.message);return}x.data=d;pintaHist();toast(d.fisico?'Factura marcada como entregada en físico':'Entrega en físico desmarcada')},
async incXls(){try{await loadXLSX();const l=incList(S.role==='emp'?S.incs:mine(S.incs)),t=today();if(!l.length){toast('No hay incidencias en este filtro');return}
 const dias=i=>{const a=new Date(i.fecha),b=new Date(i.estado==='resuelta'&&i.cierre?i.cierre:t);return Math.max(0,Math.round((b-a)/864e5))};
 const cols=['N.º','Proveedor','Fecha','Asunto','Categoría','Referencia','Prioridad','Responsable','Estado','Abierta por','Días','Mensajes','Último mensaje','Fecha último mensaje'];
 const rows=l.map(i=>{const m=(i.msgs||[])[i.msgs?i.msgs.length-1:0]||{};return[i.id,P(i.prov).name,fd(i.fecha),i.asunto||'',i.cat||'',i.ref||'',i.prio||'',i.resp||'',(IST[i.estado]||[i.estado])[0],i.origen==='prov'?'Proveedor':'Equipo interno',dias(i),(i.msgs||[]).length,(m.de==='prov'?'Proveedor: ':m.de?'GNO: ':'')+(m.txt||''),m.fecha?fd(m.fecha):'']});
 const ws=XLSX.utils.aoa_to_sheet([cols,...rows]);ws['!cols']=cols.map(c=>({wch:/Asunto|Último mensaje/.test(c)?45:/Proveedor/.test(c)?32:14}));const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Incidencias');
 XLSX.writeFile(wb,`incidencias_${t}.xlsx`);toast(`Excel descargado: ${rows.length} incidencia(s)`)}catch(e){toast('No se pudo generar el Excel: '+(e.message||e))}},
medVer(e){S.medP=e.dataset.id;S.medM=null;medDetalle(S.medP)},
medVolver(){S.medP=null;medResumen()},
medMes(e){S.medM=e.dataset.id;medDetalle(S.role==='emp'?S.medP:S.prov)},
medXls(e){medExcel(e.dataset.id||'')},
unpay(e){const s=S.sols.find(x=>x.id===e.dataset.id),nd=S.nds.find(n=>n.prov===s.prov&&n.fac===s.fac.num&&n.estado==='solicitada');
 modal(`<form><h2 style="margin-bottom:6px">Marcar como no pagada</h2><p>${esc(P(s.prov).name)} · factura ${esc(s.fac.num)} · ${money(s.monto)}, registrada como pagada el ${fd(s.pago.fecha)}.</p>
 ${nd?`<div class="aibox warn">También se anulará la solicitud de nota de débito por ${bs(nd.bs)}, que el proveedor aún no ha emitido.</div>`:S.nds.some(n=>n.prov===s.prov&&n.fac===s.fac.num)?'<div class="aibox warn">Esta factura ya tiene una nota de débito enviada o recibida; revísala aparte.</div>':''}
 <label>Motivo<textarea name="m" rows="2" required placeholder="Ej.: el pago fue reversado"></textarea></label><label class="chk"><input type="checkbox" name="mail" checked><span>Preparar el correo al proveedor</span></label>${foot('Marcar no pagada','bad')}</form>`,f=>{
 const d=new FormData(f);const gid=s.pago&&s.pago.id;s.estado='validada';s.pagoAnulado={...s.pago,motivo:d.get('m').trim(),fecha:today()};delete s.pago;const g=gid&&S.pags.find(x=>x.id===gid);if(g){g.sols=g.sols.filter(i=>i!==s.id);if(!g.sols.length)S.pags.splice(S.pags.indexOf(g),1);else{const l=pagSols(g);g.usd=Math.round(l.reduce((t,x)=>t+x.monto,0)*100)/100;g.bs=Math.round(l.reduce((t,x)=>t+Math.round(x.monto*g.tasa*100)/100,0)*100)/100}}if(nd)S.nds.splice(S.nds.indexOf(nd),1);render();if(d.get('mail'))mailModal('facNoPagada',s);else{close();toast('Factura marcada como no pagada')}})},
pay(e){if(e.dataset.id&&!e.dataset.viejo){A.newPago({dataset:{sol:e.dataset.id}});return}const s=S.sols.find(x=>x.id===e.dataset.id),te=s.fac.tasa?{v:s.fac.tasa,d:s.fac.fecha}:rateOn(s.fac.fecha),lr=rateOn('9999');
 modal(`<form class="form"><h2 class="full" style="margin-bottom:6px">Marcar factura como pagada</h2><p class="full small mut" style="margin:0 0 14px">${esc(P(s.prov).name)} · factura ${esc(s.fac.num)} del ${fd(s.fac.fecha)} · ${money(s.monto)}</p>
 <label>Fecha de pago<input type="date" name="fp" required value="${today()}"></label><label>Tasa BCV del pago (4 decimales)<input type="number" name="tp" step="0.0001" min="0" required value="${r4(lr.v).toFixed(4)}"></label>
 <label>Tasa BCV de emisión (de la factura)<input type="number" name="te" step="0.0001" min="0" required value="${te?r4(te.v).toFixed(4):''}"></label><div id="calc" class="full"></div>
 <p class="full small mut">La tabla de tasas del Excel llega hasta el ${fd(lr.d)}; confirma la tasa del día de pago.</p>
 <label class="chk full"><input type="checkbox" name="mail" checked><span>Preparar el correo al proveedor (pago y, si aplica, nota de débito)</span></label><div class="full">${foot('Registrar pago','ok')}</div></form>`,f=>{
 const d=new FormData(f),tp=r4(d.get('tp')),tt=r4(d.get('te')),dif=Math.round(s.monto*(tp-tt)*100)/100;s.estado='pagada';s.pago={fecha:d.get('fp'),tasa:tp};let nd=null;
 const prevNd=S.nds.find(n=>n.prov===s.prov&&n.fac===s.fac.num);if(prevNd&&prevNd.estado!=='solicitada'&&prevNd.estado!=='rechazada'){}else if(prevNd&&dif>0){Object.assign(prevNd,{usd:s.monto,femi:s.fac.fecha,te:tt,fpag:d.get('fp'),tp,bs:dif});nd=prevNd}else if(dif>0){nd={id:'ND-'+s.fac.num,prov:s.prov,fac:s.fac.num,usd:s.monto,femi:s.fac.fecha,te:tt,fpag:d.get('fp'),tp,bs:dif,estado:'solicitada',num:'',ctrl:'',frec:''};S.nds.push(nd)}if(prevNd&&prevNd.estado!=='solicitada'&&prevNd.estado!=='rechazada')toast('Esta factura ya tiene nota de débito '+(prevNd.num||'')+'; no se creó otra')
 render();if(d.get('mail'))mailModal(nd?'ndSolicitud':'facPagada',nd||s);else{close();toast(nd?`Pago registrado. Nota de débito solicitada por ${bs(dif)}`:prevNd?`Pago registrado. La factura ya tiene nota de débito ${prevNd.num||''}`:'Pago registrado sin diferencial')}});
 const m=$('#modal form'),calc=()=>{const d=new FormData(m);const fp=rateOn(d.get('fp'));if(fp&&fp.d===d.get('fp')&&!m.dataset.tpTouched)m.querySelector('[name=tp]').value=fp.v;const d2=new FormData(m);const dif=s.monto*(+d2.get('tp')-+d2.get('te'));$('#calc').innerHTML=`<div class="info">Pago: ${bs(s.monto*+d2.get('tp'))} · Nota de débito: <b>${bs(dif>0?dif:0)}</b></div>`};
 m.querySelector('[name=tp]').addEventListener('input',()=>m.dataset.tpTouched=1);m.addEventListener('input',calc);m.addEventListener('change',calc);calc()},
/* Nota de débito: solo de una factura que esté en el sistema (pagada por el portal o en el historial contable).
   El monto NO lo escribe el proveedor: es el diferencial cambiario calculado con las tasas BCV registradas
   (USD × tasa BCV del día de pago − USD × tasa BCV del día de emisión de la factura). */
async newNd(){const emp=S.role==='emp';
 if(!FH){try{const l=[];for(let i=0;;i+=1000){const {data,error}=await SB.from('facturas_hist').select('id,prov_id,data').order('id').range(i,i+999);if(error)throw error;l.push(...data);if(data.length<1000)break}FH=l}catch(e){FH=FH||null}}
 const conND=pid=>new Set(S.nds.filter(n=>n.prov===pid&&n.estado!=='solicitada'&&n.estado!=='rechazada').map(n=>String(n.fac)));
 const facs=pid=>{const ya=conND(pid),out=[];
  for(const s of S.sols.filter(s=>s.prov===pid&&s.estado==='pagada'&&s.fac&&s.pago))if(!ya.has(String(s.fac.num)))out.push({k:'S:'+s.id,num:String(s.fac.num),usd:+s.monto,femi:s.fac.fecha||s.fecha,fpag:s.pago.fecha,tp:s.pago.tasa,src:'portal'});
  // Facturas del historial contable: pagadas, pagadas parcialmente y sin pagar (la fecha de pago la indica quien carga la nota).
  for(const h of (FH||[]).filter(h=>h.prov_id===pid&&/factura/i.test(h.data.tipo||'')))if(!ya.has(String(h.data.num))&&!out.some(o=>o.num===String(h.data.num)))out.push({k:'H:'+h.id,num:String(h.data.num),usd:+h.data.monto,femi:h.data.fecha,fpag:'',tp:0,src:'hist',ec:h.data.estado==='pagada'?'':(h.data.estado_contable||'no pagada')});
  return out.sort((a,b)=>(b.femi||'').localeCompare(a.femi||''))};
 const optsFor=pid=>{const l=facs(pid);return l.length?l.map(o=>`<option value="${esc(o.k)}">Factura ${esc(o.num)} · ${money(o.usd)} · emitida ${fd(o.femi)}${o.fpag?' · pagada '+fd(o.fpag):''}${o.ec?' · '+esc(o.ec.toLowerCase()):''}</option>`).join(''):'<option value="">No hay facturas de este proveedor en el sistema</option>'};
 const provs=[...S.provs].sort((a,b)=>a.name.localeCompare(b.name)),pid0=emp?provs[0].id:S.prov,hold={};
 modal(`<form class="form"><h2 class="full" style="margin-bottom:6px">Cargar nota de débito</h2><p class="full small mut" style="margin:0 0 14px">La nota de débito solo se emite sobre una factura que esté en el sistema (pagada o con pago parcial). Su monto es el diferencial cambiario: lo calcula el portal con las tasas BCV del día de emisión de la factura y del día de pago. Emite la nota exactamente por ese monto.</p>
 ${emp?`<label class="full">Proveedor<select name="prov">${provs.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label>`:''}
 <label class="full">Factura afectada<select name="fsel" required>${optsFor(pid0)}</select></label>
 <label>Fecha de pago de la factura<input type="date" name="fpag" max="${today()}"></label><div></div>
 <div class="full" id="ndcalc"></div>
 <label>N.º de nota de débito<input name="num" required inputmode="numeric"></label><label>N.º de control<input name="ctrl" required placeholder="00-000000"></label>
 <label>Fecha de emisión de la nota<input type="date" name="f" required value="${today()}"></label><label>Monto (Bs.) · diferencial cambiario<input type="number" name="m" step="0.01" readonly required></label>
 <label class="full">Nota de débito (PDF o imagen)<input type="file" name="arch" accept=".pdf,image/*" required></label>${aiSlot}<div class="full">${foot('Enviar nota de débito')}</div></form>`,f=>{
 const c=calc();if(!c.ok){toast(c.msg);return}const d=new FormData(f),{pid,o}=c;
 let n=S.nds.find(x=>x.prov===pid&&String(x.fac)===o.num&&(x.estado==='solicitada'||x.estado==='rechazada'));
 if(!n){n={id:'ND-'+o.num,prov:pid,fac:o.num};if(S.nds.some(x=>x.id===n.id))n.id+='-'+Date.now().toString(36);S.nds.push(n)}
 Object.assign(n,{usd:o.usd,femi:o.femi,te:c.te,fpag:c.fpag,tp:c.tp,bs:c.bs,num:d.get('num').trim(),ctrl:d.get('ctrl').trim(),fem:d.get('f'),montoEnv:c.bs,arch:d.get('arch').name,archPath:UP.arch||'',estado:'enviada',fenv:today(),motivo:'',ai:hold.ai||null,por:emp?'GNO':'proveedor',sinCalc:false});close();render();toast('Nota de débito enviada a revisión')});
 const f=$('#modal form'),btn=f.querySelector('button[type=submit]');
 const calc=()=>{const d=new FormData(f),pid=emp?d.get('prov'):S.prov,o=facs(pid).find(x=>x.k===d.get('fsel'));if(!o)return{ok:false,msg:'Elige la factura afectada'};
  const fpag=o.fpag||d.get('fpag');if(!fpag)return{ok:false,o,pid,msg:'Indica la fecha en que se pagó la factura'};
  const re=rateOn(o.femi),rp=o.tp?{v:o.tp,d:fpag}:rateOn(fpag);
  if(!re)return{ok:false,o,pid,msg:`No hay tasa BCV registrada para el ${fd(o.femi)}`};if(!rp)return{ok:false,o,pid,msg:`No hay tasa BCV registrada para el ${fd(fpag)}`};
  const te=r4(re.v),tp=r4(rp.v),bsv=Math.round(o.usd*(tp-te)*100)/100;
  if(!(bsv>0))return{ok:false,o,pid,te,tp,fpag,bs:bsv,msg:'La tasa BCV del pago no es mayor que la de emisión: no corresponde nota de débito'};
  return{ok:true,o,pid,te,tp,fpag,bs:bsv}};
 const upd=()=>{const c=calc(),box=$('#ndcalc'),fp=f.querySelector('[name=fpag]');
  if(c.o){fp.readOnly=!!c.o.fpag;if(c.o.fpag)fp.value=c.o.fpag}
  if(c.te&&c.tp)box.innerHTML=ndCalc({usd:c.o.usd,femi:c.o.femi,te:c.te,fpag:c.fpag,tp:c.tp,bs:c.bs})+(c.ok?'':`<div class="aibox bad">${esc(c.msg)}</div>`);
  else box.innerHTML=`<div class="info">${esc(c.msg||'')}</div>`;
  f.querySelector('[name=m]').value=c.ok?c.bs:'';btn.disabled=!c.ok};
 if(emp)f.querySelector('[name=prov]').addEventListener('change',ev=>{f.querySelector('[name=fsel]').innerHTML=optsFor(ev.target.value);f.querySelector('[name=fpag]').value='';upd()});
 f.addEventListener('change',ev=>{if(ev.target.name==='fsel')f.querySelector('[name=fpag]').value='';if(ev.target.name!=='m')upd()});f.querySelector('[name=fpag]').addEventListener('input',upd);upd();
 aiWire(f,'nd',()=>{const d=new FormData(f),c=calc(),p=P(c.pid||S.prov);return{'Emisor':p.name+(p.rif?' · RIF '+p.rif:''),'Número de nota de débito':d.get('num'),'Número de control':d.get('ctrl'),'Fecha de emisión':fd(d.get('f')),'Factura afectada':c.o?c.o.num:'','Monto (Bs.)':nf(c.bs||0),...(c.ok?{'Monto esperado (Bs.)':nf(c.bs),'Concepto esperado':`Diferencial cambiario: ${money(c.o.usd)} entre tasa BCV ${nf(c.te,4)} (${fd(c.o.femi)}) y ${nf(c.tp,4)} (${fd(c.fpag)})`}:{})}},hold)},
upNd(e){const n=S.nds.find(x=>x.id===e.dataset.id),emp=S.role==='emp',hold={};
 MP=n.prov; modal(`<form class="form"><h2 class="full" style="margin-bottom:6px">${emp?'Cargar nota de débito corregida':'Nota de débito de la factura '+esc(n.fac)}</h2><div class="full">${ndCalc(n)}</div>
 <label>N.º de nota de débito<input name="num" required inputmode="numeric" value="${esc(emp?n.num:'')}"></label><label>N.º de control<input name="ctrl" required placeholder="00-000000"></label>
 <label>Fecha de emisión<input type="date" name="f" required value="${today()}"></label><label>Monto (Bs.) · diferencial cambiario<input type="number" name="m" step="0.01" min="0.01" required value="${n.bs}" readonly></label>
 <label class="full">Nota de débito (PDF o imagen)<input type="file" name="arch" accept=".pdf,image/*" required></label>${aiSlot}<div class="full">${foot(emp?'Guardar nota corregida':'Enviar nota de débito')}</div></form>`,f=>{
 const d=new FormData(f);Object.assign(n,{num:d.get('num').trim(),ctrl:d.get('ctrl').trim(),fem:d.get('f'),montoEnv:+d.get('m'),arch:d.get('arch').name,archPath:UP.arch||'',estado:'enviada',fenv:today(),motivo:'',ai:hold.ai||null,por:emp?'GNO':'proveedor'});close();render();toast(emp?'Nota corregida cargada; queda por revisar':'Nota de débito enviada')});
 const f=$('#modal form');aiWire(f,'nd',()=>{const d=new FormData(f);return{'Emisor':P(n.prov).name+(P(n.prov).rif?' · RIF '+P(n.prov).rif:''),'Número de nota de débito':d.get('num'),'Número de control':d.get('ctrl'),'Fecha de emisión':fd(d.get('f')),'Factura afectada':n.fac,'Monto esperado (Bs.)':nf(n.bs),'Monto escrito por el proveedor (Bs.)':nf(+d.get('m')),'Concepto esperado':`Diferencial cambiario: ${money(n.usd)} entre tasa BCV ${nf(n.te,4)} (${fd(n.femi)}) y ${nf(n.tp,4)} (${fd(n.fpag)})`}},hold)},
revNd(e){const n=S.nds.find(x=>x.id===e.dataset.id),eq=Math.abs((n.montoEnv??n.bs)-n.bs)<.01;
 modal(`<form><h2 style="margin-bottom:6px">Revisar nota de débito ${esc(n.num)}</h2><p class="small mut" style="margin:0 0 12px">${esc(P(n.prov).name)} · factura ${esc(n.fac)} · control ${esc(n.ctrl)} · ${fileLink(n.arch||'',n.archPath)}${n.por==='GNO'?' · cargada por el equipo interno':''}</p>${aiBox(n.ai)||'<div class="aibox">Sin validación de IA para este documento.</div>'}${ndCalc(n)}
 <p class="${eq?'p-ok':'p-bad'}" style="font-weight:600">${eq?'El monto coincide con el cálculo.':`El monto enviado (${bs(n.montoEnv)}) no coincide con el cálculo.`}</p>
 <label>Motivo si se rechaza<textarea name="m" rows="2">${esc(n.ai&&n.ai.hallazgos?n.ai.hallazgos.filter(h=>h.gravedad==='error').map(h=>h.campo+': '+h.detalle).join('. '):'')}</textarea></label>
 <label class="chk"><input type="checkbox" name="mail" checked><span>Preparar el correo al proveedor si se rechaza</span></label>
 <div class="foot"><button type="button" class="btn" data-act="close">Cancelar</button><button type="button" class="btn bad" data-act="ndNo" data-id="${esc(n.id)}">Rechazar</button><button class="btn ok" type="submit">Marcar recibida</button></div></form>`,()=>{n.estado='recibida';n.frec=today();close();render();toast('Nota de débito recibida')})},
ndNo(e){const n=S.nds.find(x=>x.id===e.dataset.id),m=$('#modal [name=m]').value.trim(),wm=$('#modal [name=mail]').checked;if(!m){$('#modal [name=m]').focus();toast('Escribe el motivo');return}n.estado='rechazada';n.motivo=m;render();if(wm)mailModal('ndRechazo',n);else{close();toast('Nota de débito rechazada')}},
cfg(){const rateList0=0;modal(`<form class="form"><h2 class="full" style="margin-bottom:6px">Datos para validación y correos</h2><p class="full small mut" style="margin:0 0 14px">La IA compara cada factura y nota de débito con estos datos fiscales.</p>
 <label>Razón social del cliente<input name="razon" required value="${esc(S.cfg.razon)}"></label><label>RIF del cliente<input name="rif" placeholder="J-00000000-0" value="${esc(S.cfg.rif)}"></label><label class="full">Dirección fiscal del cliente<input name="dir" value="${esc(S.cfg.dir||'')}" placeholder="Calle, quinta, urbanización"></label>
 <label>Copia de los correos (separa varios con coma)<input name="cc" type="email" multiple value="${esc(S.cfg.cc)}"></label><label>Firma<input name="firma" value="${esc(S.cfg.firma)}"></label>
 <h3 class="full" style="margin:10px 0 6px">Tasas BCV</h3><label>Fecha<input type="date" name="rd" value="${today()}"></label><label>Tasa (4 decimales)<input type="number" name="rv" step="0.0001" min="0"></label><div class="full"><button type="button" class="btn" data-act="addRate">Guardar tasa del día</button><div id="ratelist" class="small" style="margin-top:8px">${rateList()}</div></div><div class="full">${foot('Guardar')}</div></form>`,f=>{Object.assign(S.cfg,Object.fromEntries(new FormData(f)));close();render();toast('Datos guardados')})},
viewEval(e){const p=P(e.dataset.id),ev=last(p);
 modal(`<div class="mut small">${esc(p.id)} · ${claseTag(p.clase)} ${statTag(p.status)}</div><h2 style="margin:6px 0 14px">${esc(p.name)}</h2>
 ${ev?evalDetail(p,ev,true):'<p class="mut">Este proveedor no tiene evaluaciones registradas.</p>'}${isRU(p)?'':`<div style="margin-top:16px">${cobPanel(p,true)}</div>`}<div style="margin-top:16px">${guardiasPanel(p)}</div>
 <div class="foot"><button type="button" class="btn" data-act="close">Cerrar</button><button type="button" class="btn pri" data-act="evaluar" data-id="${esc(p.id)}">Registrar nueva evaluación</button></div>`,null,true)},
evaluar(e){const p=P(e.dataset.id),pv=last(p),val=a=>{const x=pv&&pv.areas.find(y=>y.a===a);return x?num(x.n):''};
 modal(`<form class="form"><h2 class="full" style="margin-bottom:6px">Nueva evaluación</h2><p class="full small mut" style="margin:0 0 14px">${esc(p.name)} · notas de 1 a 5</p>
 <label>Período<input name="per" required value="Diciembre 2026"></label><label>Tipo según matriz de baremos<select name="tipo">${['A','B','C'].map(k=>`<option ${p.clase===k?'selected':''}>${k}</option>`).join('')}</select></label>
 ${AREAS.map((a,i)=>{const z=a==='Zonas de cobertura',v=z?cobScore(p):val(a);return `<label>${a}${z?` <span class="mut small">(${esc(cobTxt(p))})</span>`:''}<select name="a${i}" required>${(z?[5,4,3,2,1,0]:[5,4,3,2,1]).map(n=>`<option value="${n}" ${v===n?'selected':''}>${n} · ${n?NIV[n]:'Sin puntuación'}</option>`).join('')}</select></label>`}).join('')}
 <label>Bono por apoyo fuera de zona<input name="bono" type="number" min="0" max="0.5" step="0.1" value="0"></label>
 <label class="full">Nota global <span class="mut" id="sug"></span><input name="nota" type="number" min="1" max="5" step="0.1" required></label>
 <label class="full">Resumen<textarea name="resumen" rows="2"></textarea></label>
 <label>Lo que hizo bien (una idea por línea)<textarea name="bien" rows="3"></textarea></label><label>En qué falló (una idea por línea)<textarea name="fallo" rows="3"></textarea></label>
 <label class="full">Compromisos propuestos (uno por línea)<textarea name="comp" rows="3"></textarea></label><div class="full">${foot('Publicar evaluación')}</div></form>`,f=>{
 const d=new FormData(f),lines=k=>d.get(k).split('\n').map(s=>s.trim()).filter(Boolean),b=+d.get('bono')||0;
 const ev={per:d.get('per').trim(),nota:Math.round(+d.get('nota')*10)/10,tipo:d.get('tipo'),areas:[...AREAS.map((a,i)=>({a,n:d.get('a'+i),lv:a==='Zonas de cobertura'?(+d.get('a'+i)?NIV[+d.get('a'+i)]+' · ':'Sin puntuación · ')+cobTxt(p):NIV[+d.get('a'+i)]})),...(b?[{a:'Bono por apoyo fuera de su zona',n:'+'+String(b).replace('.',','),lv:''}]:[])],resumen:d.get('resumen').trim(),bien:lines('bien'),fallo:lines('fallo'),comp:lines('comp'),casos:[]};
 const i=p.evals.findIndex(x=>x.per===ev.per);i>=0?p.evals[i]=ev:p.evals.push(ev);p.clase=ev.tipo;{const same=S.provs.map(q=>[q,q.evals.find(x=>x.per===ev.per)]).filter(x=>x[1]&&x[1].nota!=null);same.forEach(([q,e])=>{e.rank=[1+same.filter(x=>x[1].nota>e.nota).length,same.length]})}close();render();toast(`Evaluación publicada: ${fmtN(ev.nota)} de 5`)},true);
 const m=$('#modal form'),sug=()=>{const d=new FormData(m);const avg=AREAS.reduce((t,_,i)=>t+ +d.get('a'+i),0)/AREAS.length;const s=Math.min(5,Math.round((avg+(+d.get('bono')||0))*10)/10);$('#sug').textContent=`(promedio de áreas más bono: ${fmtN(s)})`;const n=m.querySelector('[name=nota]');if(!n.dataset.touched)n.value=s};
 m.querySelector('[name=nota]').addEventListener('input',ev=>ev.target.dataset.touched=1);m.addEventListener('change',sug);sug()},
newDoc(e){const prov=e.dataset.prov,emp=S.role==='emp';
 MP=prov;modal(`<form class="form"><h2 class="full" style="margin-bottom:6px">Cargar otro documento</h2><p class="full small mut" style="margin:0 0 14px">Para un documento que no está en la lista del expediente (por ejemplo, una nueva póliza, un permiso adicional o el carnet de un nuevo chofer). ${emp?'Queda aprobado al cargarlo desde el equipo interno.':'Pasa a revisión del equipo de Nueve Once.'}</p>
 <label class="full">Nombre del documento<input name="nombre" required maxlength="120" placeholder="Ej.: Póliza de responsabilidad civil 2027"></label>
 <label>Sección<select name="sec">${SECS.map(x=>`<option>${x}</option>`).join('')}</select></label><div></div>
 <label>Fecha de emisión<input type="date" name="fdoc" required value="${today()}"></label><label>Fecha de vencimiento (si vence)<input type="date" name="fven"></label>
 <label class="full">Archivo (PDF o imagen)<input type="file" name="arch" accept=".pdf,image/*" required></label><div class="full">${foot(emp?'Guardar documento':'Enviar a revisión')}</div></form>`,f=>{
 const d=new FormData(f),k=Date.now().toString(36),nm=String(d.get('nombre')).trim(),nuevo={arch:d.get('arch').name,archPath:UP.arch||'',fdoc:d.get('fdoc'),fven:d.get('fven')||'',fecha:today()};
 const r={uid:'X'+prov+k,prov,doc:'EXTRA-'+k,name:nm,sec:d.get('sec'),extra:true,rec:false,fdoc:'',fven:'',rev:''};
 if(emp)Object.assign(r,{rec:true,fdoc:nuevo.fdoc,fven:nuevo.fven,arch:nuevo.arch,archPath:nuevo.archPath,rev:'aprobado'});else{r.nuevo=nuevo;r.rev='pendiente'}
 S.recs.push(r);close();render();toast(emp?'Documento agregado al expediente':'Documento enviado a revisión')})},
upDoc(e){const{uid,prov,doc}=e.dataset,r0=S.recs.find(x=>x.uid===uid),cd=DATA.docs.find(d=>d.id===doc)||{},name=r0?r0.name:cd.name;
 MP=prov; modal(`<form class="form"><h2 class="full" style="margin-bottom:6px">Cargar documento</h2><p class="full" style="margin:0 0 14px">${esc(name)}</p>
 <label>Fecha de emisión<input type="date" name="fdoc" required value="${today()}"></label>
 ${cd.vence===false?'<p class="small mut" style="align-self:end">Este documento no vence.</p>':`<label>Fecha de vencimiento<input type="date" name="fven" required value="${cd.dias?addDays(cd.dias):''}"></label>`}
 <label class="full">Archivo (PDF o imagen)<input type="file" name="arch" accept=".pdf,image/*" required></label><div class="full">${foot('Enviar a revisión')}</div></form>`,f=>{
 const d=new FormData(f);let r=r0;if(!r){materialize(prov);r=S.recs.find(x=>x.prov===prov&&x.doc===doc)}if(!r){r={uid:'N'+prov+doc,prov,doc,name,rec:false,fdoc:'',fven:'',rev:''};S.recs.push(r)}
 r.nuevo={arch:d.get('arch').name,archPath:UP.arch||'',fdoc:d.get('fdoc'),fven:d.get('fven')||'',fecha:today()};r.rev='pendiente';r.motivo='';close();render();toast('Documento enviado a revisión')})},
viewExp(e){const id=e.dataset.id,p=P(id),l=sortExp(expOf(id)),s=expStat(id);
 modal(`<div class="mut small">${esc(p.id)} · ${claseTag(p.clase)} ${statTag(p.status)}</div><h2 style="margin:6px 0 8px">${esc(p.name)}</h2>
 ${p.sem.length?`<div class="info" style="margin-bottom:12px">${semTag(p)} Carpetas en Drive: ${p.sem.map(f=>`<a href="https://drive.google.com/drive/folders/${encodeURIComponent(f.id)}" target="_blank" rel="noopener">${esc(f.t)}</a>${f.d?` <span class="mut">(${esc(f.d)})</span>`:''}`).join(' · ')}</div>`:''}
 ${drvLista(p)}
 ${isRU(p)?'<p class="small mut" style="margin:0 0 10px">Clínica de la Red de urgencias: su expediente lleva los documentos legales de la empresa, permiso sanitario, desechos biológicos, reseña de la sede y contrato.</p>':`<div class="btns" style="margin:0 0 10px;flex-wrap:wrap"><label class="chk" style="margin:0"><input type="checkbox" data-provflag="amb" data-id="${esc(id)}" ${p.amb!==false?'checked':''}><span>Tiene ambulancia / unidades</span></label><label class="chk" style="margin:0"><input type="checkbox" data-provflag="sede" data-id="${esc(id)}" ${p.sede!==false?'checked':''}><span>Tiene sede física</span></label><span class="small mut">Si no tiene, los documentos de flota y desechos (o la reseña de sede) quedan «No aplica».</span></div>`}
 <div class="btns" style="margin:0 0 8px"><button class="btn" data-act="newDoc" data-prov="${esc(id)}">+ Agregar otro documento</button></div>
 <p class="small" style="margin:0 0 12px">${s.has?`<b>${s.ok} de ${s.total} documentos al día</b> (${s.pct} %)`:'Sin expediente en el Excel de control: se muestran los ${docsDe(id).length} recaudos del catálogo.'}${!recsOf(id).length&&drvOK(id)?' Completo según la carpeta en Drive.':''}</p>${expTable(l,true)}
 <div class="foot"><button type="button" class="btn" data-act="close">Cerrar</button></div>`,null,true);curExp=id},
docOk(e){const r=S.recs.find(x=>x.uid===e.dataset.uid);if(!r||!r.nuevo)return;Object.assign(r,{rec:true,fdoc:r.nuevo.fdoc,fven:r.nuevo.fven,arch:r.nuevo.arch,archPath:r.nuevo.archPath||'',rev:'aprobado',motivo:''});delete r.nuevo;
 const back=curExp;render();if(back&&$('#ov').classList.contains('on'))A.viewExp({dataset:{id:back}});toast('Documento aprobado')},
docNo(e){const r=S.recs.find(x=>x.uid===e.dataset.uid),back=$('#ov').classList.contains('on')?curExp:null;
 modal(`<form><h2 style="margin-bottom:6px">Rechazar documento</h2><p style="margin:0 0 12px">${esc(P(r.prov).name)} · ${esc(r.name)}</p><label>Motivo (lo verá el proveedor)<textarea name="m" rows="3" required></textarea></label>${foot('Rechazar','bad')}</form>`,f=>{
 r.rev='rechazado';r.motivo=new FormData(f).get('m').trim();delete r.nuevo;render();if(back)A.viewExp({dataset:{id:back}});else close();toast('Documento rechazado')})},
newInc(){const emp=S.role==='emp';modal(`<form class="form"><h2 class="full" style="margin-bottom:14px">${emp?'Abrir incidencia a proveedor':'Reportar incidencia'}</h2>
 ${emp?`<label class="full">Proveedor<select name="prov">${[...S.provs].sort((a,b)=>a.name.localeCompare(b.name)).map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label>`:''}
 <label>Tipo<select name="cat">${ICAT.map(c=>`<option ${emp&&c==='Calidad del servicio'?'selected':''}>${c}</option>`).join('')}</select></label>
 <label>Prioridad<select name="prio"><option value="baja">Baja</option><option value="media" selected>Media</option><option value="alta">Alta</option></select></label>
 <label class="full">Asunto<input name="asunto" required maxlength="120"></label><label class="full">Documento relacionado (opcional)<input name="ref" placeholder="Factura, relación, nota de débito o caso"></label>
 <label class="full">Descripción<textarea name="txt" rows="4" required></textarea></label>${emp?`<label>Responsable<select name="resp">${RESP.map(r=>`<option>${r}</option>`).join('')}</select></label>`:''}
 <label class="${emp?'':'full'}">Adjunto (opcional)<input type="file" name="arch"></label><div class="full">${foot(emp?'Abrir incidencia':'Enviar reporte')}</div></form>`,f=>{
 const d=new FormData(f),a=d.get('arch'),cat=d.get('cat'),route={'Pago':'Cuentas por pagar','Factura':'Cuentas por pagar','Nota de débito':'Cuentas por pagar','Relación de servicio':'Compras','Expediente':'Compras','Calidad del servicio':'Operaciones médicas','Acceso al portal':'Sistemas'};
 const id=nextId('GNO',S.incs);S.incs.push({id,prov:emp?d.get('prov'):S.prov,origen:S.role,cat,asunto:d.get('asunto').trim(),ref:d.get('ref').trim(),prio:d.get('prio'),estado:emp?'esperando':'abierta',resp:emp?d.get('resp'):(route[cat]||'Compras'),fecha:today(),msgs:[{de:S.role,txt:d.get('txt').trim(),fecha:today(),arch:fileOK(a)?a.name:'',archPath:UP.arch||''}]});S.incF='activas';close();render();toast(`Incidencia ${id} registrada`)})},
viewInc(e){const x=S.incs.find(i=>i.id===e.dataset.id),emp=S.role==='emp',p=P(x.prov);
 MP=x.prov; modal(`<form><div class="mut small">${esc(x.id)} · ${esc(x.cat)} · ${fd(x.fecha)}${emp?' · '+esc(p.name):''}</div><h2 style="margin:4px 0 8px">${esc(x.asunto)}</h2>
 <div class="small btns" style="align-items:center">${pill(...IST[x.estado])} ${prio(x.prio)} <span>Atiende: ${esc(x.resp)}</span>${x.ref?`<span>Ref. ${esc(x.ref)}</span>`:''}</div>
 <div class="thread">${x.msgs.map(m=>`<div class="msg ${m.de===S.role?'me':''}"><small>${m.de==='prov'?(emp?esc(p.name):'Tú'):(emp?'Nuestro equipo':'Grupo Nueve Once')} · ${fd(m.fecha)}</small>${esc(m.txt)}${m.arch?`<div class="small mut" style="margin-top:4px">Adjunto: ${fileLink(m.arch,m.archPath)}</div>`:''}</div>`).join('')}</div>
 <label>${x.estado==='resuelta'&&!emp?'Escribe para reabrir la incidencia':'Respuesta'}<textarea name="txt" rows="3" ${emp?'':'required'}></textarea></label>
 ${emp?`<div class="form"><label>Cambiar estado<select name="est">${Object.entries(IST).map(([k,[t]])=>`<option value="${k}" ${k===(x.estado==='abierta'?'esperando':x.estado)?'selected':''}>${t}</option>`).join('')}</select></label>
 <label>Responsable<select name="resp">${RESP.map(r=>`<option ${r===x.resp?'selected':''}>${r}</option>`).join('')}</select></label></div>`:''}
 <label>Adjunto (opcional)<input type="file" name="arch"></label>${foot(emp?'Guardar':'Enviar respuesta')}</form>`,f=>{
 const d=new FormData(f),txt=(d.get('txt')||'').trim(),a=d.get('arch');if(txt)x.msgs.push({de:S.role,txt,fecha:today(),arch:fileOK(a)?a.name:'',archPath:UP.arch||''});
 if(emp){x.estado=d.get('est');x.resp=d.get('resp');x.cierre=x.estado==='resuelta'?today():''}else{x.estado=x.estado==='resuelta'||x.estado==='abierta'?'abierta':'proceso';x.cierre=''}
 close();render();toast(emp?'Incidencia actualizada':'Respuesta enviada')});const th=$('#modal .thread');th.scrollTop=th.scrollHeight}
};

document.addEventListener('click',ev=>{const b=ev.target.closest('[data-act]');if(b&&A[b.dataset.act]){ev.preventDefault();A[b.dataset.act](b)}else if(ev.target.id==='ov'&&ovDown)close()});
/* El fondo oscuro solo cierra la ventana si el clic EMPIEZA y termina en él: al seleccionar texto arrastrando y soltar fuera
   del recuadro (p. ej. para borrar todo el mensaje del correo) el navegador manda el clic al fondo y la ventana se cerraba. */
let ovDown=false;document.addEventListener('pointerdown',ev=>{ovDown=ev.target.id==='ov'},true);
document.addEventListener('submit',async ev=>{ev.preventDefault();if(!onSubmit)return;const f=ev.target,cb=onSubmit;for(const i of f.querySelectorAll('input[type=file][required]'))if(!fileOK(i.files[0])){toast('Adjunta el archivo');return}
 const btn=f.querySelector('button[type=submit]');UP={};if([...f.querySelectorAll('input[type=file]')].some(i=>fileOK(i.files[0]))){if(btn){btn.disabled=true;btn.dataset.t=btn.textContent;btn.textContent='Subiendo archivo…'}try{UP=await uploadFiles(f)}catch(e){toast('No se pudo subir el archivo: '+(e.message||e));if(btn){btn.disabled=false;btn.textContent=btn.dataset.t}return}if(btn){btn.disabled=false;btn.textContent=btn.dataset.t}}
 cb(f)});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape')close()});
document.addEventListener('change',ev=>{const t=ev.target;if(t.matches&&t.matches('[data-vdsem]')){S.vdsem=t.value;S.valDrvSel=[];const v=$('#valdrv');if(v)v.innerHTML=valDrvHTML();return}if(t.matches&&t.matches('[data-vdrel]')){S.valDrvSel=[...document.querySelectorAll('[data-vdrel]:checked')].map(c=>c.value);return}if(t.matches&&t.matches('[data-vsem]')){S.vsem=t.value;S.valSel=[];const v=$('#valrels');if(v){v.innerHTML=valRelsHTML();valPendCont()}}else if(t.matches&&t.matches('[data-vrel]'))S.valSel=[...document.querySelectorAll('[data-vrel]:checked')].map(c=>c.value)});
document.addEventListener('change',ev=>{const t=ev.target;if(t.matches&&t.matches('[data-provflag]')&&S.role==='emp'){const p=S.provs.find(x=>x.id===t.dataset.id);if(!p)return;p[t.dataset.provflag]=t.checked;render();A.viewExp({dataset:{id:p.id}});toast('Expediente actualizado');return}if(t.matches&&t.matches('[data-valimp]')&&t.files&&t.files.length){const fs=[...t.files];t.value='';valImportar(fs)}});
document.addEventListener('change',async ev=>{const t=ev.target;if(!t.matches||!t.matches('[data-valmae]'))return;const f=t.files&&t.files[0];if(!f)return;
 try{toast('Subiendo el maestro…');const path=`gno/maestro/${Date.now()}-${f.name.replace(/[^\w.\- ]+/g,'_')}`;const {error}=await SB.storage.from('documentos').upload(path,f);if(error)throw error;
  const m={path,nombre:f.name,fecha:today(),por:(SESSION&&SESSION.user&&SESSION.user.email)||''};const {error:e2}=await SB.from('privado').upsert({id:'maestro',data:m});if(e2)throw e2;
  S.valMaestro=m;const mm=$('#valmae');if(mm)mm.innerHTML=valMaeHTML();
  const fr=$('#valframe');if(fr){fr.remove();cargarValidador()}toast('Maestro del mes guardado y cargado en el validador')}catch(e){toast('No se pudo subir el maestro: '+(e.message||e))}finally{t.value=''}});
document.addEventListener('input',ev=>{const k=ev.target.dataset&&ev.target.dataset.in;if(!k)return;S[k]=ev.target.value;if(k==='pq'){const pos=ev.target.selectionStart;render();const i=document.querySelector('[data-in=pq]');if(i){i.focus();try{i.setSelectionRange(pos,pos)}catch(_){}}return}const b=$('#provBody');if(b)b.innerHTML=provRows();const cb=$('#cobBody');if(cb)cb.innerHTML=cobRows();if(k==='ze'||k==='zmp')mapaPintar();if(k==='clm'){render();return}const clb=$('#claBody');if(clb)clb.innerHTML=claRows();if($('#accBody'))renderUsers()});
$('#provSel').addEventListener('change',e=>{S.prov=e.target.value;render()});
$('#loginForm').addEventListener('submit',async ev=>{ev.preventDefault();const d=new FormData(ev.target),m=$('#loginMsg'),b=ev.target.querySelector('button[type=submit]');b.disabled=true;m.textContent='Entrando…';m.className='small mut';
 const {data,error}=await SB.auth.signInWithPassword({email:d.get('email').trim(),password:d.get('password')});b.disabled=false;
 if(error){m.textContent=/invalid/i.test(error.message)?'Correo o contraseña incorrectos.':/banned/i.test(error.message)?'Este acceso está bloqueado. Contacta a Grupo Nueve Once.':error.message;m.className='small p-bad';return}
 SESSION=data.session;m.textContent='';await start()});
$('#forgot').addEventListener('click',async()=>{const email=$('#loginForm [name=email]').value.trim(),m=$('#loginMsg');if(!email){m.textContent='Escribe tu correo y vuelve a pulsar «¿Olvidaste tu contraseña?».';m.className='small p-warn';return}
 const {error}=await SB.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});m.textContent=error?error.message:'Si el correo tiene acceso, te llegará un enlace para crear una contraseña nueva.';m.className='small '+(error?'p-bad':'p-ok')});
$('#recForm').addEventListener('submit',async ev=>{ev.preventDefault();const d=new FormData(ev.target),m=$('#recMsg');if(d.get('p1')!==d.get('p2')){m.textContent='Las contraseñas no coinciden.';m.className='small p-bad';return}
 const {error}=await SB.auth.updateUser({password:d.get('p1')});if(error){m.textContent=error.message;m.className='small p-bad';return}history.replaceState(null,'',location.pathname);const {data:{session}}=await SB.auth.getSession();SESSION=session;await start()});
boot();
}
