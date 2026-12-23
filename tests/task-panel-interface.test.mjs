// Asignación del estudio: lo básico arriba, un solo botón principal, el trabajo en medio y la conversación al lado.
import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import {pathToFileURL} from 'node:url';
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {build} from 'esbuild';
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++;};const eq=(a,b)=>{assert.deepEqual(a,b);checks++;};
await fs.mkdir('release-candidates',{recursive:true});const folder=await fs.mkdtemp(path.resolve('release-candidates','task-panel-'));
try{
 await build({stdin:{contents:"export {AreaAssignments,PersonalWork} from './src/workspace/EditionWork.jsx';export {canStop,waitsFor} from './src/workspace/TaskPanel.jsx';",resolveDir:process.cwd(),loader:'js'},bundle:true,platform:'node',format:'esm',outfile:path.join(folder,'views.mjs'),packages:'external',loader:{'.css':'empty'},define:{'import.meta.env':JSON.stringify({VITE_SUPABASE_URL:'https://fixture.supabase.co',VITE_SUPABASE_ANON_KEY:'fixture-local-only',DEV:false})},
  plugins:[{name:'sin-editores',setup(b){b.onResolve({filter:/^\.\/(images\/ImageDelivery|images\/ImageSpecForm|WorkConversation|SupportDocuments|DocumentInbox|DraftExitDialog|ReferenceSplit|EditionDocuments|WorkEditor)$/},a=>({path:a.path,namespace:'stub'}));b.onLoad({filter:/.*/,namespace:'stub'},a=>({resolveDir:process.cwd(),contents:`import React from 'react';export default function Stub(p){return React.createElement('i',{'data-stub':${JSON.stringify(a.path)}},p.children);}export const DocumentContent=()=>null;export const ChatButton=()=>null;export const IssueForm=()=>null;export const CHAT_SHOW='gw-chat-show';`,loader:'js'}));}}]});
 const {AreaAssignments,PersonalWork,canStop,waitsFor}=await import(pathToFileURL(path.join(folder,'views.mjs')));
 const project={id:'p',title:'Producción',kind:'edition'},base={project_id:'p',area_id:'a',collaborator_ids:[],priority:'normal',revision:1,round:0,extra_rounds:0,kind:'document',due_at:null,description:'Escribir la apertura'};
 const all={'task.assign':true,'task.update_schedule':true,'task.block':true,'qa.raise_issue':true,'content.comment':true,'review.approve_text':true};
 const make=(task,permissions=all,more={})=>{const tasks=[{...base,id:'t',title:'Texto de apertura',state:'in_progress',current_version:0,responsible_id:'ana',...task},{...base,id:'otro',title:'Fuentes',state:'assigned',current_version:0,responsible_id:'ana'}];
  return {project,task:tasks[0],actorId:'ana',onPick(){},onReview(){},command:async()=>true,busy:false,data:{projects:[project],tasks,members:[{user_id:'ana',display_name:'Ana Ruiz'},{user_id:'leo',display_name:'Leo Paz'}],areas:[{id:'a',project_id:'p',name:'Redacción',specialty:'writing'}],areaPermissions:{a:permissions},taskPermissions:{t:permissions,otro:permissions},versions:[],deadlines:{},comments:[],support:{documents:[]},references:[],dependencies:[],taskReferences:{},...more}};};
 const html=(C,p)=>renderToStaticMarkup(React.createElement(C,p)),panel=text=>text.slice(text.indexOf('class="gw-tp"'));
 const menu=text=>[...text.matchAll(/<li><button type="button"[^>]*><svg[\s\S]*?<\/svg>([^<]+)<\/button><\/li>/g)].map(m=>m[1]);

 let view=panel(html(AreaAssignments,make({})));
 ok(/Lo hace Ana Ruiz\. Cambiar persona/.test(view)&&/Poner fecha/.test(view),'persona y fecha se cambian ahí mismo');
 for(const old of ['Límite de entrega y prioridad','Trabajo que debe completarse primero','No puedo continuar este trabajo'])ok(!view.includes(old),`ya no aparece «${old}»`);
 eq(menu(view).slice(-5),['Editar','Marcar como importante','Espera a otro trabajo','Avisar que algo lo detiene','Reportar un problema']);
 ok(/Qué hay que hacer/.test(view)&&/Escribir la apertura/.test(view)&&/Todavía no se entrega/.test(view)&&/data-stub="\.\/WorkConversation"/.test(view));
 ok(!/Revisar entrega/.test(view),'sin entrega no hay nada que revisar');
 ok(!/<form/.test(view.slice(view.indexOf('gw-tp-body'))),'editar no está siempre abierto');
 view=panel(html(AreaAssignments,make({responsible_id:null})));ok(/data-empty="true"/.test(view)&&/Elegir persona/.test(view));
 view=panel(html(AreaAssignments,make({description:''})));ok(/Escribe qué hay que hacer/.test(view));
 view=panel(html(AreaAssignments,make({priority:'high'})));ok(/Importante/.test(view)&&menu(view).includes('Quitar de importantes'));
 // Lo que detiene o condiciona el trabajo se ve arriba.
 view=panel(html(AreaAssignments,make({state:'blocked',block_reason:'Falta una fuente',blocked_from:'in_progress'})));ok(/Este trabajo está detenido/.test(view)&&/Falta una fuente/.test(view)&&/Retomar trabajo/.test(view)&&!menu(view).includes('Avisar que algo lo detiene'));
 view=panel(html(AreaAssignments,make({state:'blocked',qa_blocked:true,block_reason:'Falta un crédito'})));ok(/Calidad detuvo este trabajo/.test(view)&&!/Retomar trabajo/.test(view),'un alto de calidad no se retoma desde aquí');
 const waits=make({},all,{dependencies:[{deliverable_id:'t',depends_on_id:'otro'}]});ok(/Espera a: Fuentes/.test(panel(html(AreaAssignments,waits))));eq(waitsFor(waits.task,waits.data).map(row=>row.title),['Fuentes']);
 waits.data.tasks[1].state='published';ok(!/Espera a: Fuentes/.test(panel(html(AreaAssignments,waits))),'ya publicado, deja de esperar');
 // Cada quien ve sólo lo que puede hacer.
 view=panel(html(AreaAssignments,make({},{'task.assign':true})));eq(menu(view).slice(-2),['Editar','Espera a otro trabajo']);ok(!/Poner fecha/.test(view)&&/Sin fecha/.test(view));
 view=panel(html(AreaAssignments,make({state:'published',current_version:1})));ok(!/Cambiar persona/.test(view)&&!menu(view).includes('Editar'),'lo publicado no se edita');
 eq([canStop({state:'in_progress'},all),canStop({state:'published'},all),canStop({state:'in_progress'},{})],[true,false,false]);
 // Quien trabaja en imagen o video ve sus indicaciones y la conversación.
 view=html(PersonalWork,make({kind:'image'}));ok(/Qué hay que hacer/.test(view)&&/Escribir la apertura/.test(view)&&/data-stub="\.\/images\/ImageDelivery"/.test(view)&&/data-stub="\.\/WorkConversation"/.test(view));
 ok(/data-stub="\.\/WorkEditor"/.test(html(PersonalWork,make({}))));

 const [css,editor,panelSource]=await Promise.all(['src/workspace/taskPanel.css','src/workspace/WorkEditor.jsx','src/workspace/TaskPanel.jsx'].map(f=>fs.readFile(f,'utf8')));
 ok(/'Entregando…' : 'Entregar'/.test(editor)&&!/Enviar a revisión/.test(editor),'una sola palabra: Entregar');
 ok(/mustSave = saveState === 'error' \|\| staleDraft/.test(editor)&&/\{mustSave && <button/.test(editor),'Guardar sólo cuando hace falta');
 ok(/description_document: task\.description_document/.test(panelSource)&&/editor_version: 2/.test(panelSource)&&/collaborator_ids: task\.collaborator_ids/.test(panelSource),'cambiar de persona no toca las indicaciones ni a los demás');
 ok(/addEventListener\(CHAT_SHOW/.test(panelSource)&&/\[data-tab=work\] \.gw-tp-side,\.gw-tp-body\[data-tab=chat\] \.gw-tp-main\{display:none\}/.test(css),'un aviso abre la pestaña de conversación');
 console.log(`PASS: asignación simplificada (${checks} comprobaciones): encabezado, botón principal, tres puntos por permiso, avisos arriba, entrega y conversación.`);
}finally{await fs.rm(folder,{recursive:true,force:true});}
