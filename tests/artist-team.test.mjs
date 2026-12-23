// Equipo de una obra de artista: pendientes con persona, fecha y conversación, y lo que ve quien colabora.
import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import {pathToFileURL} from 'node:url';
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {build} from 'esbuild';
import {addComment,blankArtistSpace,calendarRows,canComment,seedArtistSpace,upgradeArtistSpace} from '../src/workspace/artistModel.mjs';
import {canMarkTask,canTalkInTask,completeMention,mentionOptions,personInLine,personName,sharedWork,taskPerson,tasksFor,waitsForReply,workPeople} from '../src/workspace/artistTeam.mjs';
import {workOpening} from '../src/workspace/artistDay.mjs';
import {calendarDay} from '../src/workspace/calendarModel.mjs';
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++;};const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++;};
const today='2026-12-23',space=seedArtistSpace({name:'Lune'},today),work=space.projects[0],other=space.projects[1];
const named=name=>space.collaborators.find(p=>p.name===name),[ana,diego,mar]=['Ana Ruiz','Diego Paz','Mar Soto'].map(named),people=workPeople(space,work.id);
const task=title=>space.tasks.find(t=>t.title===title),photos=task('Sesión de fotos para la portada'),mix=task('Cerrar la mezcla de «Sodio»'),mine=task('Probar otra toma del coro');

// La línea rápida entiende a quién le toca: por nombre, por GBA ID, sin acentos o a medio escribir.
eq(personInLine('Fotos de la portada @Ana viernes',people),{text:'Fotos de la portada viernes',personId:ana.id});
eq(personInLine('Mezcla @diegopaz',people).personId,diego.id);eq(personInLine('Mezcla @ana.ruiz',people).personId,ana.id);eq(personInLine('Cuadernillo @so',people).personId,mar.id);
eq(personInLine('Letra @yo',people),{text:'Letra',personId:''},'«@yo» lo deja contigo');
eq(personInLine('Escribir a @radio',people),{text:'Escribir a @radio',personId:''},'quien no está en la obra se queda en el texto');
eq(personInLine('correo hola@ana.mx',people).text,'correo hola@ana.mx','un correo no es una mención');
eq(personInLine('Ver a @x',[{id:'x1',name:'Xóchitl'}]).personId,'','una letra no basta para elegir');
eq(mentionOptions('Fotos @',people).length,3);eq(mentionOptions('Fotos @an',people).map(p=>p.id),[ana.id]);eq(mentionOptions('Fotos @Ana viernes',people),[]);eq(completeMention('Fotos @a',ana),'Fotos @Ana ');

// A quién le toca, los filtros y qué pasa cuando alguien se va.
eq([taskPerson(space,photos)?.name,taskPerson(space,mix)?.name,taskPerson(space,mine)],['Ana Ruiz','Diego Paz',null]);
const tasks=space.tasks.filter(t=>t.projectId===work.id);eq(tasksFor(space,tasks,ana.id),[photos]);ok(!tasksFor(space,tasks,'').includes(photos));eq(tasksFor(space,tasks,'all').length,tasks.length);
const without={...space,collaborators:space.collaborators.filter(p=>p.id!==ana.id)};
eq(taskPerson(without,photos),null,'si la persona sale de la obra, el pendiente vuelve a ti');eq(personName(without,ana.id),'Alguien del equipo','y sus mensajes no pasan a ser tuyos');
eq(taskPerson({...space,collaborators:space.collaborators.map(p=>p.id===ana.id?{...p,status:'declined'}:p)},photos),null,'quien no aceptó no tiene pendientes');
eq([personName(space,''),personName(space,'',ana.id),personName(space,ana.id,ana.id)],['Tú','Lune','Tú']);

// Quién puede qué: a quien le toca, siempre lo marca y escribe en él.
const active={...space,collaborators:space.collaborators.map(p=>({...p,status:'active'}))},toMar={...mine,personId:mar.id};
eq([canMarkTask(active,photos,ana.id),canMarkTask(active,mine,ana.id),canMarkTask(active,mine,diego.id),canMarkTask(active,mine,mar.id),canMarkTask(active,toMar,mar.id),canMarkTask(active,photos,'')],[true,false,true,false,true,true]);
eq([canTalkInTask(active,mix,ana.id),canTalkInTask(active,mix,mar.id),canTalkInTask(active,toMar,mar.id)],[true,false,true]);
eq([canMarkTask(space,toMar,mar.id),canTalkInTask(space,toMar,mar.id),canMarkTask(space,photos,'nadie'),canComment({...space,collaborators:[{...ana,status:'invited'}]},ana.id)],[false,false,false,false],'antes de aceptar no puede nada');
ok(waitsForReply(photos)&&!waitsForReply(mix)&&!waitsForReply({...photos,done:true})&&!waitsForReply(photos,ana.id));
ok(!waitsForReply({...photos,comments:addComment(photos.comments,{text:'Va',now:'x'})}),'al contestar deja de esperar');

