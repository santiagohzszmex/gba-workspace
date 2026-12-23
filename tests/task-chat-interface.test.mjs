// Workspace 1.8.0 Labradorita · Conversación tipo chat en cada asignación (sin navegador).
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import path from 'node:path';import {pathToFileURL} from 'node:url';
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {build} from 'esbuild';
import {CHAT_KINDS,alreadySent,chatDay,chatDays,chatMessages,chatTime,collapseChatNotices,hasContent,mergeMessages,missingImages,onlyTalked,sameMessages,syncSince,taskChanged} from '../src/workspace/chatModel.mjs';
import {chatBox,forgetBoxes} from '../src/workspace/chatOutbox.mjs';
import {chatSync} from '../src/workspace/chatSync.mjs';
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++;};const ok=(v,m)=>{assert.ok(v,m);checks++;};

// Orden de chat: el más reciente abajo; sólo la asignación pedida.
const rows=[{id:'b',deliverable_id:'t1',created_at:'2026-11-11T18:02:00Z'},{id:'a',deliverable_id:'t1',created_at:'2026-11-11T18:01:00Z'},{id:'x',deliverable_id:'t2',created_at:'2026-11-11T18:00:00Z'},{id:'c',deliverable_id:'t1',created_at:'2026-11-11T18:02:00Z'}];
eq(chatMessages(rows,'t1').map(r=>r.id),['a','b','c']);eq(chatMessages(undefined,'t1'),[]);
// Hora: hoy sólo la hora; ayer «Ayer»; antes la fecha corta.
const now=new Date(2026,10,11,18,0);
ok(!/Ayer|nov/.test(chatTime(new Date(2026,10,11,9,5),now))&&/9:05/.test(chatTime(new Date(2026,10,11,9,5),now)));
ok(/^Ayer, /.test(chatTime(new Date(2026,10,10,22,0),now)));
ok(/^2 nov, /.test(chatTime(new Date(2026,10,2,10,0),now)));ok(/2025/.test(chatTime(new Date(2025,0,3,10,0),now)));eq(chatTime('no',now),'');
// Se envía con texto o con una imagen; no vacío.
const doc=content=>({type:'doc',content});
eq([hasContent(doc([{type:'paragraph',content:[{type:'text',text:'  '}]}])),hasContent(doc([{type:'paragraph',content:[{type:'text',text:'Hola'}]}])),hasContent(doc([{type:'originalImage',attrs:{assetId:'1'}}])),hasContent(null)],[false,true,true,false]);
eq([sameMessages([{id:'a',body:'x'}],[{id:'a',body:'x'}]),sameMessages([{id:'a',body:'x'}],[{id:'a',body:'y'}]),sameMessages([],[{id:'a'}])],[true,false,false]);
eq(Object.keys(CHAT_KINDS),['comment','changes','verified','qa_issue']);

// Días y mensajes seguidos: un solo nombre; se separa por persona, pausa de 5 minutos, versión o tipo.
const at=(h,m,d=11)=>new Date(2026,10,d,h,m).toISOString(),msg=(id,actor_id,created_at,extra={})=>({id,actor_id,created_at,kind:'comment',version_number:1,...extra});
eq([chatDay(at(9,0),now),chatDay(at(9,0,10),now),chatDay(at(9,0,2),now)],['Hoy','Ayer','lunes 2 de noviembre']);
const days=chatDays([msg('1','a',at(9,0,10)),msg('2','a',at(9,0)),msg('3','a',at(9,2)),msg('4','b',at(9,3)),msg('5','b',at(9,30)),msg('6','b',at(9,31),{version_number:2}),msg('7','b',at(9,32),{version_number:2,kind:'changes'})],now);
eq(days.map(day=>[day.label,day.groups.map(group=>group.messages.map(item=>item.id).join(''))]),[['Ayer',['1']],['Hoy',['23','4','5','6','7']]]);
// Sincronizar: une sin repetir, pide desde un poco antes del último y detecta imágenes sin ficha.
eq(mergeMessages([{id:'a',body:'x'}],[{id:'b'},{id:'a',body:'y'}]),[{id:'a',body:'y'},{id:'b'}]);
eq([syncSince([]),syncSince([msg('1','a','2026-11-11T18:02:00.000Z'),msg('2','a','2026-11-11T18:00:00.000Z')])],[null,'2026-11-11T18:00:00.000Z']);
const picture=id=>({type:'originalImage',attrs:{assetId:id}});eq(missingImages([{body_document:doc([picture('x'),picture('y')])},{body:'texto'},{body_document:doc([picture('y')])}],{x:{}}),['y']);
// Sólo plática: cambia la revisión y nada más.
const row={id:'t',title:'Portada',state:'in_progress',due_at:null,revision:4,updated_at:'1'};
eq([onlyTalked({...row,due_facts:1},{...row,revision:6,updated_at:'2'}),onlyTalked(row,{...row,revision:6,state:'review'}),onlyTalked(row,{...row,id:'u'}),onlyTalked(null,row)],[true,false,false,false]);
eq([taskChanged({code:'40001'}),taskChanged(Error('La asignación cambió; vuelve a cargar')),taskChanged(Error('El borrador cambió; vuelve a cargar')),taskChanged(null)],[true,true,false,false]);
// Tras un corte se busca si el mensaje sí llegó, para no duplicarlo.
const sentAt=Date.parse('2026-11-11T18:00:00Z'),saved=[msg('1','yo','2026-11-11T18:00:01Z',{body:'Hola'}),msg('2','otro','2026-11-11T18:00:01Z',{body:'Adiós'})];
eq([alreadySent(saved,'yo','Hola ',sentAt)?.id,alreadySent(saved,'yo','Adiós',sentAt),alreadySent(saved,'yo','Hola',sentAt+3600000)],['1',null,null]);
// Avisos: los mensajes sin leer de una asignación son uno; incidencias y leídos van aparte.
const notice=(id,deliverable_id,extra={})=>({id,deliverable_id,event_type:'conversation.updated',title:'Nuevo comentario en el trabajo',read_at:null,...extra});
eq(collapseChatNotices([notice('1','t1'),notice('2','t2'),notice('3','t1'),notice('4','t1',{read_at:'x'}),notice('5','t1',{title:'Nueva incidencia de calidad'}),{id:'6',deliverable_id:'t1',event_type:'deadline'}]).map(item=>item.ids),[['1','3'],['2'],['4'],['5'],['6']]);

