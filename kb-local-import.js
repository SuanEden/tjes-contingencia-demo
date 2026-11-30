(function(){
'use strict';
// Biblioteca documental distribuída com o site; preserva somente a consulta local como contingência.
const DB='tjes_kb_importada_v1',STORE='artigos';
const panel=document.querySelector('#view-scripts .panel'),search=document.querySelector('#scriptSearch'),scriptArea=document.querySelector('#scriptArea');
if(!panel||!search||!scriptArea)return;
const wrap=document.createElement('section');wrap.id='kbImportedLibrary';
wrap.className='knowledge-document-library';
wrap.innerHTML='<h3>Artigos da biblioteca</h3><p class="hint" id="kbLocalStatus" aria-live="polite">Carregando os artigos da Base de Conhecimento...</p><div id="kbLocalResults"></div>';
scriptArea.before(wrap);
const config=document.createElement('button');config.type='button';config.textContent='Configurar conexão da biblioteca';config.className='btn';
config.onclick=()=>{const value=prompt('Endereço autorizado do Apps Script (HTTPS, terminado em /exec)',localStorage.getItem('tjes_apps_script_endpoint')||'');if(value===null)return;if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(value.trim())){alert('Endereço inválido');return}localStorage.setItem('tjes_apps_script_endpoint',value.trim());location.reload()};
wrap.append(config);
const status=wrap.querySelector('#kbLocalStatus'),results=wrap.querySelector('#kbLocalResults');
const sidebar=document.querySelector('#kbSide'),sideSearch=document.querySelector('#kbSearch');
const sideLibrary=document.createElement('section');
sideLibrary.id='kbSideImportedResults';
sideLibrary.setAttribute('aria-label','Artigos encontrados na biblioteca');
sideLibrary.innerHTML='<h3>Artigos encontrados</h3><p class="kb-small" id="kbSideImportedStatus" aria-live="polite"></p><div id="kbSideImportedItems"></div>';
const sideStatus=sideLibrary.querySelector('#kbSideImportedStatus'),sideItems=sideLibrary.querySelector('#kbSideImportedItems');
if(sidebar)sidebar.append(sideLibrary);

const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
let articles=[],indexed=[],error=false,searchTimer=null;
const summaryInput=document.querySelector('#ticketForm [name="problema"]');
const stopWords=new Set(['para','como','com','uma','uns','das','dos','que','por','de','da','do','em','na','no','um','ao','aos','incidente','solicitacao','solicitar','usuario','usuaria','requerente','problema','sistema','erro','preciso','precisa','gostaria','informando','relata','relatando','acesso','realizar','fazer','esta','estao','tem','ter','mais','qual','quando','durante']);
const synonymGroups=[
 ['senha','reset','redefinir','redefinicao','recuperar','recuperacao','troca senha','esqueceu senha','alterar senha','desbloquear senha'],
 ['login','logon','logar','autenticacao','autenticar','entrar','conectar','conexao','credenciais'],
 ['bloqueio','bloqueado','bloqueada','desbloqueio','desbloquear','intrusao','conta travada'],
 ['pje','processo judicial eletronico','pjeoffice','assinador','assinatura digital'],
 ['certificado digital','token','cartao criptografico','certificacao','icp brasil','assinatura digital'],
 ['email','e-mail','correio eletronico','webmail','groupwise','caixa postal','mensagem eletronica'],
 ['impressora','impressao','imprimir','toner','fotocondutor','papel','fila de impressao'],
 ['rede','internet','wifi','wi-fi','conectividade','sem conexao','ethernet','proxy'],
 ['lento','lentidao','travando','travamento','demora','nao responde','congelando'],
 ['instalar','instalacao','reinstalar','configurar','configuracao','atualizar','atualizacao'],
 ['cadastro','cadastrar','inclusao','incluir','criar usuario','novo usuario'],
 ['permissao','perfil','habilitacao','liberacao','conceder acesso','autorizacao'],
 ['navegador','browser','firefox','mozilla','chrome','google chrome','edge'],
 ['chamado','ticket','assyst','central de servicos','service desk','atendimento'],
 ['sei','sistema eletronico de informacoes','processo administrativo'],
 ['documento','arquivo','anexo','pdf','digitalizar','digitalizacao'],
 ['telefone','ramal','telefonia','ligacao','aparelho telefonico'],
 ['erro 403','403','acesso negado','sem permissao'],
 ['erro 404','404','pagina nao encontrada','link quebrado']
];
const synonymMap=new Map();
for(const group of synonymGroups){
 const terms=[...new Set(group.flatMap(s=>normalize(s).split(/[^a-z0-9]+/).filter(x=>x.length>=4)))];
 for(const term of terms){
  if(!synonymMap.has(term))synonymMap.set(term,new Set());
  for(const synonym of terms)if(synonym!==term)synonymMap.get(term).add(synonym);
 }
}
function significantTerms(value){
 return [...new Set(normalize(value).split(/[^a-z0-9]+/).filter(w=>w.length>=3&&!stopWords.has(w)))].slice(0,12);
}
function articleSections(article){
 const text=String(article.text||'');
 const start=text.search(/\bPROBLEMA\b/i),solution=text.search(/\bSOLUÇÃO\b/i);
 const bodyStart=Math.max(0,start);
 const issue=start>=0?text.slice(bodyStart+8,solution>start?solution:bodyStart+1200):'';
 const header=text.slice(0,Math.max(0,start>=0?start:450)).replace(/\b(GSC|CRIADO EM|PUBLICADO EM|VISUALIZAÇÕES|USOS|ÚLTIMA VISUALIZAÇÃO)\b/gi,' ');
 return {issue:normalize(issue.slice(0,1800)),header:normalize(header.slice(0,500))};
}
function makeEntry(article){
 const sections=articleSections(article),heading=articleHeading(article);
 const primary=normalize(String(article.key||'').split('|')[0]+' '+heading+' '+sections.header);
 const category=normalize(String(article.category||'')+' '+String(article.group||''));
 return {article,head:primary,group:category,issue:sections.issue,body:normalize(article.text)};
}
function relevance(entry,query,terms){
 let score=0,matched=0;
 if(entry.head.includes(query))score+=125;
 if(entry.issue.includes(query))score+=105;
 if(entry.group.includes(query))score+=45;
 for(const term of terms){
  if(entry.head.includes(term)){score+=32;matched++;continue}
  if(entry.issue.includes(term)){score+=25;matched++;continue}
  if(entry.group.includes(term)){score+=14;matched++;continue}
  if(entry.body.includes(term)){score+=4;matched++;continue}
  const alternatives=synonymMap.get(term);
  if(alternatives){
   let best=0;
   for(const alias of alternatives){
    if(entry.head.includes(alias)){best=12;break}
    if(entry.issue.includes(alias))best=Math.max(best,10);
    else if(entry.body.includes(alias))best=Math.max(best,2);
   }
   if(best){score+=best;matched++}
  }
 }
 if(terms.length>=3&&matched<2&&!entry.head.includes(query)&&!entry.issue.includes(query))return 0;
 return score+(matched===terms.length&&matched>1?20:0);
}
function readAll(){return new Promise((resolve,reject)=>{
 const opening=indexedDB.open(DB,1);
 opening.onupgradeneeded=()=>{if(!opening.result.objectStoreNames.contains(STORE))opening.result.createObjectStore(STORE,{keyPath:'key'})};
 opening.onerror=()=>reject(opening.error);
 opening.onsuccess=()=>{const db=opening.result;const tx=db.transaction(STORE,'readonly');
 const request=tx.objectStore(STORE).getAll();request.onsuccess=()=>resolve(request.result||[]);request.onerror=()=>reject(request.error);tx.oncomplete=()=>db.close();};
});}
// A base central é a fonte preferencial. A cópia distribuída com o site
// continua disponível para primeira abertura sem rede. A última versão válida
// é guardada no IndexedDB para futuras sessões offline.
const KNOWLEDGE_REMOTE=()=>{const url=localStorage.getItem('tjes_apps_script_endpoint')||'';if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url))throw Error('Endpoint Apps Script não configurado');return url};
const VERSION_KEY='tjes_kb_sheets_snapshot_v1';
function normalizeArticles(payload){
 if(payload?.version!==1||!Array.isArray(payload.records)||payload.records.length<1||payload.records.length>10000)throw Error('Índice da biblioteca inválido');
 const unique=new Set();
 return payload.records.map((record,i)=>{
  if(!record||typeof record!=='object'||typeof record.id!=='string'||!/^[A-Z0-9_-]{2,32}$/i.test(record.id)||typeof record.text!=='string'||record.text.length>100000||unique.has(record.id.toUpperCase()))throw Error('Artigo inválido '+i);
  unique.add(record.id.toUpperCase());
  return {key:record.id+'|'+(record.path||i),title:String(record.title||record.id),category:String(record.category||''),group:String(record.group||''),pages:Number(record.pages)||0,text:record.text};
 });
}
async function fetchJson(url){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 try{const response=await fetch(url,{cache:'no-store',signal:controller.signal});if(!response.ok)throw Error('HTTP '+response.status);return await response.json()}
 finally{clearTimeout(timer)}
}
function writeAll(rows){
 return new Promise((resolve,reject)=>{
  const opening=indexedDB.open(DB,1);
  opening.onupgradeneeded=()=>{if(!opening.result.objectStoreNames.contains(STORE))opening.result.createObjectStore(STORE,{keyPath:'key'})};
  opening.onerror=()=>reject(opening.error);
  opening.onsuccess=()=>{
   const db=opening.result,tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE);
   tx.oncomplete=()=>{db.close();resolve()};
   tx.onerror=()=>{db.close();reject(tx.error||Error('Não foi possível gravar a biblioteca'))};
   store.clear();for(const row of rows)store.put(row);
  };
 });
}
function validCachedArticles(rows){
 if(!Array.isArray(rows)||rows.length<1||rows.length>10000)return false;
 const seen=new Set();
 for(const r of rows){
  if(!r||typeof r.key!=='string'||!/^[A-Z0-9_-]{2,32}\|/i.test(r.key)||
     typeof r.text!=='string'||r.text.length>100000||seen.has(r.key))return false;
  seen.add(r.key);
 }
 return true;
}
async function verifySnapshotHash(records,expected){const canonical=records.map(r=>({id:r.id,title:r.title,category:r.category,group:r.group,path:r.path,pages:r.pages,text:r.text}));const bytes=new TextEncoder().encode(JSON.stringify(canonical));const digest=await crypto.subtle.digest('SHA-256',bytes);const actual=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');if(actual!==expected)throw Error('Integridade SHA-256 inválida');}
async function loadArticles(){
 let cached=[];
 try{cached=await readAll();if(!validCachedArticles(cached))cached=[]}catch(error){console.warn('TJES: cache de artigos indisponível',error)}
 // Rede: somente usa uma edição se o manifesto e o conteúdo forem compatíveis.
 try{
  const manifest=await fetchJson(KNOWLEDGE_REMOTE()+'?action=version');
  if(manifest.schemaVersion!==1||!Number.isSafeInteger(manifest.contentVersion)||manifest.contentVersion<1||manifest.dataFile!=='biblioteca-tjes.json'||(!Number.isSafeInteger(manifest.recordCount)||manifest.recordCount<1||manifest.recordCount>10000))throw Error('Manifesto central inválido');
  const previous=localStorage.getItem(VERSION_KEY)||'';
  if(cached.length===manifest.recordCount&&previous===manifest.contentVersion+':'+manifest.contentHash&&/^[a-f0-9]{64}$/.test(manifest.contentHash||'')){
   status.textContent='Biblioteca central v'+manifest.contentVersion+' disponível neste navegador, inclusive offline.';
   return cached;
  }
  const payload=await fetchJson(KNOWLEDGE_REMOTE()+'?action=library');
  if(payload.testMode!==false||payload.contentVersion!==manifest.contentVersion||payload.contentHash!==manifest.contentHash||! /^[a-f0-9]{64}$/.test(manifest.contentHash||''))throw Error('Snapshot divergente');
  await verifySnapshotHash(payload.records,manifest.contentHash);
  const rows=normalizeArticles(payload);
  if(rows.length!==manifest.recordCount)throw Error('Quantidade de artigos não corresponde ao manifesto');
  try{await writeAll(rows);localStorage.setItem(VERSION_KEY,manifest.contentVersion+':'+manifest.contentHash)}
  catch(error){console.warn('TJES: não foi possível armazenar a biblioteca',error)}
  status.textContent='Biblioteca central atualizada: '+rows.length+' artigos (versão '+manifest.contentVersion+').';
  return rows;
 }catch(error){console.warn('TJES: fonte central indisponível',error.message)}
 // O conteúdo já salvo prevalece sobre a cópia de fábrica caso esteja offline.
 if(cached.length){status.textContent='Sem conexão com a base central: utilizando '+cached.length+' artigos em cache.';return cached}
 try{
  const payload=await fetchJson('./biblioteca-tjes.json');
  const rows=normalizeArticles(payload);
  try{await writeAll(rows);localStorage.removeItem(VERSION_KEY)}catch(error){console.warn('TJES: sem cache persistente',error)}
  status.textContent='Biblioteca de contingência incluída com o site: '+rows.length+' artigos.';
  return rows;
 }catch(error){throw Error('A biblioteca não pôde ser carregada: '+error.message)}
}
function articleHeading(article){
 const lines=String(article.text||'').split('\n').map(s=>s.trim()).filter(Boolean);
 const code=String(article.key||'').split('|')[0];
 const first=lines.findIndex(line=>line.startsWith(code));
 const relevant=lines.slice(first<0?0:first+1);
 const parts=[];
 for(const line of relevant){
  if(/^(GSC|CRIADO EM|PUBLICADO|VISUALIZAÇÕES|PROBLEMA|SOLUÇÃO|AMBIENTE|CAUSA|—)/i.test(line))break;
  if(/^(faq|cat\d+)$/i.test(line))break;
  if(line.length<180)parts.push(line);
  if(parts.length===2)break;
 }
 return parts.join(' ').trim()||String(article.title||code).replace(/^[A-Z0-9]+\s*[·–—-]\s*(CONHECIMENTO|OUTRO)\s*$/i,'')||code;
}
function render(){
 results.replaceChildren();
 const manual=normalize(search.value.trim());
 const summary=summaryInput?normalize(summaryInput.value.trim()):'';
 const q=manual||summary;
 if(error){status.textContent='Não foi possível carregar a biblioteca. Atualize a página e tente novamente.';return}
 if(!articles.length){status.textContent='Artigos indisponíveis. Os modelos da Base de Conhecimento continuam acessíveis abaixo.';return}
 if(q.length<3){status.textContent=articles.length+' artigos disponíveis na Base de Conhecimento. Digite um resumo ou pesquise por título, código ou assunto.';return}
 const terms=significantTerms(q);
 if(!terms.length){status.textContent='Escreva um assunto mais específico para encontrar artigos.';return}
 const matches=[];
 for(const entry of indexed){
  const score=relevance(entry,q,terms);
  if(score>0)matches.push({r:entry.article,score});
 }
 matches.sort((a,b)=>b.score-a.score);
 matches.length=Math.min(matches.length,20);
 status.textContent=matches.length+' artigo(s) sugeridos '+(manual?'pela pesquisa':'pelo resumo')+' (máximo 20).';
 for(const {r} of matches){
  const card=document.createElement('div');card.className='script';
  const top=document.createElement('div');top.className='row between';
  const title=document.createElement('strong');title.textContent=(String(r.key||'').split('|')[0]||'Artigo')+' — '+articleHeading(r);
  const copy=document.createElement('button');copy.type='button';copy.textContent='Copiar texto';
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(String(r.text||''));copy.textContent='Copiado'}catch{copy.textContent='Não foi possível copiar'}};
  top.append(title,copy);card.append(top);
  const metadata=document.createElement('p');metadata.className='knowledge-summary';metadata.textContent=[r.category,r.group,r.pages?r.pages+' página(s)':''].filter(Boolean).join(' • ');
  card.append(metadata);
  const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Consultar conteúdo do artigo';
  const body=document.createElement('pre');body.textContent=String(r.text||'Documento sem texto pesquisável').slice(0,45000);
  details.append(summary,body);card.append(details);results.append(card);
 }
}

