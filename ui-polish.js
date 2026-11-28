(function(){
'use strict';
const $=s=>document.querySelector(s);
const icons={
 dashboard:'<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/>',
 form:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
 list:'<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/>',
 book:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/>',
 backup:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
 moon:'<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
 download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'
};
function icon(name){return '<svg class="ui-icon" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[name]||icons.list)+'</svg>'}
function addIcon(el,name){if(!el||el.querySelector('.ui-icon'))return;el.insertAdjacentHTML('afterbegin',icon(name));el.classList.add('has-ui-icon')}
function setupIcons(){
 const nav=[['.nav[onclick*="dashboard"]','dashboard'],['.nav[onclick*="form"]','form'],['.nav[onclick*="list"]','list'],['.nav[onclick*="scripts"]','book'],['.nav[onclick*="backup"]','backup']];
 nav.forEach(([selector,name])=>addIcon($(selector),name));
 addIcon($('#themeToggle'),document.documentElement.dataset.theme==='dark'?'sun':'moon');
 [['#dashboardNew','plus'],['#dailyCopy','copy'],['#addPanel','plus'],['#zipExportSelected','download'],['#txtExportAll','download'],['#txtExportSelected','download'],['#txtPreview','copy'],['#txtSelectVisible','list'],['#exportBtn','download'],['#importBtn','backup'],['#kbSearch','search']].forEach(([s,n])=>addIcon($(s),n));
}
function category(ticket){
 const q=String(ticket.problema||'').toLocaleLowerCase('pt-BR');
 if(/pje|processo judicial|pjeoffice/.test(q))return 'PJe';
 if(/senha|login|acesso|autentic|bloque/.test(q))return 'Senha / acesso';
 if(/certificado|token|assinatura/.test(q))return 'Certificado';
 if(/impress|monitor|computador|mouse|teclado/.test(q))return 'Equipamento';
 if(/internet|rede|vpn|wifi|conex/.test(q))return 'Rede';
 return 'Outros';
}
function transferStatus(ticket){
 return window.tjesEnhance?.readTransfer?.(ticket.id)?.status||'Pendente';
}
function barRows(entries,total){
 if(!entries.length)return '<p class="ui-chart-empty">Nenhum registro para o período selecionado.</p>';
 return entries.map(([label,value])=>'<div class="ui-bar-row"><div class="ui-bar-label"><span>'+label+'</span><strong>'+value+'</strong></div><div class="ui-bar-track"><span style="width:'+Math.max(0,Math.min(100,total?value/total*100:0))+'%"></span></div></div>').join('');
}
function renderCharts(){
 const host=$('#tjesDashboardCharts');if(!host)return;
 const all=Array.isArray(data?.tickets)?data.tickets:[];
 const day=$('#dashboardDate')?.value||'';
 const filtered=all.filter(t=>!day||(t.created&&!Number.isNaN(new Date(t.created).getTime())&&localDay(new Date(t.created))===day));
 const statusNames=['Pendente','Lançado','Conferido'];
 const statuses=statusNames.map(name=>[name,filtered.filter(t=>transferStatus(t)===name).length]);
 const tally={};filtered.forEach(t=>{const name=category(t);tally[name]=(tally[name]||0)+1});
 const categories=Object.entries(tally).sort((a,b)=>b[1]-a[1]);
 const maxCategory=Math.max(1,...categories.map(x=>x[1]));
 const markup='<article class="ui-chart-card"><div class="ui-chart-heading"><span class="ui-chart-icon">'+icon('list')+'</span><div><strong>Situação de lançamento</strong><small>Controle local do Assyst</small></div></div><div class="ui-chart-rows">'+barRows(statuses,Math.max(1,filtered.length))+'</div></article>'+
 '<article class="ui-chart-card"><div class="ui-chart-heading"><span class="ui-chart-icon">'+icon('dashboard')+'</span><div><strong>Chamados por categoria</strong><small>Classificação estimada pelo resumo</small></div></div><div class="ui-chart-rows">'+barRows(categories,maxCategory)+'</div></article>';
 if(host.innerHTML!==markup)host.innerHTML=markup;
}
function addChartRegion(){
 const dash=$('#view-dashboard');if(!dash||$('#tjesDashboardCharts'))return;
 const region=document.createElement('section');region.id='tjesDashboardCharts';region.className='ui-charts-grid';region.setAttribute('aria-label','Gráficos dos atendimentos');
 const anchor=$('#tjesDashboardExtras')||dash.querySelector('.dash-overview');
 if(anchor)anchor.insertAdjacentElement('afterend',region);else dash.prepend(region);
}
function addEmptyState(){
 const tbody=$('#rows');if(!tbody)return;
 const visible=[...tbody.querySelectorAll('tr')].filter(tr=>!tr.hidden);
 let empty=$('#uiListEmpty');
 if(!visible.length){
  if(!empty){empty=document.createElement('div');empty.id='uiListEmpty';empty.className='ui-list-empty';empty.innerHTML=icon('search')+'<strong>Nenhum atendimento encontrado</strong><span>Altere a pesquisa ou o filtro de data.</span>';tbody.closest('.tablewrap')?.append(empty)}
 }else empty?.remove();
}
function applyStyles(){
 if($('#tjesUiPolishStyles'))return;
 const style=document.createElement('style');style.id='tjesUiPolishStyles';
 style.textContent=`
 .ui-icon{display:inline-block;vertical-align:middle;flex:0 0 auto}.nav.has-ui-icon{display:flex;align-items:center;gap:10px}.nav .ui-icon{width:18px;height:18px;opacity:.82}.nav.active .ui-icon{opacity:1}
 button.has-ui-icon{display:inline-flex;align-items:center;justify-content:center;gap:7px}.button:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid #4b9bd0;outline-offset:2px}
 .ui-charts-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:0 0 16px}.ui-chart-card{min-width:0;background:var(--ui-card,#fff);border:1px solid var(--ui-border,#d6e0e9);border-radius:9px;padding:15px;box-shadow:0 2px 8px #163c590c}.ui-chart-heading{display:flex;align-items:center;gap:10px;margin-bottom:14px}.ui-chart-heading strong,.ui-chart-heading small{display:block}.ui-chart-heading strong{font-size:13px}.ui-chart-heading small{font-size:11px;color:var(--ui-muted,#68798a);margin-top:3px}.ui-chart-icon{display:grid;place-items:center;width:34px;height:34px;border-radius:9px;background:#e8f2fa;color:#246b99}.ui-chart-rows{display:grid;gap:12px}.ui-bar-row{display:grid;gap:5px}.ui-bar-label{display:flex;justify-content:space-between;gap:8px;font-size:12px}.ui-bar-label strong{font-variant-numeric:tabular-nums}.ui-bar-track{height:8px;border-radius:20px;background:#e9eef3;overflow:hidden}.ui-bar-track span{display:block;height:100%;border-radius:20px;background:linear-gradient(90deg,#1c6b9f,#69a9cf)}.ui-chart-empty{font-size:12px;color:var(--ui-muted,#68798a);margin:4px 0}
 #view-list .tablewrap{border:1px solid var(--ui-border,#d6e0e9);border-radius:8px}#view-list table thead th{position:sticky;top:0;z-index:1;box-shadow:0 1px 0 #dce5ed}#view-list tbody tr:nth-child(even){background:#f7fafd}#view-list tbody tr:hover{background:#eaf4fb}#view-list tbody tr[hidden]{display:none}
 .ui-list-empty{display:flex;align-items:center;justify-content:center;flex-direction:column;gap:7px;padding:26px 12px;color:var(--ui-muted,#68798a);font-size:12px}.ui-list-empty .ui-icon{width:22px;height:22px}.ui-list-empty strong{color:inherit;font-size:13px}
 .txt-export-actions{padding:10px;background:#f6f9fc;border:1px solid #e0e8ef;border-radius:8px}.txt-export-actions button{min-height:36px}
 html[data-theme="dark"] .ui-chart-card{--ui-card:#192a3b;--ui-border:#345066;--ui-muted:#a9bfd3;color:#e3edf7;box-shadow:none}html[data-theme="dark"] .ui-chart-icon{background:#25445d;color:#bfe5ff}html[data-theme="dark"] .ui-bar-track{background:#30475c}html[data-theme="dark"] #view-list tbody tr:nth-child(even){background:#1a2d40}html[data-theme="dark"] #view-list tbody tr:hover{background:#274761}html[data-theme="dark"] #view-list table thead th{box-shadow:0 1px 0 #35516a}html[data-theme="dark"] .txt-export-actions{background:#172a3d;border-color:#35516a}
 @media(max-width:760px){.ui-charts-grid{grid-template-columns:1fr}.ui-chart-card{padding:13px}.txt-export-actions{align-items:stretch}.txt-export-actions button{flex:1 1 145px}}
 @media(prefers-reduced-motion:no-preference){.ui-chart-card,.dashcard{transition:box-shadow .15s ease,transform .15s ease}.ui-chart-card:hover{box-shadow:0 5px 18px #163c5918;transform:translateY(-1px)}}
 `;
 document.head.append(style);
}
function refresh(){setupIcons();renderCharts();addEmptyState()}
applyStyles();addChartRegion();refresh();
$('#dashboardDate')?.addEventListener('change',refresh);
$('#themeToggle')?.addEventListener('click',()=>{setTimeout(refresh,0)});
$('#tjesTransferFilter')?.addEventListener('change',refresh);
$('#tjesCategoryFilter')?.addEventListener('change',refresh);
const dash=$('#view-dashboard'),list=$('#view-list');
if(dash&&typeof MutationObserver!=='undefined')new MutationObserver(refresh).observe(dash,{childList:true,subtree:true});
if(list&&typeof MutationObserver!=='undefined')new MutationObserver(addEmptyState).observe(list,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
window.tjesUiPolish={refresh,renderCharts};
})();