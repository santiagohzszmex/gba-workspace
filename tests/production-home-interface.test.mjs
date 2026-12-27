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
 const all=['home','work','reviews','assignments','documents','team','calendar'],props={project,data,actorId:'u1',sections:all,recommended:'reviews',onSection:()=>{},onPick:()=>{},now};
 const people={members:[{user_id:'u1',display_name:'Ana Ruiz'},{user_id:'u2',display_name:'Leo'}]};
 const page=render(m.ProductionHome,{...props,data:{...data,...people}}),text=page.replace(/<[^>]+>/g,'|').replace(/\|+/g,'|');
 ok(/Revista de diciembre, jueves 3 de diciembre/.test(text)&&!/>Inicio de la/.test(page),'producción y fecha de hoy');
 // Una sola frase: primero las correcciones que te pidieron, y si algo más espera, lo dice.
 ok(/<h1>Te pidieron cambios en Corrección\.<\/h1>/.test(page)&&/Abrir y corregir/.test(page)&&/Además, una entrega espera tu revisión\./.test(text),'lo más urgente arriba con su acción');
 // El tablero: todas las piezas con su etapa, para cuándo y quién las tiene.
 ok(/Dónde va cada pieza y quién la tiene/.test(text)&&/Me tocan, 4/.test(text)&&!/Van tarde/.test(text),'filtros sólo con algo que resaltar');
 ok(/aria-label="Portada\. Revisa el área\. Te toca"/.test(page)&&/aria-label="Viñeta\. En proceso\. Falta asignarla"/.test(page)&&/aria-label="Mía en revisión\. Revisa el área\. Espera al área"/.test(page),'cada pieza dice en qué va');
 ok(!/Otra producción|Archivada/.test(page));
 ok(/Quién tiene qué ahora/.test(text)&&/Ana Ruiz|\|Tú\|/.test(text)&&/Leo\|Ya entregó todo: puede tomar algo más/.test(text),'quién está libre');
 ok(/Nuevo trabajo/.test(text)&&!/Recordar/.test(text),'quien asigna crea trabajo; sin atrasos no hay a quién recordar');
 ok(/<details class="gs-guide">/.test(page)&&/Referencias e instrucciones/.test(page)&&!/>Inicio /.test(page.split('gs-guide')[1]),'la guía queda plegada y no se enlaza a sí misma');
 // Quien sólo consulta: ve el tablero y las fechas; nada de revisar, asignar ni la gente.
 const reader=render(m.ProductionHome,{...props,project:{...project,kind:'video'},actorId:'u9',sections:['home','documents','calendar'],recommended:'documents'});
 ok(/Nada te espera en Revista de diciembre\./.test(reader)&&/Ir a Biblioteca/.test(reader)&&/Lo que viene/.test(reader)&&!/Me tocan|Nuevo trabajo|Quién tiene qué|Te toca/.test(reader));
 ok(/<details class="gs-guide" open="">/.test(render(m.ProductionHome,{...props,data:{tasks:[]},actorId:'u9',sections:['home','documents','calendar']})),'sin piezas, la guía se abre sola');
 // Va tarde: se puede recordar desde el inicio, sólo donde puedes comentar.
 const lateData={...data,...people,tasks:data.tasks.map(t=>t.id==='t3'?{...t,state:'in_progress',due_at:'2026-12-01T18:00:00Z'}:t).filter(t=>!['t1','t2'].includes(t.id)),taskPermissions:{t3:{'content.comment':true}}};
 const behind=render(m.ProductionHome,{...props,data:lateData,onRemind:()=>{}});
 ok(/<h1>Portada va tarde\.<\/h1>/.test(behind)&&/La tiene Leo\. 2 días tarde\./.test(behind)&&/Recordarle a Leo/.test(behind)&&/data-tone="late"/.test(behind));
 ok(!/Recordarle/.test(render(m.ProductionHome,{...props,data:lateData})),'sin forma de enviarlo no se ofrece');

 // Colores de la producción: los ve cualquiera; el botón sólo sale para quien puede cambiarlos.
 const look={mode:'dark',home:{'--ground':'#081828'},tints:{board:{tone:'#e4572e',on:'#1a0a04'},people:{tone:'#1f7a8c',on:'#ffffff'},release:{tone:'#4fb3bf',on:'#04191c'},upcoming:{tone:'#e8a33d',on:'#2b1d05'}}};
 const painted=render(m.ProductionHome,{...props,data:{...data,...people},look,onColors:()=>{}});
 ok(/class="gh gs" data-look="dark" style="--ground:#081828"/.test(painted)&&/#1f7a8c/.test(painted)&&/Colores de la producción/.test(painted));
 const plain=render(m.ProductionHome,{...props,data:{...data,...people},look});ok(/data-look="dark"/.test(plain)&&!/Colores de la producción/.test(plain));
 ok(!/data-look|Colores de la producción/.test(page),'sin colores, el inicio queda como siempre');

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
 // Tu día a día y docentes ven Mi espacio (anotar y escribir), no producciones. El horario no se enseña: se arma con las preguntas.
 eq(m.tourForProfile('student').map(t=>t.id),['capture','write']);
 eq(m.tourForProfile('teacher').map(t=>t.id),['capture','write','calendar']);
 ok(/Llevar bata jueves/.test(m.tourForProfile('student')[0].text)&&/3B/.test(m.tourForProfile('teacher')[0].text));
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
 const hello=render(m.TeamWelcome,{onAccess:()=>{}});
 ok(/Hola\./.test(hello)&&/Tu día, en orden/.test(hello)&&/Hoy tienes clase/.test(hello)&&!/>Artistas<|>Estudios</.test(hello)&&!/Portada|Espera tu revisión/.test(hello)&&/>Empezar/.test(hello)&&/aria-label="Paso 1 de 4"/.test(hello),'empieza por el saludo, sin adelantar la pregunta que sigue');
 const signedIn=render(m.TeamWelcome,{userId:'u1',handle:'ana',name:'Ana',onRefresh:()=>{}});
 ok(/Hola, Ana\./.test(signedIn)&&/¿Qué te trae a Workspace\?/.test(signedIn)&&/aria-label="Paso 1 de 3"/.test(signedIn)&&!/Tu día, en orden|>Empezar|>Atrás</.test(signedIn),'quien ya entró no repite el saludo: empieza por la pregunta');
 const profiles=render(m.TeamWelcome,{userId:'u1',onRefresh:()=>{},initialStep:'profile'});
 ok(/¿Qué te trae a Workspace\?/.test(profiles)&&/role="radiogroup"/.test(profiles)&&(profiles.match(/role="radio"/g)||[]).length===3&&/>Mi día a día</.test(profiles)&&/>Artista independiente</.test(profiles)&&/>Estudio o equipo creativo</.test(profiles)&&!/>Docente</.test(profiles)&&!/Empresa o marca/.test(profiles),'tu día a día, artistas y estudios');
 eq(m.WELCOME_PROFILES,['student','freelance','studio']);eq(m.OFFERED_PERSONAL_PROFILES,['student','freelance']);
 ok(!/>Docentes</.test(hello),'el saludo ya no nombra a docentes');
 ok(/Escuela, trabajo, ejercicio y lo tuyo/.test(profiles)&&!/Continuar/.test(profiles)&&!/Anota tus tareas, ten tu horario/.test(profiles),'tocar un perfil ya es elegir; sin párrafos');
 const tour=render(m.TeamWelcome,{userId:'u1',onRefresh:()=>{},initialStep:'tour',initialProfile:'student'});
 ok(/aria-label="Paso 2 de 3"/.test(tour)&&/>Mi día a día</.test(tour)&&/Anota en una línea/.test(tour)&&/role="tablist"/.test(tour)&&/Llevar bata jueves/.test(tour)&&/Estás en Química/.test(tour)&&!/Gimnasio|Siempre sabe/.test(tour)&&/>Siguiente</.test(tour)&&!/Anota una tarea en una línea/.test(tour),'el recorrido se prueba, no se lee');
 ok(/aria-selected="true"[^>]*><span>Anota/.test(tour),'la etapa inicial «plan» de otro recorrido cae en la primera del escolar');
 const tourLast=render(m.TeamWelcome,{userId:'u1',onRefresh:()=>{},initialStep:'tour',initialProfile:'teacher',initialStage:'calendar'});
 ok(/>Continuar</.test(tourLast)&&/Cierre de calificaciones/.test(tourLast)&&!/>Siguiente</.test(tourLast),'la última etapa del recorrido docente lleva al siguiente paso');
 const studioTour=render(m.TeamWelcome,{userId:'u1',onRefresh:()=>{},initialStep:'tour',initialProfile:'studio'});
 ok(/Divide el trabajo/.test(studioTour)&&/Aprobada por el área/.test(studioTour),'estudios conservan el recorrido de producciones');
 const artistSetup=render(m.TeamWelcome,{onAccess:()=>{},initialStep:'artist',initialProfile:'freelance',initialArtist:{discipline:'music',goal:'dates'}});
 ok(/aria-label="Paso 3 de 5"/.test(artistSetup)&&/¿Qué creas\?/.test(artistSetup)&&/aria-checked="true"[^>]*data-discipline="music"/.test(artistSetup)&&/>Foto y video</.test(artistSetup)&&!/<select/.test(artistSetup),'disciplinas para tocar, sin menús');
 const artistTour=render(m.TeamWelcome,{onAccess:()=>{},initialStep:'tour',initialProfile:'freelance',initialArtist:{discipline:'visual',goal:'work'}});
 ok(/Tu obra, con su identidad/.test(artistTour)&&/Serie de ilustraciones/.test(artistTour)&&/Probar una paleta de dos colores/.test(artistTour)&&/Lanzamiento/.test(artistTour)&&!/Divide el trabajo|Aprobada por el área/.test(artistTour));
 const artistAccess=render(m.TeamWelcome,{onAccess:()=>{},initialStep:'next',initialProfile:'freelance',initialStage:'artist-dates'});
 ok(/aria-label="Paso 4 de 5"/.test(artistAccess)&&/>Crear mi GBA ID</.test(artistAccess)&&!/Tu espacio creativo|Ya tengo un GBA ID/.test(artistAccess),'el recorrido termina en el GBA ID, sin una pantalla que repita el botón; al volver se queda en la última etapa');
 const artistAccount=render(m.TeamWelcome,{userId:'artist',accountProfile:'freelance',onPersonal:()=>{}});
 ok(/Tu espacio creativo/.test(artistAccount)&&/Abrir mi espacio/.test(artistAccount)&&!/Únete a tu equipo/.test(artistAccount));
 ok(!/Divide el trabajo|Aprobada por el área/.test(tour),'recorrido individual sin repartir ni pedir una aprobación');
 const next=render(m.TeamWelcome,{userId:'u1',handle:'@ana',name:'Ana',onRefresh:()=>{},initialStep:'next',initialProfile:'studio'});
 ok(/Únete a tu equipo/.test(next)&&/<strong>@ana<\/strong>/.test(next)&&/Copiar/.test(next)&&/quien dirige tu equipo/.test(next)&&/Ya me invitaron, actualizar/.test(next));
 ok(/todavía no se pueden crear desde aquí/.test(next)&&/no te une a un equipo/.test(next)&&!/Saltar introducción/.test(next),'honesta: no promete crear espacios');
 const personal=render(m.TeamWelcome,{userId:'u1',handle:'ana',onRefresh:()=>{},initialStep:'next',initialProfile:'student'});
 ok(/Tu espacio personal/.test(personal)&&/Tu GBA ID está listo/.test(personal)&&/Tengo una invitación/.test(personal)&&!/Únete a tu equipo/.test(personal)&&!/Abrir mi espacio/.test(personal),'sin el espacio personal conectado no ofrece abrirlo');
 const personalOpen=render(m.TeamWelcome,{userId:'u1',handle:'ana',onRefresh:()=>{},initialStep:'next',initialProfile:'student',onPersonal:()=>{}});
 ok(/Abrir mi espacio/.test(personalOpen)&&!/cuéntanos cómo es tu semana/.test(personalOpen)&&!/en preparación/.test(personalOpen),'con «Mi espacio» la bienvenida lleva directo a él');
 const nextOpen=render(m.TeamWelcome,{userId:'u1',handle:'@ana',onRefresh:()=>{},initialStep:'next',initialProfile:'studio',onPersonal:()=>{}});
 ok(/Únete a tu equipo/.test(nextOpen)&&/tu espacio personal<\/button>/.test(nextOpen),'mientras llega la invitación se puede usar el espacio personal');
 const syncedProfile=render(m.TeamWelcome,{userId:'u1',accountProfile:'student'});
 ok(/Perfil de Workspace · Mi día a día/.test(syncedProfile)&&/Tu espacio personal/.test(syncedProfile),'recupera el perfil guardado sin depender de este dispositivo');
 const teacher=render(m.TeamWelcome,{userId:'u1',accountProfile:'teacher'});
 ok(/Tu espacio personal/.test(teacher)&&!/Únete a tu equipo/.test(teacher));
 const guest=render(m.TeamWelcome,{onAccess:()=>{}});
 ok(/Empezar/.test(guest)&&/Iniciar sesión/.test(guest),'ofrece el recorrido para registrarse o entrar directamente a una cuenta existente');
 const guestStudent=render(m.TeamWelcome,{onAccess:()=>{},initialStep:'next',initialProfile:'student',initialStage:'write'});
 ok(/>Crear mi GBA ID</.test(guestStudent)&&!/>Crear GBA ID<|Tu espacio personal|Únete a tu equipo/.test(guestStudent),'una sola vez «Crear GBA ID»');
 const signedLast=render(m.TeamWelcome,{userId:'u1',onRefresh:()=>{},onPersonal:()=>{},initialStep:'tour',initialProfile:'student',initialStage:'write'});
 ok(/>Abrir mi espacio</.test(signedLast)&&!/>Continuar</.test(signedLast),'con cuenta, el recorrido abre tu espacio directo');
 const entry=await fs.readFile('src/workspace/WorkspaceEntry.jsx','utf8');
 ok(/if \(isWorkspaceProfile\(welcome\?\.profile\)\) \{\s+queueWorkspaceProfile\(userId, welcome\?\.profile, welcome\?\.artist, action === 'login'\)/.test(entry),'el perfil elegido antes de iniciar sesión no se vuelve a preguntar');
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