function renderSideLibrary(){
 if(!sidebar)return;
 const manual=normalize(sideSearch?.value.trim()||'');
 const summary=normalize(summaryInput?.value.trim()||'');
 const query=manual||summary;
 sideItems.replaceChildren();
 if(error||!indexed.length){sideLibrary.hidden=true;return}
 if(query.length<3){sideLibrary.hidden=true;return}
 const terms=significantTerms(query);
 if(!terms.length){sideLibrary.hidden=true;return}
 const found=[];
 for(const entry of indexed){
  const score=relevance(entry,query,terms);
  if(score>0)found.push({article:entry.article,score});
 }
 found.sort((a,b)=>b.score-a.score);
 sideLibrary.hidden=false;
 sideStatus.textContent=found.length+' artigo(s) encontrado(s). Role a lista para ver todos.';
 if(!found.length){sideItems.textContent='Nenhum artigo encontrado para este termo.';return}
 const fragment=document.createDocumentFragment();
 for(const {article} of found){
  const details=document.createElement('details');details.className='kb-side-article';
  const heading=document.createElement('summary');
  heading.textContent=(String(article.key||'').split('|')[0]||'Artigo')+' — '+articleHeading(article);
  const info=document.createElement('small');info.textContent=[article.category,article.group].filter(Boolean).join(' • ');
  const pre=document.createElement('pre');pre.textContent=String(article.text||'').slice(0,45000);
  const copy=document.createElement('button');copy.type='button';copy.textContent='Copiar texto';
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(String(article.text||''));copy.textContent='Copiado!'}catch{copy.textContent='Falha ao copiar'}};
  details.append(heading,info,pre,copy);fragment.append(details);
 }
 sideItems.append(fragment);
}