// Lo escrito no se pierde: borrador, envío en orden, falla, reintento y recarga.
const store=new Map(),storage={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value),removeItem:key=>store.delete(key)},text=value=>doc([{type:'paragraph',content:[{type:'text',text:value}]}]);
let box=chatBox('yo','t1',storage);ok(chatBox('yo','t1',storage)===box&&chatBox('yo','t2',storage)!==box&&chatBox('otra','t1',storage)!==box);
box.draft(text('a medias'));forgetBoxes();box=chatBox('yo','t1',storage);eq(box.get().draft,text('a medias'));
const delivered=[];let online=true;const deliver=async item=>{await null;if(!online)throw Error('Failed to fetch');delivered.push([item.document.content[0].content[0].text,Boolean(item.tried)]);};
await Promise.all([box.send(text('uno'),deliver),box.send(text('dos'),deliver)]);eq([delivered.map(item=>item[0]),box.get(),store.size],[['uno','dos'],{draft:null,queue:[]},0]);
online=false;await box.send(text('tres'),deliver);await box.send(text('cuatro'),deliver);
eq(box.get().queue.map(item=>[item.state,Boolean(item.tried)]),[['failed',true],['failed',false]]);eq(delivered.length,2);
forgetBoxes();box=chatBox('yo','t1',storage);eq(box.get().queue.map(item=>item.state),['failed','failed']);
online=true;await box.retry(deliver);eq([delivered.slice(2),box.get().queue],[[['tres',true],['cuatro',true]],[]]);
online=false;await box.send(text('cinco'),deliver);box.discard(box.get().queue[0].id);eq([box.get().queue,store.size],[[],0]);forgetBoxes();

