const test=require('node:test');
const assert=require('node:assert/strict');
const home=require('../panel-home.js');
const command=require('../panel-command.js');

const complete={_id:'a',title:'Praia',image:'https://fotos.test/a.jpg',url:'https://mapa.test',description:'Uma praia tranquila para o fim de tarde.'};
test('pending lists only visible items that miss something visitors need',()=>{
 const content={stays:[{...complete,_id:'h',description:'sdvsdvsd'}],destinations:[complete,{...complete,_id:'b',image:'',url:''},{title:'Rascunho',active:false}],products:[{...complete,_id:'p',url:'',links:[{url:'https://loja.test'}]}],highlights:[],socials:[{label:'Instagram',url:''}]};
 const rows=home.pending(content);
 assert.deepEqual(rows.map(row=>[row.ref,row.reasons]),[['b',['sem foto','sem link']],['h',['descrição muito curta']],['legacy:0',['sem link']]]);
});
test('pending respects permissions and reports photos that stopped loading',()=>{
 const content={stays:[{title:''}],destinations:[complete]};
 assert.deepEqual(home.pending(content,{can:view=>view==='destinations'}),[]);
 assert.deepEqual(home.pending(content,{can:view=>view==='destinations',broken:()=>true})[0].reasons,['a foto não abre']);
});
test('quick search ignores accents, needs every word and prefers names that start with the query',()=>{
 const entries=[{label:'Adicionar destino',group:'Criar'},{label:'Destinos',group:'MegaBio'},{label:'Perfil e aparência',group:'MegaBio'}];
 assert.deepEqual(command.match(entries,'dest').map(entry=>entry.label),['Destinos','Adicionar destino']);
 assert.deepEqual(command.match(entries,'aparencia megabio').map(entry=>entry.label),['Perfil e aparência']);
 assert.deepEqual(command.match(entries,'nada'),[]);
});