// Lo que ve un colaborador: su obra y nada más del espacio.
const secret={...space,projects:space.projects.map(p=>({...p,resumeNote:'NOTA-PRIVADA'})),ideas:[...space.ideas,{id:'i',text:'IDEA-PRIVADA',projectIds:[work.id]}],decisions:[{projectId:work.id,why:'DECISION-PRIVADA'}],
 tasks:[...space.tasks,{id:'z',projectId:other.id,title:'OTRA-OBRA'}],collaborators:space.collaborators.map(p=>({...p,contact:'CONTACTO-PRIVADO'}))};
const seen=sharedWork(secret,ana.id),text=JSON.stringify(seen);
for(const word of ['NOTA-PRIVADA','IDEA-PRIVADA','DECISION-PRIVADA','OTRA-OBRA','CONTACTO-PRIVADO',other.title])ok(!text.includes(word),`no sale «${word}»`);
eq([seen.owner,seen.me.id,seen.project.id,seen.tasks.length,seen.versions.length,seen.documents.length,seen.people.length],['Lune',ana.id,work.id,4,3,2,3]);
const invited=sharedWork(secret,mar.id);eq([invited.project.title,invited.project.concept,invited.tasks,invited.versions,invited.people],[work.title,undefined,[],[],[]],'sin aceptar sólo sabe de qué obra se trata');
eq(sharedWork(space,'nadie'),null);

// Inicio y calendario.
eq(calendarRows(space,work.id).tasks.find(t=>t.id===photos.id).subject,'Ana Ruiz');eq(calendarRows(space,work.id).tasks.find(t=>t.id===mine.id).subject,'');
eq(workOpening({space,project:work,today:calendarDay(today)}).next.id,mine.id);
const theirs=workOpening({space:{...space,tasks:[mix,photos]},project:work,today:calendarDay(today)});eq([theirs.next,theirs.theirs.person.name],[null,'Diego Paz'],'si no te toca nada, dice quién sigue');

// Una demo guardada recibe el equipo de ejemplo una vez; una cuenta real, nunca.
const old={...space,teamwork:undefined,tasks:space.tasks.map(({personId,comments,...t})=>t)},next=upgradeArtistSpace(old,today);
eq(next.tasks.filter(t=>t.personId).map(t=>t.title).sort(),[mix.title,photos.title].sort());ok(upgradeArtistSpace(next,today)===next,'no se repite');
const moved={...old,tasks:old.tasks.map(t=>t.title===photos.title?{...t,done:true}:t)};ok(!upgradeArtistSpace(moved,today).tasks.find(t=>t.title===photos.title).personId,'lo terminado no se toca');
const blank=blankArtistSpace({name:'Lune'});ok(upgradeArtistSpace(blank,today)===blank);

