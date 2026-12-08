// Workspace 1.8.5 · Inicio de cada producción, nombres más claros y bienvenida sin equipo (sin navegador).
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import path from 'node:path';import {pathToFileURL} from 'node:url';
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {build} from 'esbuild';
let checks=0;const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++;};const ok=(v,m)=>{assert.ok(v,m);checks++;};

const folder=await fs.mkdtemp(path.resolve('release-candidates','workspace-185-home-'));
try{
 await build({stdin:{contents:"export * from './src/workspace/homeModel.mjs';export * from './src/workspace/onboardingModel.mjs';export {default as ProductionHome} from './src/workspace/ProductionHome.jsx';export {default as TeamWelcome} from './src/workspace/TeamWelcome.jsx';export {EditionNavigation} from './src/workspace/WorkspaceNavigation.jsx';export {UnitContext,useUnitName} from './src/workspace/UnitContext.jsx';",resolveDir:process.cwd(),sourcefile:'home-entry.jsx',loader:'jsx'},outfile:path.join(folder,'home.js'),bundle:true,platform:'node',format:'esm',packages:'external',loader:{'.css':'empty','.png':'dataurl'},define:{'import.meta.env':JSON.stringify({VITE_SUPABASE_URL:'https://fixture.supabase.co',VITE_SUPABASE_ANON_KEY:'fixture-local-only',DEV:false})},logLevel:'error'});
 const m=await import(pathToFileURL(path.join(folder,'home.js')));
 const render=(c,p)=>renderToStaticMarkup(React.createElement(c,p));

 // Secciones: «Inicio» primero y «Biblioteca» en lugar de «Documentos».
 eq(Object.keys(m.EDITION_SECTIONS),['home','work','assignments','reviews','documents','team','calendar']);
 eq([m.EDITION_SECTIONS.home,m.EDITION_SECTIONS.documents],['Inicio','Biblioteca']);
 eq(m.visibleSections(),['home','documents','calendar'],'sin permisos sólo se consulta');
 eq(m.visibleSections({canWork:true,canReview:true}),['home','work','reviews','documents','calendar']);
 ok(Object.keys(m.SECTION_GUIDE).every(id=>m.EDITION_SECTIONS[id]),'cada guía corresponde a una sección');
 const nav=render(m.EditionNavigation,{section:'home',onSelect:()=>{},canWork:true});
 ok(/aria-current="page"[^>]*>Inicio</.test(nav)&&/>Biblioteca</.test(nav)&&!/>Documentos</.test(nav));

 // Resumen: lo mío (correcciones primero), lo que espera mi revisión (no lo mío), sin asignar y fechas pendientes.
 const data={
  areas:[{id:'a1',name:'Investigación',specialty:'research'},{id:'a2',name:'Ilustración',specialty:'art'}],
  tasks:[
   {id:'t1',project_id:'p1',area_id:'a1',title:'Borrador',state:'in_progress',responsible_id:'u1',due_at:'2026-12-20T18:00:00Z'},
   {id:'t2',project_id:'p1',area_id:'a1',title:'Corrección',state:'changes_requested',responsible_id:'u1',due_at:'2026-12-28T18:00:00Z'},
   {id:'t3',project_id:'p1',area_id:'a2',title:'Portada',state:'review',responsible_id:'u2',due_at:'2026-12-10T18:00:00Z'},
   {id:'t4',project_id:'p1',area_id:'a2',title:'Viñeta',state:'pending',responsible_id:null,due_at:'2026-12-15T18:00:00Z'},
   {id:'t5',project_id:'p2',area_id:'a1',title:'Otra producción',state:'in_progress',responsible_id:'u1'},
   {id:'t6',project_id:'p1',area_id:'a1',title:'Archivada',state:'archived',responsible_id:'u1'},
   {id:'t7',project_id:'p1',area_id:'a1',title:'Mía en revisión',state:'review',responsible_id:'u1'}],
  taskPermissions:{t3:{'review.approve_art':true,'review.request_changes':true},t4:{'task.assign':true},t7:{'review.approve_research':true}}
 };
 const s=m.homeSummary(data,'p1','u1');
 eq(s.mine.rows.map(t=>t.id),['t2','t1'],'correcciones pedidas primero; otra producción y archivadas fuera');
 eq(s.reviews.rows.map(t=>t.id),['t3'],'no revisas tu propia entrega desde Inicio');
 eq(s.unassigned.rows.map(t=>t.id),['t4']);
 eq(s.upcoming.rows.map(t=>t.id),['t4','t1','t2'],'sólo fechas de lo que falta entregar, en orden');
 eq(m.homeSummary(data,'p1','u1',{limit:1}).mine,{total:2,rows:[s.mine.rows[0]]});
 eq(m.homeSummary({tasks:[]},'p1','u1').mine.total,0);

 const now=new Date('2026-12-03T18:00:00Z');
 const project={id:'p1',title:'Revista de diciembre',kind:'publication'};
 const page=render(m.ProductionHome,{project,data,actorId:'u1',sections:['home','work','reviews','assignments','documents','calendar'],recommended:'reviews',onSection:()=>{},onPick:()=>{},now});
 ok(/aria-label="Inicio de la edición"/.test(page)&&/<h1>Revista de diciembre<\/h1>/.test(page)&&/Publicación editorial/.test(page));
 ok(/Ir a Revisión/.test(page),'atajo a la sección donde suele trabajar');
 ok(/Lo que te toca/.test(page)&&/Espera tu revisión/.test(page)&&/Sin persona asignada/.test(page)&&/Fechas límite/.test(page)&&/Dónde está cada cosa/.test(page));
 ok(page.indexOf('Corrección')<page.indexOf('Borrador'));
 ok(/Corrige la entrega con las indicaciones recibidas/.test(page),'cada asignación dice el siguiente paso');
 ok(/Espera la revisión del área/.test(page),'lo entregado muestra su etapa, no el plazo');
 ok(/Biblioteca<\/strong><span>Referencias e instrucciones/.test(page)&&/Revisión<small>Empieza aquí<\/small>/.test(page));
 ok(!/>Inicio</.test(page.split('Dónde está cada cosa')[1]),'la guía no se enlaza a sí misma');
 // Quien sólo consulta no ve tarjetas de trabajo, revisión ni asignación.
 const reader=render(m.ProductionHome,{project:{...project,kind:'video'},data,actorId:'u9',sections:['home','documents','calendar'],recommended:'documents',onSection:()=>{},onPick:()=>{},now});
 ok(!/Lo que te toca|Espera tu revisión|Sin persona asignada/.test(reader)&&/Fechas límite/.test(reader)&&/Inicio de la producción/.test(reader)&&/Video y animación/.test(reader));

 // Bienvenida por pasos sin equipo: saludo, perfil, recorrido adaptado y siguiente paso con el GBA ID.
 eq(m.STEPS,['hello','profile','tour','next']);
 eq(Object.keys(m.PROFILES),['student','teacher','freelance','studio','company']);
 ok(Object.values(m.PROFILES).every(p=>p.label&&p.tagline&&p.example&&p.who&&p.highlights.length===3));
 eq(m.TOUR.map(t=>t.id),['plan','create','review','library']);ok(/tu proyecto de clase/.test(m.tourForProfile('student')[0].text));
 eq(m.tourForProfile('student').map(t=>t.title),['Organiza tus fechas','Crea tus documentos','Revisa tu avance','Encuentra lo que guardaste']);
 eq(m.tourForProfile('studio')[0].title,'Divide el trabajo');
 const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 eq(m.readOnboarding(storage,'u1'),null);m.writeOnboarding(storage,'u1',{profile:'teacher',done:true});
 eq(m.readOnboarding(storage,'u1'),{profile:'teacher',done:true});eq(m.readOnboarding(storage,'u2'),null,'cada cuenta por separado');
 m.writeOnboarding(storage,'u2',{profile:'student',done:true,pendingSync:true});
 eq(m.readOnboarding(storage,'u2'),{profile:'student',done:true,pendingSync:true});
 ok(!m.isWorkspaceProfile('gimg_direction')&&!m.isWorkspaceProfile('constructor'),'sólo admite perfiles de experiencia');
 m.writeOnboarding(storage,'u1',{profile:'otro',done:true});eq(m.readOnboarding(storage,'u1').profile,'teacher','perfil desconocido no se guarda');
 store.set(m.onboardingKey('u3'),'{roto');eq(m.readOnboarding(storage,'u3'),null);m.writeOnboarding(storage,'u1',null);eq(m.readOnboarding(storage,'u1'),null);
 m.writeOnboarding({setItem(){throw Error('lleno');}},'u1',{profile:'student'});checks++;
 const hello=render(m.TeamWelcome,{userId:'u1',handle:'ana',name:'Ana',onRefresh:()=>{}});
 ok(/Hola, Ana\./.test(hello)&&/>Empezar/.test(hello)&&/Saltar introducción/.test(hello)&&/aria-label="Paso 1 de 4"/.test(hello)&&!/@ana/.test(hello),'empieza por el saludo');
 const profiles=render(m.TeamWelcome,{userId:'u1',onRefresh:()=>{},initialStep:'profile'});
 ok(/¿Qué te trae a Workspace\?/.test(profiles)&&/role="radiogroup"/.test(profiles)&&(profiles.match(/role="radio"/g)||[]).length===5&&/Estudiante/.test(profiles)&&/>Docente</.test(profiles)&&!/Docente o escuela/.test(profiles));
 ok(/Continuar<svg[^]*?<\/button>/.test(profiles)&&/disabled=""[^>]*>Continuar/.test(profiles),'no avanza sin elegir');
 const tour=render(m.TeamWelcome,{userId:'u1',onRefresh:()=>{},initialStep:'tour',initialProfile:'student'});
 ok(/Paso 3 de 4 · Estudiante/.test(tour)&&/Ten tus fechas en un calendario/.test(tour)&&/role="tablist"/.test(tour)&&/tu proyecto de clase/.test(tour)&&/Siguiente etapa/.test(tour));
 ok(!/Divide el trabajo|Aprobada por el área/.test(tour),'recorrido individual sin repartir ni pedir una aprobación');
 const next=render(m.TeamWelcome,{userId:'u1',handle:'@ana',name:'Ana',onRefresh:()=>{},initialStep:'next',initialProfile:'studio'});
 ok(/Únete a tu equipo/.test(next)&&/<strong>@ana<\/strong>/.test(next)&&/Copiar/.test(next)&&/quien dirige tu equipo/.test(next)&&/Ya me invitaron, actualizar/.test(next));
 ok(/todavía no se pueden crear desde aquí/.test(next)&&/no te une a un equipo/.test(next)&&!/Saltar introducción/.test(next),'honesta: no promete crear espacios');
 const personal=render(m.TeamWelcome,{userId:'u1',handle:'ana',onRefresh:()=>{},initialStep:'next',initialProfile:'student'});
 ok(/Tu proyecto personal/.test(personal)&&/sigue en preparación/.test(personal)&&/Tengo una invitación/.test(personal)&&!/Únete a tu equipo/.test(personal));
 const syncedProfile=render(m.TeamWelcome,{userId:'u1',accountProfile:'student'});
 ok(/Perfil de Workspace · Estudiante/.test(syncedProfile)&&/Tu proyecto personal/.test(syncedProfile),'recupera el perfil guardado sin depender de este dispositivo');
 const teacher=render(m.TeamWelcome,{userId:'u1',accountProfile:'teacher'});
 ok(/Tu espacio personal/.test(teacher)&&!/Únete a tu equipo/.test(teacher)&&m.tourForProfile('teacher')[0].title==='Organiza tus próximas clases');
 const guest=render(m.TeamWelcome,{onAccess:()=>{}});
 ok(/Empezar/.test(guest)&&/Iniciar sesión/.test(guest),'ofrece el recorrido para registrarse o entrar directamente a una cuenta existente');
 const guestStudent=render(m.TeamWelcome,{onAccess:()=>{},initialStep:'next',initialProfile:'student'});
 ok(/Tu proyecto personal/.test(guestStudent)&&/Crear GBA ID/.test(guestStudent)&&!/Únete a tu equipo/.test(guestStudent));
 ok(!/Tu GBA ID/.test(render(m.TeamWelcome,{onRefresh:()=>{},initialStep:'next'})));
 for(const html of [hello,profiles,tour,next])ok(!/GIMG/.test(html));

 // Nombre de la unidad para los textos.
 const Probe=()=>React.createElement('span',null,m.useUnitName());
 eq(render(Probe,{}),'<span>tu equipo</span>');
 eq(renderToStaticMarkup(React.createElement(m.UnitContext.Provider,{value:'Estudio Norte'},React.createElement(Probe))),'<span>Estudio Norte</span>');
}finally{await fs.rm(folder,{recursive:true,force:true});}

// Sin «GIMG» fijo en los textos que ve cualquier equipo (los nombres de roles cambian en la etapa 2 del plan).
const files=['src/workspace/DocumentInbox.jsx','src/workspace/Notifications.jsx','src/workspace/SendDocument.jsx','src/workspace/SupportDocuments.jsx','src/workspace/WorkspaceSettings.jsx','src/workspace/TeamPanel.jsx','src/workspace/WorkspaceAuth.jsx','src/workspace/people/PeopleForms.jsx','src/workspace/people/model.js'];
for(const file of files){const text=(await fs.readFile(file,'utf8')).replace(/\/\/.*$/gm,'');ok(!/GIMG/.test(text.replace(/gimg_[a-z_]+/g,'')),`${file} sin «GIMG» fijo`);}
const view=await fs.readFile('src/views/Workspace.jsx','utf8');
ok(/<UnitContext\.Provider value=\{context\?\.units\?\.find/.test(view)&&/visibleSection === 'home' && <ProductionHome/.test(view)&&/\? 'home' : section/.test(view));
ok(!/Tu equipo está por comenzar/.test(view)&&/<TeamWelcome /.test(view));
console.log(`PASS: ${checks} comprobaciones de Inicio, Biblioteca y bienvenida (1.8.5).`);