/* Converte artigos documentais em modelos padrão, sem alterar os documentos originais. */
const libraryAddedTitles=new Set();
window.tjesLibraryModelTitles=libraryAddedTitles;
function extractLibraryPart(text,heading,nextHeading){
 const start=new RegExp('(?:^|\\n)\\s*'+heading+'\\s*\\n','i').exec(text);
 if(!start)return '';
 const rest=text.slice(start.index+start[0].length);
 const end=new RegExp('(?:^|\\n)\\s*(?:'+nextHeading+'|GSC|SATE\\d{4}\\s*[—-]\\s*Base de Conhecimento)\\s*(?:\\n|$)','i').exec(rest);
 return (end?rest.slice(0,end.index):rest).trim().replace(/[ \t]+/g,' ').slice(0,7000);
}
function registerLibraryModels(){
 if(typeof scripts==='undefined'||typeof KB_TAGS==='undefined'||typeof KB_SUMMARIES==='undefined')return;
 libraryAddedTitles.clear();
 const existingCodes=new Set(scripts.map(([title])=>(String(title).match(/\bSATE\d{4}\b/i)||[])[0]?.toUpperCase()).filter(Boolean));
 const existingTitles=new Set(scripts.map(([title])=>title));
 let added=0;
 for(const article of articles){
  const code=String(article.key||'').split('|')[0].toUpperCase();
  if(existingCodes.has(code))continue;
  const heading=articleHeading(article).replace(/\s+/g,' ').trim();
  const title=code+' — '+heading.slice(0,140);
  if(existingTitles.has(title))continue;
  const problem=extractLibraryPart(article.text,'PROBLEMA','SOLUÇÃO|CAUSA|AMBIENTE');
  const solution=extractLibraryPart(article.text,'SOLUÇÃO','PROBLEMA|CAUSA|AMBIENTE');
  const description=(
   'Atendimento relacionado a '+heading+'.\n'+
   (problem?'\nInformações descritas na base '+code+':\n'+problem+'\n':'')+
   '\nDetalhes informados pelo usuário: [DETALHES].\n'+
   'Registrar apenas informações confirmadas durante o atendimento.'
  ).slice(0,14000);
  scripts.push([title,description]);
  KB_SUMMARIES[title]=heading.slice(0,250);
  KB_TAGS.push([title,[code,article.category,article.group,...heading.split(/\s+/).filter(x=>x.length>3).slice(0,12)].filter(Boolean)]);
  // A solução original fica disponível no artigo; não é marcada como executada.
  if(solution)KB_RESOLUTIONS[title]='Orientação de referência da base '+code+' (confirme cada ação antes de registrar como realizada):\n'+solution.slice(0,6500)+'\n\nTratativa efetivamente realizada: [TRATATIVA].';
  libraryAddedTitles.add(title);existingCodes.add(code);existingTitles.add(title);added++;
 }
 if(typeof invalidateKbSearchIndex==='function')invalidateKbSearchIndex();
 if(typeof kbRender==='function')kbRender();
 if(typeof renderScripts==='function')renderScripts();
 return added;
}
window.tjesRefreshArticleModels=registerLibraryModels;

function scheduleRender(){if(searchTimer!==null)clearTimeout(searchTimer);searchTimer=setTimeout(()=>{searchTimer=null;render();renderSideLibrary()},130)}
search.addEventListener('input',scheduleRender);
if(sideSearch)sideSearch.addEventListener('input',scheduleRender);
if(summaryInput)summaryInput.addEventListener('input',scheduleRender);
loadArticles().then(rows=>{articles=rows;indexed=rows.map(makeEntry);registerLibraryModels();render();renderSideLibrary()}).catch(()=>{error=true;render();renderSideLibrary()});
})();
