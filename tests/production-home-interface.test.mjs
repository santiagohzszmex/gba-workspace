// Workspace 1.8.5 · Inicio de cada producción, nombres más claros y bienvenida sin equipo (sin navegador).
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import path from 'node:path';import {pathToFileURL} from 'node:url';
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {build} from 'esbuild';
let checks=0;const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++;};const ok=(v,m)=>{assert.ok(v,m);checks++;};

await fs.mkdir(path.resolve('release-candidates'),{recursive:true});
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
 const page=render(m.ProductionHome,{project,data,actorId:'u1',sections:['home','work','reviews','assignments','documents','team','calendar'],recommended:'reviews',onSection:()=>{},onPick:()=>{},now});
 ok(/aria-label="Inicio de la edición"/.test(page)&&/<h1>Revista de diciembre<\/h1>/.test(page)&&/Publicación editorial · Jueves, 3 de diciembre/.test(page),'título, tipo y fecha de hoy');
 // Arriba, una sola cosa con su acción (como «Para hoy» en Mi espacio): primero las correcciones que te pidieron.
 const focus=page.slice(page.indexOf('gw-home-focus'),page.indexOf('gw-home-agenda'));
 ok(/Te pidieron cambios/.test(focus)&&/<h2 id="gw-home-focus">Corrección<\/h2>/.test(focus)&&/Abrir y corregir/.test(focus),'lo más urgente arriba con su acción');
 ok(/Corrige la entrega con las indicaciones recibidas/.test(focus),'dice el siguiente paso');
 ok(/te esperan 3 cosas más/.test(focus),'avisa cuánto más hay abajo');
 // Lo que viene: con el día grande y sin repetir lo de arriba.
 const agenda=page.slice(page.indexOf('gw-home-agenda'),page.indexOf('gw-home-bottom'));
 ok(/Lo que viene/.test(agenda)&&/<strong>15<\/strong><span>dic<\/span>/.test(agenda)&&agenda.indexOf('Viñeta')<agenda.indexOf('Borrador')&&!/Corrección/.test(agenda),'fechas en orden, sin repetir la de arriba');
 // Abajo: el resto de lo pendiente, sin grupos vacíos, y cómo va la producción.
 const rest=page.slice(page.indexOf('gw-home-bottom'),page.indexOf('gw-home-guide'));
 ok(/También pendiente/.test(rest)&&/Te toca/.test(rest)&&/Borrador/.test(rest)&&!/Corrección/.test(rest),'lo mío sin repetir lo de arriba');
 ok(/Espera tu revisión/.test(rest)&&/Portada/.test(rest)&&/Espera la revisión del área/.test(rest),'lo entregado muestra su etapa, no el plazo');
 ok(/Sin persona asignada/.test(rest)&&/Viñeta/.test(rest));
 ok(/Cómo va la edición/.test(rest)&&/<strong>2<\/strong> de 5 entregas ya se entregaron/.test(rest),'avance de la producción para quien coordina');
 ok(/Nuevo trabajo/.test(page),'quien asigna crea trabajo desde Inicio');
 // Guía plegada al final; no se enlaza a sí misma.
 ok(/<details class="gw-home-guide">/.test(page)&&/Dónde está cada cosa/.test(page)&&/Biblioteca<\/strong><span>Referencias e instrucciones/.test(page)&&/Revisión<small>Empieza aquí<\/small>/.test(page));
 ok(!/>Inicio</.test(page.split('Dónde está cada cosa')[1]),'la guía no se enlaza a sí misma');
 // Quien sólo consulta: está al día, ve las fechas y el atajo a la Biblioteca; nada de trabajo, revisión ni asignación.
 const reader=render(m.ProductionHome,{project:{...project,kind:'video'},data,actorId:'u9',sections:['home','documents','calendar'],recommended:'documents',onSection:()=>{},onPick:()=>{},now});
 ok(!/Te toca|Espera tu revisión|Sin persona asignada|Nuevo trabajo|Cómo va/.test(reader)&&/Estás al día/.test(reader)&&/Ir a Biblioteca/.test(reader)&&/Lo que viene/.test(reader)&&/Inicio de la producción/.test(reader)&&/Video y animación/.test(reader));
 ok(/<details class="gw-home-guide" open="">/.test(render(m.ProductionHome,{project,data:{tasks:[]},actorId:'u9',sections:['home','documents','calendar'],onSection:()=>{},onPick:()=>{},now})),'sin nada pendiente, la guía se abre sola');

 // Qué va arriba: correcciones, lo mío vencido, revisión, lo mío que vence pronto, sin asignar y lo siguiente.
 const sum=(mine=[],reviews=[],unassigned=[])=>({mine:{total:mine.length,rows:mine},reviews:{total:reviews.length,rows:reviews},unassigned:{total:unassigned.length,rows:unassigned}});
 const late={id:'l',state:'in_progress',due_at:'2026-11-30T18:00:00Z'},soon={id:'s',state:'in_progress',due_at:'2026-12-04T18:00:00Z'},later={id:'n',state:'in_progress',due_at:'2026-12-20T18:00:00Z'},fix={id:'f',state:'changes_requested'},rev={id:'r',state:'review'},free={id:'u',state:'pending'};
 eq(m.homeFocus(sum([later,fix],[rev],[free]),now),{task:fix,kind:'fix',section:'work'});
 eq(m.homeFocus(sum([later,late],[rev]),now).kind,'late');
 eq(m.homeFocus(sum([later,soon],[rev]),now).kind,'review','revisar antes que lo tuyo que todavía no vence');
 eq(m.homeFocus(sum([later,soon],[],[free]),now).task,soon);
 eq(m.homeFocus(sum([later],[],[free]),now).kind,'assign');
 eq(m.homeFocus(sum([later]),now).kind,'next');
 eq(m.homeFocus(sum(),now),null);
 eq(m.homeProgress(data,'p1',now),{total:5,delivered:2,published:0,inReview:2,late:0,unassigned:1});

 // Bienvenida por pasos sin equipo: saludo, perfil, recorrido adaptado y siguiente paso con el GBA ID.
 eq(m.STEPS,['hello','profile','tour','next']);
 eq(Object.keys(m.PROFILES),['student','teacher','freelance','studio','company']);
 ok(Object.values(m.PROFILES).every(p=>p.label&&p.tagline&&p.example&&p.who&&p.highlights.length===3));
 eq(m.TOUR.map(t=>t.id),['plan','create','review','library']);
 // Escuela primero: estudiantes y docentes ven Mi espacio (anotar, horario, documentos), no producciones.
 eq(m.tourForProfile('student').map(t=>t.id),['capture','schedule','write','grades']);
 eq(m.tourForProfile('teacher').map(t=>t.id),['capture','schedule','write','calendar']);
 ok(/#historia viernes/.test(m.tourForProfile('student')[0].text)&&/#3B/.test(m.tourForProfile('teacher')[0].text));
 eq(m.tourForProfile('studio')[0].title,'Divide el trabajo');
 eq(m.onboardingSteps('freelance'),['hello','profile','artist','tour','next']);
 eq(m.onboardingSteps('studio'),m.STEPS);
 eq(m.tourForProfile('freelance',{discipline:'music',goal:'work'}).map(t=>t.id),['artist-work','artist-ideas','artist-dates']);
 ok(m.tourForProfile('freelance',{discipline:'music',goal:'work'})[0].example.includes('Próximo sencillo'));
 eq(m.workspaceArtistChoices({discipline:'constructor',goal:'gimg_direction'}),null);
 const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 eq(m.readOnboarding(storage,'u1'),null);m.writeOnboarding(storage,'u1',{profile:'teacher',done:true});
 eq(m.readOnboarding(storage,'u1'),{profile:'teacher',done:true});eq(m.readOnboarding(storage,'u2'),null,'cada cuenta por separado');
 m.writeOnboarding(storage,'u2',{profile:'student',done:true,pendingSync:true});
 eq(m.readOnboarding(storage,'u2'),{profile:'student',done:true,pendingSync:true});
 m.writeOnboarding(storage,'artist',{profile:'freelance',artist:{discipline:'music',goal:'dates'},done:true,pendingSync:true});
 eq(m.readOnboarding(storage,'artist'),{profile:'freelance',done:true,pendingSync:true,artist:{discipline:'music',goal:'dates'}});
 m.writeOnboarding(storage,'artist',{profile:'studio',artist:{discipline:'music',goal:'dates'},done:true});
 eq(m.readOnboarding(storage,'artist'),{profile:'studio',done:true});
 ok(!m.isWorkspaceProfile('gimg_direction')&&!m.isWorkspaceProfile('constructor'),'sólo admite perfiles de experiencia');
 m.writeOnboarding(storage,'u1',{profile:'otro',done:true});eq(m.readOnboarding(storage,'u1').profile,'teacher','perfil desconocido no se guarda');
 store.set(m.onboardingKey('u3'),'{roto');eq(m.readOnboarding(storage,'u3'),null);m.writeOnboarding(storage,'u1',null);eq(m.readOnboarding(storage,'u1'),null);
 m.writeOnboarding({setItem(){throw Error('lleno');}},'u1',{profile:'student'});checks++;
 const hello=render(m.TeamWelcome,{userId:'u1',handle:'ana',name:'Ana',onRefresh:()=>{}});
 ok(/Hola, Ana\./.test(hello)&&/Tus clases y tus tareas, en orden/.test(hello)&&/Hoy tienes clase/.test(hello)&&/>Artistas</.test(hello)&&/>Estudios</.test(hello)&&!/Portada|Espera tu revisión/.test(hello)&&/>Empezar/.test(hello)&&/Saltar introducción/.test(hello)&&/aria-label="Paso 1 de 4"/.test(hello)&&!/@ana/.test(hello),'empieza por el saludo');
 const profiles=render(m.TeamWelcome,{userId:'u1',onRefresh:()=>{},initialStep:'profile'});
 ok(/¿Qué te trae a Workspace\?/.test(profiles)&&/role="radiogroup"/.test(profiles)&&(profiles.match(/role="radio"/g)||[]).length===3&&/Estudiante/.test(profiles)&&/>Artista independiente</.test(profiles)&&/>Estudio o equipo creativo</.test(profiles)&&!/>Docente</.test(profiles)&&!/Empresa o marca/.test(profiles),'sólo estudiantes, artistas y estudios');
 eq(m.WELCOME_PROFILES,['student','freelance','studio']);eq(m.OFFERED_PERSONAL_PROFILES,['student','freelance']);
 ok(!/>Docentes</.test(hello),'el saludo ya no nombra a docentes');
 ok(/Clases, tareas y calificaciones/.test(profiles)&&!/Continuar/.test(profiles)&&!/Anota tus tareas, ten tu horario/.test(profiles),'tocar un perfil ya es elegir; sin párrafos');
 const tour=render(m.TeamWelcome,{userId:'u1',onRefresh:()=>{},initialStep:'tour',initialProfile:'student'});
 ok(/aria-label="Paso 3 de 4"/.test(tour)&&/>Estudiante</.test(tour)&&/Anota en una línea/.test(tour)&&/role="tablist"/.test(tour)&&/Ensayo #historia viernes/.test(tour)&&/de 10/.test(tour)&&/>Siguiente</.test(tour)&&!/Anota una tarea en una línea/.test(tour),'el recorrido se prueba, no se lee');
 ok(/aria-selected="true"[^>]*><span>Anota/.test(tour),'la etapa inicial «plan» de otro recorrido cae en la primera del escolar');
 const tourLast=render(m.TeamWelcome,{userId:'u1',onRefresh:()=>{},initialStep:'tour',initialProfile:'teacher',initialStage:'calendar'});
 ok(/>Continuar</.test(tourLast)&&/Cierre de calificaciones/.test(tourLast)&&!/>Siguiente</.test(tourLast),'la última etapa del recorrido docente lleva al siguiente paso');
 const studioTour=render(m.TeamWelcome,{userId:'u1',onRefresh:()=>{},initialStep:'tour',initialProfile:'studio'});
 ok(/Divide el trabajo/.test(studioTour)&&/Aprobada por el área/.test(studioTour),'estudios conservan el recorrido de producciones');
 const artistSetup=render(m.TeamWelcome,{onAccess:()=>{},initialStep:'artist',initialProfile:'freelance',initialArtist:{discipline:'music',goal:'dates'}});
 ok(/aria-label="Paso 3 de 5"/.test(artistSetup)&&/¿Qué creas\?/.test(artistSetup)&&/aria-checked="true"[^>]*data-discipline="music"/.test(artistSetup)&&/>Foto y video</.test(artistSetup)&&!/<select/.test(artistSetup),'disciplinas para tocar, sin menús');
 const artistTour=render(m.TeamWelcome,{onAccess:()=>{},initialStep:'tour',initialProfile:'freelance',initialArtist:{discipline:'visual',goal:'work'}});
 ok(/Tu obra, con su identidad/.test(artistTour)&&/Serie de ilustraciones/.test(artistTour)&&/Probar una paleta de dos colores/.test(artistTour)&&/Lanzamiento/.test(artistTour)&&!/Divide el trabajo|Aprobada por el área/.test(artistTour));
 const artistAccess=render(m.TeamWelcome,{onAccess:()=>{},initialStep:'next',initialProfile:'freelance'});
 ok(/Tu espacio creativo/.test(artistAccess)&&/tu nombre o con el que firmas tu obra/.test(artistAccess)&&/GBA ID<\/span>/.test(artistAccess)&&/Ya tengo un GBA ID/.test(artistAccess)&&!/Únete a tu equipo/.test(artistAccess));
 const artistAccount=render(m.TeamWelcome,{userId:'artist',accountProfile:'freelance',onPersonal:()=>{}});
 ok(/Tu espacio creativo/.test(artistAccount)&&/Abrir mi espacio/.test(artistAccount)&&!/Únete a tu equipo/.test(artistAccount));
 ok(!/Divide el trabajo|Aprobada por el área/.test(tour),'recorrido individual sin repartir ni pedir una aprobación');
 const next=render(m.TeamWelcome,{userId:'u1',handle:'@ana',name:'Ana',onRefresh:()=>{},initialStep:'next',initialProfile:'studio'});
 ok(/Únete a tu equipo/.test(next)&&/<strong>@ana<\/strong>/.test(next)&&/Copiar/.test(next)&&/quien dirige tu equipo/.test(next)&&/Ya me invitaron, actualizar/.test(next));
 ok(/todavía no se pueden crear desde aquí/.test(next)&&/no te une a un equipo/.test(next)&&!/Saltar introducción/.test(next),'honesta: no promete crear espacios');
 const personal=render(m.TeamWelcome,{userId:'u1',handle:'ana',onRefresh:()=>{},initialStep:'next',initialProfile:'student'});
 ok(/Tu espacio personal/.test(personal)&&/Tu GBA ID está listo/.test(personal)&&/Tengo una invitación/.test(personal)&&!/Únete a tu equipo/.test(personal)&&!/Abrir mi espacio/.test(personal),'sin el espacio personal conectado no ofrece abrirlo');
 const personalOpen=render(m.TeamWelcome,{userId:'u1',handle:'ana',onRefresh:()=>{},initialStep:'next',initialProfile:'student',onPersonal:()=>{}});
 ok(/Abrir mi espacio/.test(personalOpen)&&/arma tu semestre/.test(personalOpen)&&!/en preparación/.test(personalOpen),'con «Mi espacio» la bienvenida lleva directo a él');
 const nextOpen=render(m.TeamWelcome,{userId:'u1',handle:'@ana',onRefresh:()=>{},initialStep:'next',initialProfile:'studio',onPersonal:()=>{}});
 ok(/Únete a tu equipo/.test(nextOpen)&&/tu espacio personal<\/button>/.test(nextOpen),'mientras llega la invitación se puede usar el espacio personal');
 const syncedProfile=render(m.TeamWelcome,{userId:'u1',accountProfile:'student'});
 ok(/Perfil de Workspace · Estudiante/.test(syncedProfile)&&/Tu espacio personal/.test(syncedProfile),'recupera el perfil guardado sin depender de este dispositivo');
 const teacher=render(m.TeamWelcome,{userId:'u1',accountProfile:'teacher'});
 ok(/Tu espacio personal/.test(teacher)&&/registra tus clases/.test(render(m.TeamWelcome,{userId:"u1",accountProfile:"teacher",onPersonal:()=>{}}))&&!/Únete a tu equipo/.test(teacher));
 const guest=render(m.TeamWelcome,{onAccess:()=>{}});
 ok(/Empezar/.test(guest)&&/Iniciar sesión/.test(guest),'ofrece el recorrido para registrarse o entrar directamente a una cuenta existente');
 const guestStudent=render(m.TeamWelcome,{onAccess:()=>{},initialStep:'next',initialProfile:'student'});
 ok(/Tu espacio personal/.test(guestStudent)&&/horario/.test(guestStudent)&&/Crear GBA ID/.test(guestStudent)&&!/Únete a tu equipo/.test(guestStudent));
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