// Dos personas con un servidor de prueba que se comporta como el real: cada mensaje sube la revisión y rechaza la anterior.
{
 const server={task:{id:'t1',project_id:'p1',title:'Portada',state:'in_progress',revision:1,updated_at:'0'},comments:[],calls:0,cutAfter:false,cutBefore:false,race:0};
 let clock=Date.parse('2026-11-11T18:00:00Z');
 const db={from:table=>{const filters=[];const answer=()=>table==='workspace_deliverables'?{data:{...server.task},error:null}:{data:server.comments.filter(row=>filters.every(test=>test(row))),error:null};
  const query={select:()=>query,eq:(key,value)=>{filters.push(row=>row[key]===value);return query;},gte:(key,value)=>{filters.push(row=>row[key]>=value);return query;},order:()=>query,single:async()=>answer(),maybeSingle:async()=>answer(),then:(done,fail)=>Promise.resolve(answer()).then(done,fail)};return query;}};
 const post=(who,body,document)=>{server.task.revision++;server.task.updated_at=String(++clock);server.comments.push({id:`c${server.comments.length+1}`,deliverable_id:'t1',kind:'comment',actor_id:who,version_number:1,body,body_document:document,created_at:new Date(clock+=1000).toISOString()});};
 const person=who=>{let data={tasks:[{...server.task}],comments:[],documentOriginals:[]};
  const rpc=async(name,args)=>{server.calls++;if(name==='workspace_original_descriptor')return {id:args.p_id,mime_type:'image/png'};
   if(server.cutBefore)throw Error('Failed to fetch');if(server.race-->0)post('tercera','me adelanto');
   if(args.p_revision!==server.task.revision)throw Object.assign(Error('El entregable cambió; vuelve a cargarlo'),{code:'40001'});
   if(args.p_action==='comment.add')post(who,args.p_data.body,args.p_data.body_document);else server.task.revision++;
   if(server.cutAfter)throw Error('Failed to fetch');return {ok:true};};
  return {...chatSync({supabase:db,rpc,actorId:who,unitId:'u',latest:()=>data,update:change=>{data=change(data);},originals:()=>Object.fromEntries(data.documentOriginals.map(item=>[item.id,item]))}),rpc,get data(){return data;}};};
 const ana=person('ana'),luis=person('luis'),task={id:'t1',project_id:'p1'};
 await ana.sendMessage(task,text('¿Cómo vas?'));await luis.sendMessage(task,text('Bien'));await ana.sendMessage(task,text('Va'));
 eq(server.comments.map(row=>row.actor_id),['ana','luis','ana']);
 await luis.syncComments('t1');eq([luis.data.comments.length,luis.data.tasks[0].revision,server.task.revision],[3,1,4]);
 const same=luis.data;await luis.syncComments('t1');ok(luis.data===same,'sin novedades no se vuelve a dibujar');
 // Alguien más escribe justo en medio: se reintenta con la revisión nueva.
 server.race=2;await luis.sendMessage(task,text('Otra vez'));eq(server.comments.filter(row=>row.body==='Otra vez').length,1);server.race=0;
 // Se corta antes de llegar: falla y no queda nada. Se corta después de llegar: reintentar no lo duplica.
 server.cutBefore=true;await assert.rejects(luis.sendMessage(task,text('Sin red')),/fetch/);server.cutBefore=false;eq(server.comments.some(row=>row.body==='Sin red'),false);
 const tried=clock;server.cutAfter=true;await assert.rejects(luis.sendMessage(task,text('Llegó')),/fetch/);server.cutAfter=false;
 await luis.sendMessage(task,text('Llegó'),{since:tried});eq(server.comments.filter(row=>row.body==='Llegó').length,1);
 // La imagen de otra persona llega con su ficha para poder abrirla.
 await ana.sendMessage(task,doc([picture('foto')]));await luis.syncComments('t1');eq(luis.data.documentOriginals.map(item=>item.id),['foto']);
 // Entregar después de la plática sigue adelante; si cambió la asignación, avisa.
 const submit=revision=>luis.rpc('workspace_command',{p_action:'version.submit',p_revision:revision});
 eq(await luis.withRevision('t1',1,submit),{ok:true});
 server.task.title='Otra portada';server.task.revision++;await assert.rejects(luis.withRevision('t1',1,submit),/cambió/);checks++;
}

