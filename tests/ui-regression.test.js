const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('index.html','utf8');
const ui=fs.readFileSync('ui-polish.js','utf8');
const patterns=JSON.parse(fs.readFileSync('assistente-padroes.json','utf8'));
const library=JSON.parse(fs.readFileSync('biblioteca-tjes.json','utf8'));

test('preserva as áreas principais do sistema',()=>{
 for(const id of ['view-dashboard','view-form','view-list','view-scripts','view-backup','kbSide','ticketAttachmentDialog','txtPreviewDialog']) assert.ok(html.includes('id="'+id+'"'),id);
});
test('preserva exportação TXT, ZIP e cópia ampliada',()=>{
 for(const id of ['txtExportAll','txtExportSelected','zipExportSelected','txtPreview','txtCopyPreview','txtSelectVisible']) assert.ok(html.includes('id="'+id+'"'),id);
 assert.ok(html.includes('ticket-export-zip.js'));
 assert.ok(html.includes('ticket-attachments.js'));
});
test('preserva modelos locais e distinção Chefia/Chefiado',()=>{
 assert.equal(patterns.source,'assistente-tjes-assyst');
 assert.ok(patterns.procedures.length>=4);
 const reset=patterns.procedures.find(x=>x.id==='reset-senha-1840');
 assert.deepEqual(reset.variants.map(x=>x.role),['Chefia','Chefiado']);
});
test('preserva biblioteca com 472 IDs únicos',()=>{
 assert.equal(library.version,1);
 assert.ok(Array.isArray(library.records));
 assert.equal(new Set(library.records.map(x=>x.id)).size,library.records.length);
 assert.equal(library.records.length,472);
});
test('carrega polimento visual local com gráficos e ícones próprios',()=>{
 assert.ok(html.includes('ui-polish.js'));
 for(const token of ['tjesDashboardCharts','Situação de lançamento','Chamados por categoria','function icon']) assert.ok(ui.includes(token),token);
 assert.equal(ui.includes('http://'),false);
 assert.equal(ui.includes('https://'),false);
});
test('mantém operação offline e sem chamadas de rede',()=>{
 assert.ok(html.includes('tjes_offline_plain_v05'));
 assert.ok(html.includes('Sem integração com o Assyst'));
 assert.ok(ui.includes('localDay'));
 assert.equal(/fetch\\s*\\(/.test(ui),false);
});
