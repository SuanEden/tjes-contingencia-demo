const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('index.html','utf8');
const ui=fs.readFileSync('ui-polish.js','utf8');
const patterns=JSON.parse(fs.readFileSync('assistente-padroes.json','utf8'));
const library=JSON.parse(fs.readFileSync('biblioteca-tjes.json','utf8'));

test('preserva as áreas principais do sistema',()=>{
 for(const id of ['view-dashboard','view-form','view-list','view-scripts','view-backup','kbSide','ticketAttachmentDialog','txtPreviewDialog']) assert.match(html,new RegExp('id="'+id+'"'));
});
test('preserva exportação TXT, ZIP e cópia ampliada',()=>{
 for(const id of ['txtExportAll','txtExportSelected','zipExportSelected','txtPreview','txtCopyPreview','txtSelectVisible']) assert.match(html,new RegExp('id="'+id+'"'));
 for(const file of ['ticket-export-zip.js','ticket-attachments.js']) assert.match(html,new RegExp(file.replace('.','\\.')+'\\?v='));
});
test('preserva modelos locais e distinção Chefia/Chefiado',()=>{
 assert.equal(patterns.source,'assistente-tjes-assyst');
 assert.ok(patterns.procedures.length>=4);
 const reset=patterns.procedures.find(x=>x.id==='reset-senha-1840');
 assert.deepEqual(reset.variants.map(x=>x.role),['Chefia','Chefiado']);
});
test('preserva biblioteca com IDs únicos',()=>{
 assert.equal(library.version,1);
 assert.ok(Array.isArray(library.records));
 assert.equal(new Set(library.records.map(x=>x.id)).size,library.records.length);
 assert.equal(library.records.length,472);
});
test('carrega polimento visual local e mantém navegação sem CDN',()=>{
 assert.match(html,/ui-polish\\.js/);
 assert.match(ui,/tjesDashboardCharts/);
 assert.match(ui,/Situação de lançamento/);
 assert.match(ui,/Chamados por categoria/);
 assert.match(ui,/function icon/);
 assert.doesNotMatch(ui,/https?:\\/\\//);
});
test('não altera integração nem persiste dados em servidor',()=>{
 assert.match(html,/tjes_offline_plain_v05/);
 assert.match(html,/Sem integração com o Assyst/);
 assert.match(ui,/localDay/);
 assert.equal(/fetch\\s*\\(/.test(ui),false);
});