await fs.mkdir(path.resolve('release-candidates'),{recursive:true});
const folder=await fs.mkdtemp(path.resolve('release-candidates','labradorita-chat-ui-'));
try{
 await build({stdin:{contents:"export {default as WorkConversation} from './src/workspace/WorkConversation.jsx';export {DocumentContext} from './src/workspace/DocumentContext.jsx';",resolveDir:process.cwd(),sourcefile:'chat-entry.jsx',loader:'jsx'},outfile:path.join(folder,'chat.js'),bundle:true,platform:'node',format:'esm',packages:'external',loader:{'.css':'empty','.png':'dataurl'},define:{'import.meta.env':JSON.stringify({VITE_SUPABASE_URL:'https://fixture.supabase.co',VITE_SUPABASE_ANON_KEY:'fixture-local-only',DEV:false})},logLevel:'error'});
 const {WorkConversation,DocumentContext}=await import(pathToFileURL(path.join(folder,'chat.js')));
 const render=(props,actorId='u1')=>renderToStaticMarkup(React.createElement(DocumentContext.Provider,{value:{actorId,originals:{},candidates:async()=>[]}},React.createElement(WorkConversation,props)));
 const task={id:'t1',project_id:'p1',area_id:'a1',revision:3};
 const comments=[{id:'c2',deliverable_id:'t1',kind:'changes',body:'Corrige la portada',actor_id:'u2',version_number:1,created_at:'2026-11-11T18:02:00Z'},{id:'c1',deliverable_id:'t1',kind:'comment',body:'Hola',actor_id:'u1',version_number:1,created_at:'2026-11-11T18:01:00Z'},{id:'c3',deliverable_id:'t1',kind:'qa_issue',body:'Falta crédito',actor_id:'u3',version_number:1,created_at:'2026-11-11T18:03:00Z'}];
 const data={comments,members:[{user_id:'u2',display_name:'Responsable'},{user_id:'u3',display_name:'QA'}],taskPermissions:{t1:{'content.comment':true,'qa.raise_issue':true}}};
 const html=render({task,data,command:async()=>null,busy:false});
 ok(/aria-label="Conversación de la asignación"/.test(html)&&/<h3>Conversación<\/h3>/.test(html));
 ok(html.indexOf('Hola')<html.indexOf('Corrige la portada')&&html.indexOf('Corrige la portada')<html.indexOf('Falta crédito'),'orden cronológico');
 ok(/data-own="true" data-kind="comment"/.test(html)&&/<strong>Tú<\/strong>/.test(html)&&/<strong>Responsable<\/strong>/.test(html));
 ok(/Correcciones solicitadas/.test(html)&&/Incidencia de calidad/.test(html)&&/data-kind="changes"/.test(html));
 ok(/Enter envía/.test(html)&&/aria-label="Enviar mensaje"/.test(html)&&/Reportar un problema con la entrega/.test(html));
 ok(/role="log"/.test(html)&&/>11 de noviembre|miércoles 11 de noviembre/.test(html)&&(html.match(/versión 1/g)||[]).length===1,'día y versión una sola vez');
 ok(!/<details class="gw-work-conversation"/.test(html),'ya no está escondida en un pliegue');
 // Sin permiso de comentar: sólo lectura. En producciones cerradas (sin comandos) tampoco se escribe.
 const reader=render({task,data:{...data,taskPermissions:{t1:{}}},busy:false,command:async()=>null});ok(/Corrige la portada/.test(reader)&&!/Enter envía|Reportar un problema/.test(reader));
 const closed=render({task,data,busy:false});ok(/Corrige la portada/.test(closed)&&!/Enter envía|Reportar un problema/.test(closed));
 eq(render({task,data:{...data,comments:[],taskPermissions:{t1:{}}},busy:false}),'');
 ok(/Todavía no hay mensajes/.test(render({task,data:{...data,comments:[]},command:async()=>null,busy:false})));
}finally{await fs.rm(folder,{recursive:true,force:true});}

// Editor: Enter envía salvo con la lista de menciones abierta; capturas pegadas sólo en la conversación.
const [rich,view,editor,work,css,placement]=await Promise.all(['src/workspace/RichDocument.jsx','src/views/Workspace.jsx','src/workspace/WorkEditor.jsx','src/workspace/EditionWork.jsx','src/workspace/taskChat.css','src/workspace/editorPlacement.js'].map(f=>fs.readFile(f,'utf8')));
ok(/live\.current\.onSubmit && event\.key==='Enter' && !event\.shiftKey/.test(rich)&&/!mentionOpen\(_view\)/.test(rich));
ok(/handlePaste:/.test(rich)&&/getData\('text\/html'\)\|\|event\.clipboardData\.getData\('text\/plain'\)/.test(rich)&&/scope\.attachments&&context\.uploadImage/.test(rich));
ok(/scope\.kind==='comment'&&!scope\.attachments/.test(rich),'comentarios normales siguen sin subir imágenes');
ok(/scope\.attachments\?'conversation':'document_image'/.test(view)&&/sendMessage, chatTarget/.test(view));
// Enviar no bloquea el resto de la pantalla ni recarga todo: toma la revisión actual y trae sólo los mensajes.
ok(/from '\.\.\/workspace\/chatSync\.mjs'/.test(view)&&!/sendToServer\([^)]*\)[^\n]*(setBusy|load\()/.test(view));
ok(/withRevision\(payload\.deliverable_id/.test(view)&&/withRevision\(item\.id, payload\.task_revision/.test(view)&&(view.match(/withRevision\(item\.id,revision/g)||[]).length===3,'guardar y entregar siguen después de un mensaje');
ok(/<TaskLayout [\s\S]*?chat=\{<WorkConversation task=\{task\}/.test(editor),'junto al documento');
ok((work.match(/<FileWork /g)||[]).length===2&&(work.match(/chat=\{<WorkConversation task=\{task\}/g)||[]).length===2,'también en entregas de imagen y video');
// La lista de menciones no se cierra por falta de espacio: el desplazamiento está en el texto, no en sus contenedores.
ok(/\.gw-chat-box \.gw-writing-paper \.tiptap\{[^}]*max-height:180px;overflow-y:auto/.test(css)&&!/\.gw-chat-box \.gw-writing-paper\{[^}]*overflow/.test(css)&&!/\.gw-chat(-box|-composer)?\{[^}]*overflow/.test(css));
ok(/for \(let parent = element\.parentElement/.test(placement));
console.log(`PASS: ${checks} comprobaciones de la conversación tipo chat.`);