// Pantallas.
await fs.mkdir('release-candidates',{recursive:true});const folder=await fs.mkdtemp(path.resolve('release-candidates','artist-team-'));
try{
 await build({stdin:{contents:"export {WorkView} from './src/workspace/ArtistTasks.jsx';export {PeopleView} from './src/workspace/ArtistSections.jsx';export {default as Shared} from './src/workspace/ArtistSharedWork.jsx';",resolveDir:process.cwd(),loader:'js'},bundle:true,platform:'node',format:'esm',outfile:path.join(folder,'views.mjs'),
  loader:{'.css':'empty','.png':'dataurl','.svg':'dataurl'},external:['react','react-dom','react-dom/*','react/*'],define:{'import.meta.env':'{"VITE_SUPABASE_URL":"https://x.supabase.co","VITE_SUPABASE_ANON_KEY":"x"}'},banner:{js:"import {createRequire as __cr} from 'node:module';const require=__cr(import.meta.url);"},
  plugins:[{name:'sin-editores',setup(b){b.onResolve({filter:/^\.\/PersonalDocument$/},a=>({path:a.path,namespace:'stub'}));b.onLoad({filter:/.*/,namespace:'stub'},()=>({contents:"import React from 'react';export default ()=>React.createElement('i',{'data-editor':true});",loader:'js',resolveDir:process.cwd()}));}}]});
 const {WorkView,PeopleView,Shared}=await import(pathToFileURL(path.join(folder,'views.mjs')));
 const html=(C,p)=>renderToStaticMarkup(React.createElement(C,{space,project:work,busy:false,onComments(){},...p}));
 let view=html(WorkView,{});
 ok(/Fotos de la portada @Ana viernes/.test(view)&&/>Tuyos</.test(view)&&/>Diego</.test(view),'la línea enseña cómo y los filtros aparecen');
 ok(/data-waiting="true"[^>]*aria-label="2 mensajes\. Espera tu respuesta: Sesión de fotos/.test(view)||/Espera tu respuesta: Sesión de fotos/.test(view));ok(/Invitar a alguien…/.test(view));ok(!/ar-task-open/.test(view),'nada abierto de entrada');
 view=html(WorkView,{taskId:photos.id});ok(/Escríbele a Ana/.test(view)&&/Con Ana, en el centro, de noche/.test(view)&&/dos calles que quedan perfectas/.test(view),'llegar desde Inicio abre ese pendiente');
 view=html(WorkView,{project:other});ok(!/Ver pendientes de/.test(view),'sin equipo no hay filtros');
 // Cuenta real: con quien sólo está en tu lista no hay conversación ni promesas; con quien invitaste, sí.
 const quiet={...space,tasks:space.tasks.map(({comments,...t})=>t)},linked={...quiet,collaborators:quiet.collaborators.map(p=>p.id===ana.id?{...p,shared:true}:p)};
 ok(!/Escríbele/.test(html(WorkView,{live:true,space:quiet,taskId:photos.id})),'sólo en tu lista: no hay con quién conversar');ok(/Escríbele a Ana/.test(html(WorkView,{live:true,space:linked,taskId:photos.id})),'con la obra compartida, sí');
 view=html(PeopleView,{});ok(/Ver como Ana/.test(view)&&/Lo que le toca a Ana Ruiz/.test(view)&&/Invitación enviada/.test(view));
 view=html(PeopleView,{live:true,space:quiet});for(const word of ['Ver como','Invitación enviada','Quitar acceso','demo'])ok(!view.includes(word),`a quien sólo está en tu lista no se le promete «${word}»`);ok(/Sólo en tu lista/.test(view)&&/Invitar con su GBA ID/.test(view)&&/Tiene que aceptar para entrar/.test(view));
 view=html(PeopleView,{live:true,space:{...linked,collaborators:linked.collaborators.filter(p=>p.id===ana.id)}});ok(/Ver como Ana/.test(view)&&/Quitar acceso/.test(view)&&!/Sólo en tu lista/.test(view));
 view=html(PeopleView,{live:true,space:{...linked,collaborators:linked.collaborators.map(p=>({...p,shared:true,status:p.id===ana.id?'left':'declined'}))}});ok(/Salió de la obra/.test(view)&&/No aceptó la invitación/.test(view)&&/Invitar otra vez/.test(view)&&!/Ver como/.test(view)&&!/Quitar acceso/.test(view));
 view=html(Shared,{personId:ana.id});ok(/Lo que te toca[\s\S]*Sesión de fotos[\s\S]*Lo demás de la obra[\s\S]*Cerrar la mezcla/.test(view)&&!/Subir versión/.test(view)&&!view.includes(work.resumeNote));
 ok(/Subir versión/.test(html(Shared,{personId:diego.id})),'quien edita sube versiones');
 view=html(Shared,{personId:mar.id});ok(/Lune te invita a «Ciudad de madrugada»/.test(view)&&/Aceptar/.test(view)&&!/Lo que te toca/.test(view)&&!view.includes(work.concept));
 // Lo que ve quien colabora de verdad: su parte, que puede salirse y, en una obra cerrada, sólo mirar.
 const part=sharedWork(space,diego.id),guest=p=>html(Shared,{mode:'guest',shared:part,space:undefined,...p});view=guest();
 ok(/Subir versión/.test(view)&&/Salir de la obra/.test(view)&&/El resto del espacio de Lune es privado/.test(view)&&!/Así ve|Volver a tu vista/.test(view));
 view=guest({shared:{...part,project:{...part.project,closedAt:'2026-12-23'}}});ok(/Lune cerró esta obra/.test(view)&&!/Subir versión/.test(view)&&!/Marcar como listo/.test(view));
 view=html(Shared,{mode:'preview',personId:diego.id});ok(/Aquí sólo la miras/.test(view)&&!/Subir versión/.test(view)&&!/Marcar como listo/.test(view),'en la cuenta, «Ver como» no actúa por nadie');
 view=html(Shared,{mode:'preview',personId:mar.id});ok(!/>Aceptar</.test(view)&&/Falta que acepte/.test(view));
}finally{await fs.rm(folder,{recursive:true,force:true});}
console.log(`PASS: ${checks} comprobaciones del equipo de una obra de artista.`);
