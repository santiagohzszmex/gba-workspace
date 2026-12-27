// Workspace · Espacio personal: modelo (grupos, «hoy/mañana», búsqueda), conexión real y de demostración, y pantalla (sin navegador).
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import path from 'node:path';import {pathToFileURL} from 'node:url';
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {build} from 'esbuild';
let checks=0;const eq=(a,b,m=`${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`)=>{assert.deepEqual(a,b,m);checks++;};const ok=(v,m)=>{assert.ok(v,m);checks++;};
const rejects=async(p,re,m)=>{await assert.rejects(p,re,m);checks++;};

await fs.mkdir(path.resolve('release-candidates'),{recursive:true});
const folder=await fs.mkdtemp(path.resolve('release-candidates','workspace-personal-'));
try{
 await build({stdin:{contents:"export * from './src/workspace/personalModel.mjs';export * from './src/workspace/personalSpaceApi.js';export * from './src/workspace/phoneHome.mjs';export {brief} from './src/workspace/personalDay.mjs';export {default as PersonalCalendar} from './src/workspace/PersonalCalendar.jsx';export {calendarDay} from './src/workspace/calendarModel.mjs';export {default as PersonalSpace} from './src/workspace/PersonalSpace.jsx';export {default as NoteSheet, NoteButton} from './src/workspace/NoteSheet.jsx';export {default as DaySetup, setupAreas} from './src/workspace/DaySetup.jsx';export * from './src/workspace/daySetup.mjs';export * from './src/workspace/PersonalSubjects.jsx';export {default as EditionCalendar} from './src/workspace/EditionCalendar.jsx';export {default as PersonalHome} from './src/workspace/PersonalHome.jsx';export {WorkspaceNavigation, SpaceSettingsButton} from './src/workspace/WorkspaceNavigation.jsx';",resolveDir:process.cwd(),sourcefile:'personal-entry.jsx',loader:'jsx'},outfile:path.join(folder,'personal.js'),bundle:true,platform:'node',format:'esm',packages:'external',loader:{'.css':'empty','.png':'dataurl'},define:{'import.meta.env':JSON.stringify({VITE_SUPABASE_URL:'https://fixture.supabase.co',VITE_SUPABASE_ANON_KEY:'fixture-local-only',DEV:false})},logLevel:'error'});
 const m=await import(pathToFileURL(path.join(folder,'personal.js')));
 const render=(c,p)=>renderToStaticMarkup(React.createElement(c,p));

 // Fechas: el día se cuenta en hora de Ciudad de México y vuelve a la misma fecha.
 const today=m.dayFromDate('2026-12-08');
 eq(m.dateFromDay(today),'2026-12-08');eq(m.dateFromDay(today+1),'2026-12-09');eq(m.dayFromDate(null),null);eq(m.dateFromDay(null),null);

 // Agregar rápido: «hoy», «mañana» y «pasado mañana» al final ponen la fecha; lo demás queda sin fecha.
 eq(m.quickTask('Leer el capítulo 4 mañana',today),{title:'Leer el capítulo 4',day:today+1});
 eq(m.quickTask('Examen pasado mañana',today),{title:'Examen',day:today+2},'«pasado mañana» no se confunde con «mañana»');
 eq(m.quickTask('  Entregar ensayo HOY ',today),{title:'Entregar ensayo',day:today});
 eq(m.quickTask('Preparar la mañana del lunes',today).day,null,'sólo cuenta al final');
 eq(m.quickTask('mañana',today).title,'mañana','una palabra sola es el título, no una fecha vacía');

 // Registro rápido en una sola línea: fechas en español, #materia y ! (el 8 de diciembre de 2026 es martes).
 const subs=[{id:'s1',name:'Biología',color:'jade',grade_scale:10,schedule:[{day:1,start:'08:00',end:'09:30'},{day:3,start:'08:00',end:'09:30'}]},{id:'s2',name:'Historia de México',color:'tierra',grade_scale:100,schedule:[]}];
 const q=(text,extra)=>m.quickTask(text,today,subs);
 eq(m.weekday(today),2,'martes');
 eq(q('Ejercicios pág. 52 #bio viernes !'),{title:'Ejercicios pág. 52',day:today+3,subject:'Biología',priority:'high'},'#materia por el principio del nombre, día de la semana y !');
 eq(q('Cuestionario #bio para la próxima clase'),{title:'Cuestionario',day:today+1,nextClass:true,subject:'Biología'},'«próxima clase» usa el horario (miércoles)');
 eq(q('Mapa #historia próxima clase'),{title:'Mapa',day:null,needsSchedule:true,subject:'Historia de México'},'sin horario avisa en vez de inventar');
 eq(q('Exposición 20 de enero !!'),{title:'Exposición',day:m.dayFromDate('2027-01-20'),priority:'urgent'},'una fecha pasada del año salta al siguiente');
 eq(q('Mapa conceptual el 15').day,m.dayFromDate('2026-12-15'));
 eq(q('Repasar 3/12').day,m.dayFromDate('2027-12-03'),'dd/mm ya pasado: el próximo año');
 eq(q('Maqueta en 3 días').day,today+3);eq(q('Ensayo en dos semanas').day,today+14);
 eq(q('Ensayo la próxima semana').day,today+6,'el lunes que sigue');
 eq(q('Leer el lunes').day,today+6);eq(q('Leer hoy martes').title,'Leer hoy','el mismo día de la semana es dentro de 7 días');
 eq(q('Ver la película del viernes'),{title:'Ver la película del viernes',day:null},'«del viernes» es parte del título');
 eq(q('Tarea #quimica mañana'),{title:'Tarea',day:today+1,subject:'Química'},'materias frecuentes aunque todavía no estén registradas');
 eq(q('Leer el capítulo 4'),{title:'Leer el capítulo 4',day:null});eq(q('Rehacer el 31 de febrero').day,null,'una fecha imposible no se inventa');
 // Avisos pegados de otra plataforma: la fecha en medio del texto, sin etiquetas ni hora en el título.
 eq(q('Entrega: Ensayo final · Fecha límite: 15 de diciembre, 23:59'),{title:'Ensayo final',day:m.dayFromDate('2026-12-15')});
 eq(q('Tarea: Reporte de lectura. Vence el viernes 18 de diciembre de 2026 a las 11:59 p.m.'),{title:'Reporte de lectura',day:m.dayFromDate('2026-12-18')});
 eq(q('Proyecto integrador fecha de entrega 20/01/2027'),{title:'Proyecto integrador',day:m.dayFromDate('2027-01-20')});
 eq(q('Exposición equipo 3 | 2026-12-18 | Historia'),{title:'Exposición equipo 3 · Historia',day:m.dayFromDate('2026-12-18')});
 eq(q('Cuestionario 2 - entrega 17/12'),{title:'Cuestionario 2',day:m.dayFromDate('2026-12-17')},'la etiqueta tras un guion no queda en el título');
 eq(q('Ir a la entrega mañana'),{title:'Ir a la entrega',day:today+1},'sin separador, «entrega» es parte del título');
 eq(q('Leer 3/4 del libro').day,null,'una fracción en medio no es fecha');eq(q('15 de diciembre'),{title:'15 de diciembre',day:null},'sólo una fecha no hace una tarea');
 // La clase en la que estás: 5 minutos antes, durante y hasta 20 minutos después; si se enciman, la más reciente.
 const wed=today+1, two=[...subs,{id:'s3',name:'Arte',color:'rosa',schedule:[{day:3,start:'09:30',end:'11:00'}]}];
 eq([m.currentClass(subs,wed,7*60+55)?.name,m.currentClass(subs,wed,9*60+45)?.name,m.currentClass(subs,wed,9*60+51),m.currentClass(subs,wed,7*60+50)],['Biología','Biología',null,null]);
 eq(m.currentClass(two,wed,9*60+40)?.name,'Arte','al encimarse gana la que empezó después');
 eq(m.mexicoMinutes(new Date('2026-12-09T14:45:00Z')),8*60+45,'hora de Ciudad de México');

 // Abrir para anotar: acceso directo y «Compartir»; el nombre de la app que comparte no se cuela en el título.
 eq(m.readLaunch('?tarea-titulo=Teams&tarea-texto=Entrega%3A%20Ensayo%20final'),{text:'Entrega: Ensayo final'});
 eq(m.readLaunch('?tarea-titulo=Reporte%20de%20pr%C3%A1ctica%203&tarea-texto=para%20el%20viernes'),{text:'Reporte de práctica 3 · para el viernes'});
 eq(q(m.readLaunch('?tarea-titulo=Reporte%20de%20pr%C3%A1ctica%203&tarea-texto=para%20el%20viernes').text),{title:'Reporte de práctica 3',day:today+3});
 eq([m.readLaunch('?nueva-tarea=1'),m.readLaunch('?workspace-preview=1'),m.readLaunch('')],[{text:''},null,null]);
 ok(m.readLaunch('?tarea-texto='+'a'.repeat(500)).text.length===200,'como mucho 200 caracteres');

 // Materias: horario en texto, clases del día, próxima clase y promedio en su escala.
 eq(m.scheduleText(subs[0].schedule),'Lun y Mié · 8:00–9:30');
 eq(m.scheduleText([{day:5,start:'12:30',end:'14:00'},{day:2,start:'10:00',end:'11:00'}]),'Mar · 10:00–11:00 / Vie · 12:30–14:00');
 eq(m.classesOn(subs,today+1).map(c=>[c.subject.name,c.start]),[['Biología','08:00']]);eq(m.classesOn(subs,today),[]);
 eq(m.nextClassDay(subs[0],today+1),today+6,'después del miércoles, el lunes');eq(m.nextClassDay(subs[1],today),null);
 const graded=[{subject:'Biología',grade:9,done_at:'x',day:today-3},{subject:'biologia',grade:8.5,done_at:'x'},{subject:'Biología',grade:null,done_at:null,day:today-1},{subject:'Biología',done_at:null,day:today+2,priority:'normal',title:'a'}];
 eq((({open,late,graded:g,average})=>({open,late,g,average}))(m.subjectStats(subs[0],graded,today)),{open:2,late:1,g:2,average:8.8},'promedio con una decimal, sin contar lo no calificado');
 eq([m.gradeText(8.75,10),m.gradeText(95,100),m.gradeText(null)],['8.75/10','95/100','']);
 ok(m.validSlot({day:1,start:'08:00',end:'09:00'})&&!m.validSlot({day:1,start:'09:00',end:'08:00'})&&!m.validSlot({day:0,start:'08:00',end:'09:00'}));

 // Grupos: vencidas, hoy, mañana, semana, más adelante, sin fecha y listas; dentro, por prioridad.
 const t=(id,offset,extra={})=>m.withDay({id,title:id,subject:'',notes:'',priority:'normal',done_at:null,due_on:offset==null?null:m.dateFromDay(today+offset),...extra});
 const tasks=[t('late',-2),t('today',0),t('urgent-today',0,{priority:'urgent'}),t('tomorrow',1),t('week',5),t('later',20),t('someday',null),t('done',0,{done_at:'2026-12-08T10:00:00Z'})];
 const groups=m.groupTasks(tasks,today);
 eq(groups.map(g=>g.key),['late','today','tomorrow','week','later','someday','done']);
 eq(groups.find(g=>g.key==='today').rows.map(r=>r.id),['urgent-today','today'],'lo urgente primero');
 eq(groups.map(g=>m.TASK_GROUPS[g.key]),['Vencidas','Hoy','Mañana','Próximos 7 días','Más adelante','Sin fecha','Listas']);
 eq(m.groupTasks([],today),[],'sin tareas no hay grupos vacíos');

 // Inicio: lo de hoy (con lo vencido), lo que viene y documentos recientes.
 const docs=[{id:'d1',title:'Apuntes de fotosíntesis',subject:'Biología',updated_at:'2026-12-08T10:00:00Z'},{id:'d2',title:'Ensayo',subject:'Literatura',updated_at:'2026-12-07T10:00:00Z'}];
 const summary=m.personalSummary(tasks,docs,today);
 eq(summary.focus.map(r=>r.id),['late','urgent-today','today']);
 eq(summary.upcoming.map(r=>r.id),['tomorrow','week','later']);
 eq([summary.someday,summary.openCount,summary.recent.map(d=>d.id)],[1,7,['d1','d2']]);

 // Búsqueda: sin acentos ni mayúsculas, todas las palabras, en título, materia y notas.
 const found=m.searchPersonal('BIOLOGIA',[t('x',1,{title:'Examen',subject:'Biología'}),t('y',1,{title:'Ensayo',notes:'citar el libro de biología'}),t('z',1,{title:'Otra'})],docs);
 eq([found.tasks.map(r=>r.id),found.documents.map(d=>d.id)],[['y','x'],['d1']],'ordenadas como en la lista');
 eq(m.searchPersonal('ensayo literatura',[],docs).documents.map(d=>d.id),['d2'],'todas las palabras deben coincidir');
 eq(m.searchPersonal('   ',tasks,docs),{tasks:[],documents:[]});
 eq(m.subjectsOf([t('a',1,{subject:'Historia'}),t('b',1,{subject:'historia '})],docs),['Biología','Historia','Literatura'],'materias sin repetir');

 // Conexión real: sólo campos permitidos, revisión obligatoria y conflicto claro cuando otro dispositivo guardó antes.
 const calls=[];let answer={data:[],error:null};
 const client={from(table){const q={table,ops:[]};calls.push(q);const chain=new Proxy({},{get(_,op){if(op==='then')return (res,rej)=>Promise.resolve(answer).then(res,rej);return (...args)=>{q.ops.push([op,...args]);return chain;};}});return chain;}};
 const api=m.personalSpaceApi(client);
 answer={data:{id:'t1',title:'Leer',revision:1},error:null};
 await api.createTask({title:'Leer',due_on:'2026-12-09',owner_id:'otra-persona',revision:99});
 eq(calls.at(-1).ops[0],['insert',{title:'Leer',due_on:'2026-12-09',space_kind:'personal'}],'el dueño y la revisión los pone la base, no el navegador');
 answer={data:[{id:'t1',revision:2}],error:null};
 eq(await api.updateTask({id:'t1',revision:1},{done_at:'2026-12-08T12:00:00Z',owner_id:'x'}),{id:'t1',revision:2});
 eq(calls.at(-1).ops.slice(0,3),[['update',{done_at:'2026-12-08T12:00:00Z'}],['eq','id','t1'],['eq','revision',1]]);
 answer={data:[],error:null};
 await rejects(api.updateDocument({id:'d1',revision:4},{content:{type:'doc'}}),e=>e.code==='conflict'&&/otra ventana o dispositivo/.test(e.message));
 answer={data:null,error:{message:'relation "public.workspace_personal_tasks" does not exist'}};
 await rejects(api.load(),/todavía no está disponible/,'sin la migración el mensaje es claro');
 answer={data:null,error:{message:'TypeError: Failed to fetch'}};
 await rejects(api.deleteTask({id:'t1'}),/Sin conexión/);
 answer={data:null,error:{message:'Llegaste al límite de 5,000 tareas personales.'}};
 await rejects(api.createTask({title:'x'}),/Llegaste al límite de 5,000 tareas/);
 ok(calls.every(q=>/^workspace_personal_(tasks|documents|subjects|preferences|checkins)$/.test(q.table)),'sólo toca las tablas del espacio personal');

 // Demostración: guarda en este navegador, con revisiones, conflictos y enlaces como la real.
 const store=new Map();const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 const demo=m.demoPersonalSpaceApi(storage,'demo',()=>m.personalDemoSeed('2026-12-08'));
 const first=await demo.load();
 ok(first.tasks.length>=5&&first.documents.length>=2&&first.documents.every(d=>d.content===undefined),'la lista de documentos no trae su contenido');
 const doc=await demo.createDocument({title:'Guía',subject:'Historia'});
 const task=await demo.createTask({title:'Estudiar',document_id:doc.id});
 const saved=await demo.updateDocument(doc,{content:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Revolución'}]}]}});
 eq(saved.revision,doc.revision+1);
 await rejects(demo.updateDocument(doc,{title:'Vieja'}),e=>e.code==='conflict','una revisión vieja no pisa lo guardado');
 await rejects(demo.updateTask(task,{title:'   '}),/no puede quedar vacío/);
 await demo.deleteDocument(saved);
 const after=m.demoPersonalSpaceApi(storage,'demo');const reloaded=await after.load();
 eq(reloaded.tasks.find(r=>r.id===task.id).document_id,null,'borrar el documento deja la tarea sin enlace');
 ok(!reloaded.documents.some(d=>d.id===doc.id)&&reloaded.tasks.length===first.tasks.length+1,'se conserva al volver a abrir');

 // Calificación y materias en la conexión real.
 answer={data:{id:'t2',title:'Ensayo',grade:'9.50',revision:2},error:null};
 eq((await api.createTask({title:'Ensayo',grade:9.5})).grade,9.5,'la calificación llega como número');
 answer={data:[{id:'t2',grade:'10.00',revision:3}],error:null};
 eq((await api.updateTask({id:'t2',revision:2},{grade:10})).grade,10);
 eq(calls.at(-1).ops[0],['update',{grade:10}]);
 answer={data:{id:'s1',name:'Biología'},error:null};
 await api.createSubject({name:'Biología',color:'jade',schedule:[{day:1,start:'08:00',end:'09:00'}],owner_id:'x',revision:5});
 eq([calls.at(-1).table,calls.at(-1).ops[0]],['workspace_personal_subjects',['insert',{name:'Biología',color:'jade',schedule:[{day:1,start:'08:00',end:'09:00'}],space_kind:'personal'}]],'materias: sólo campos permitidos');
 answer={data:null,error:{message:'duplicate key value violates unique constraint "workspace_personal_subjects_name"'}};
 await rejects(api.createSubject({name:'Biología'}),/Ya tienes algo con ese nombre/);
 answer={data:null,error:{message:'Revisa el horario: cada clase necesita día…'}};
 await rejects(api.createSubject({name:'Arte',schedule:[{}]}),/Revisa el horario/);
 // Demostración: materias con horario, calificaciones y las mismas reglas.
 eq((await demo.load()).subjects.map(s=>s.name).sort((a,b)=>a.localeCompare(b,'es')),['Biología','Futbol','Gimnasio','Historia','Leer','Literatura','Matemáticas']);
 eq((await demo.load()).subjects.map(s=>s.kind).sort().join(' '),'actividad actividad materia materia materia materia personal','la demostración trae escuela, deporte y algo personal');
 await rejects(demo.createSubject({name:'Club',kind:'club'}),/tipo de área/);
 eq((await demo.createSubject({name:'Cafetería',kind:'trabajo'})).kind,'trabajo');
 ok((await demo.load()).tasks.some(t=>t.grade===9),'la demostración trae calificaciones');
 const arte=await demo.createSubject({name:' Arte ',color:'rosa',schedule:[{day:2,start:'16:00',end:'17:00'}]});
 eq([arte.name,arte.grade_scale,arte.revision],['Arte',10,1]);
 await rejects(demo.createSubject({name:'arte'}),/Ya tienes algo/);
 await rejects(demo.createSubject({name:'Dibujo',schedule:[{day:2,start:'17:00',end:'16:00'}]}),/Revisa el horario/);
 const arte2=await demo.updateSubject(arte,{grade_scale:100});eq(arte2.revision,2);
 await rejects(demo.updateSubject(arte,{name:'Vieja'}),e=>e.code==='conflict');
 const gradedTask=await demo.createTask({title:'Boceto',subject:'Arte'});
 await rejects(demo.updateTask(gradedTask,{grade:120}),/0 a 100/);
 eq((await demo.updateTask(gradedTask,{grade:95})).grade,95);
 await demo.deleteSubject(arte2);ok(!(await demo.load()).subjects.some(s=>s.id===arte.id)&&(await demo.load()).tasks.some(t=>t.id===gradedTask.id),'borrar la materia deja sus tareas');

 // Anotar: una hoja corta que entiende lo escrito y ya sabe dónde estás.
 const sheet=p=>render(m.NoteSheet,{registered:subs,today,onCreate:async()=>true,onRepeat:()=>{},onClose:()=>{},...p});
 const quick=sheet({start:{text:'Cuestionario #bio próxima clase !'}});
 ok(/data-set="" aria-expanded="false"><span>Biología</.test(quick)&&/<small>próxima clase<\/small>/.test(quick)&&/aria-pressed="true" aria-label="Importante"/.test(quick)&&/>Guardar</.test(quick),'materia, fecha e importante salen de lo escrito');
 ok(!/role="group" aria-label="Área"|¿Para cuándo\?/.test(quick),'las listas de áreas y fechas sólo salen si las tocas');
 // En clase, la materia viene puesta y se nota; se puede cambiar.
 const minuteOf=text=>m.minutes(text),bioNow=m.whereNow({areas:subs,today:today+1,minute:minuteOf('08:45')});
 eq([bioNow.kind,bioNow.name,bioNow.state],['area','Biología','now']);
 const inClass=sheet({where:bioNow,start:{text:'Mapa conceptual'},today:today+1});
 ok(/Estás en Biología hasta las/.test(inClass)&&/>Biología</.test(inClass)&&/<small>próxima clase<\/small>/.test(inClass),'Biología por estar ahí, para la próxima clase');
 const empty=sheet({where:bioNow,today:today+1});
 ok(/>Guardar así</.test(empty)&&/>Ejercicios</.test(empty),'en clase se puede guardar sin escribir nada');
 const otherSubject=sheet({where:bioNow,start:{text:'Mapa #historia'},today:today+1});
 ok(/>Historia de México</.test(otherSubject)&&!/data-set=\"\"[^>]*><span>Biología/.test(otherSubject),'«#» manda sobre dónde estás');
 eq(m.quickTask('Leer el capítulo 5 para la próxima clase',today+1,subs,{fallbackSubject:'Biología'}),{title:'Leer el capítulo 5',day:today+6,nextClass:true},'«próxima clase» con la materia de la clase de ahora');
 // Lo escrito dice de qué materia es: un tema claro gana al lugar; una palabra suelta de escuela, no.
 const temas=[...subs,{id:'pm',name:'Pensamiento Matemático',kind:'materia',color:'jade',schedule:[{day:4,start:'09:00',end:'10:00'}]}],nota=(texto,p={})=>sheet({registered:temas,start:{text:texto},...p}),enArea=html=>html.match(/data-area=""[^>]*>(.*?)<svg/)[1].replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
 eq(enArea(nota('investigar qué es la parábola')),'Pensamiento Matemático por «parábola»');ok(/<small>próxima clase<\/small>/.test(nota('investigar qué es la parábola')),'y queda para su próxima clase');
 eq(enArea(nota('investigar qué es la parábola',{where:bioNow,today:today+1})),'Pensamiento Matemático por «parábola»','aunque estés en Biología');
 eq(enArea(nota('mapa conceptual',{where:bioNow,today:today+1})),'Biología');
 const sin=temas.filter(item=>!/Historia/.test(item.name)),suya=[...sin,{id:'ch',name:'Conciencia Histórica',kind:'actividad',color:'oro',schedule:[]}],guerra='Investigación sobre la Segunda Guerra Mundial';
 eq([enArea(nota(guerra,{registered:suya})),enArea(nota(guerra,{registered:sin}))],['Conciencia Histórica por «Guerra Mundial»','¿De qué materia?'],'usa la tuya; si no la tienes, pregunta en vez de inventar «Historia»');
 eq([enArea(nota('apuntes')),enArea(nota('comprar leche'))],['¿De qué materia?','Sin área']);
 eq(enArea(nota('investigar qué es la parábola #bio')),'Biología','«#» manda');
 eq(enArea(nota('investigar qué es la parábola',{start:{text:'investigar qué es la parábola',subject:'Biología'}})),'Biología','lo que tocas manda');
 eq(enArea(sheet({registered:temas,task:{id:'t',title:'Investigar la parábola',subject:'',due_on:null,revision:1}})),'Sin área','abrir una tarea guardada no la cambia');
 const outside=sheet({});
 ok(/>Sin área</.test(outside)&&/>Sin fecha</.test(outside)&&/class="gh-btn" disabled=""/.test(outside)&&/¿Qué tienes que hacer\?/.test(outside),'fuera de clase no se adivina nada y hace falta escribir');
 // Dónde estás: la escuela entera cuando no se sabe la clase, y un rato antes y después de cada cosa.
 const escuela={days:[1,2,3,4,5],start:'07:00',end:'13:10'};
 eq(m.whereNow({areas:[],school:escuela,today:today+1,minute:minuteOf('09:00')}).kind,'school');
 eq([m.whereNow({areas:[],school:escuela,today:today+1,minute:minuteOf('13:10')}),m.whereNow({areas:[],school:escuela,today:today+4,minute:minuteOf('09:00')})],[null,null],'ya saliste, o es sábado');
 ok(/Anotar en la escuela/.test(render(m.NoteButton,{where:{kind:'school'}}))&&/Anotar en Biología/.test(render(m.NoteButton,{where:bioNow}))&&/<span>Anotar<\/span>/.test(render(m.NoteButton,{where:null})),'el botón dice dónde quedará');
 eq(m.schoolBlock(escuela,[{name:'Arte',kind:'materia',schedule:[{day:1,start:'07:00',end:'08:00'}]}]).schedule.map(slot=>slot.day),[2,3,4,5],'los días con materias puestas no repiten el bloque de escuela');
 const bloque=m.schoolBlock(escuela,subs),enEscuela=sheet({where:m.whereNow({areas:[],school:escuela,today:today+1,minute:minuteOf('09:00')}),school:bloque,today:today+1});
 ok(/aria-expanded="true">¿De qué materia\?/.test(enEscuela)&&/role="group" aria-label="Área"/.test(enEscuela)&&/data-day=""[^>]*>Mañana</.test(enEscuela)&&!/próxima clase/.test(enEscuela),'en la escuela, sin saber la clase, pregunta la materia');
 eq([m.nextClassDay(bloque,today+3),m.nextClassDay({schedule:[]},today)],[today+6,null],'del viernes al lunes, aunque el lunes ya tenga sus clases puestas');
 eq([m.validSchool({days:[1],start:'13:00',end:'07:00'}),m.validSchool({days:[],start:'07:00',end:'13:00'}),m.validSchool({days:[5,1,1],start:'07:00',end:'13:10'})],[null,null,{days:[1,5],start:'07:00',end:'13:10'}]);
 // Materias: semana, tarjetas con pendientes y promedio, editor y «Hoy tienes clase».
 const subjectsHtml=render(m.SubjectsSection,{subjects:subs,tasks:graded,today,busy:false,editing:null,onEdit:()=>{},onCreate:()=>{},onUpdate:()=>{},onDelete:()=>{},onTasks:()=>{}});
 ok(/Tu semana/.test(subjectsHtml)&&/aria-label="Lunes"/.test(subjectsHtml)&&/Lun y Mié · 8:00–9:30/.test(subjectsHtml));
 ok(/8\.8\/10/.test(subjectsHtml)&&/1 vencida/.test(subjectsHtml)&&/Sin calificaciones/.test(subjectsHtml)&&/Agregar horario/.test(subjectsHtml));
 ok(/Agrega tus áreas/.test(render(m.SubjectsSection,{subjects:[],tasks:[],today,editing:null,onEdit:()=>{}})));
 ok(/Agrega tus áreas/.test(render(m.SubjectsSection,{school:false,subjects:[],tasks:[],today,editing:null,onEdit:()=>{}}))&&/Nueva área/.test(render(m.SubjectsSection,{school:false,subjects:[],tasks:[],today,editing:null,onEdit:()=>{}})),'sin perfil escolar: «Agrega tus áreas»');
 const editor=render(m.SubjectsSection,{subjects:subs,tasks:[],today,editing:subs[0],onEdit:()=>{},onCreate:()=>{},onUpdate:()=>{},onDelete:()=>{},onTasks:()=>{}});
 ok(/Editar Biología/.test(editor)&&/value="Biología"/.test(editor)&&/aria-label="Lunes" aria-pressed="true"|aria-pressed="true" aria-label="Lunes"/.test(editor)&&/De 0 a 100/.test(editor));
 // Inicio con widgets: qué ver, en qué orden y de qué tamaño, guardado en el dispositivo.
 eq(m.DEFAULT_HOME.map(w=>w.id),['classes','upcoming','habits','grades','docs']);
 ok(m.DEFAULT_HOME.every(w=>m.HOME_WIDGETS[w.id].sizes.includes(w.size)),'cada widget empieza en un tamaño que admite');
 eq(m.normalizeHome([{id:'docs',size:'gigante'},{id:'docs',size:'small'},{id:'reloj'},null,{id:'counts',size:'large'}]),[{id:'docs',size:'medium'},{id:'counts',size:'medium'}],'sin desconocidos ni repetidos; «Pendientes» no admite grande');
 eq(m.normalizeHome('roto'),m.DEFAULT_HOME,'si lo guardado no sirve, vuelve al original');
 eq(m.normalizeHome([{id:'quick',size:'large'},{id:'docs',size:'small'}]),m.DEFAULT_HOME,'lo guardado del inicio anterior empieza con el nuevo');
 eq(m.widgetsAvailable([]),['upcoming','docs','counts'],'sin áreas: ni «Tu día» ni «Cómo vas»');
 eq(m.widgetsAvailable([{name:'Futbol',kind:'actividad'}]).includes('grades'),false,'sin materias no hay promedios');
 eq([m.widgetsAvailable(subs).includes('habits'),m.widgetsAvailable(subs,true).includes('habits')],[false,true],'«Actividades» sólo cuando hay alguna que contar');
 ok(m.widgetsAvailable(subs).includes('classes')&&m.widgetsAvailable(subs).includes('grades'));
 // El inicio se guarda en la cuenta: lectura, «upsert» y el inicio original como null.
 answer={data:{home:[{id:'docs',size:'small'}]},error:null};
 eq(await api.saveHome([{id:'docs',size:'small'}]),[{id:'docs',size:'small'}]);
 eq([calls.at(-1).table,calls.at(-1).ops[0]],['workspace_personal_preferences',['upsert',{home:[{id:'docs',size:'small'}],space_kind:'personal'},{onConflict:'owner_id,space_kind'}]],'el inicio es por espacio; el dueño lo pone la base');
 answer={data:{home:null},error:null};eq(await api.saveHome(undefined),null);eq(calls.at(-1).ops[0][1],{home:null,space_kind:'personal'},'volver al original guarda null');
 answer={data:{id:'obra',title:'Escribir una letra'},error:null};
 const creative=m.personalSpaceApi(client,'creative');
 await creative.createTask({title:'Escribir una letra',space_kind:'personal'});
 eq(calls.at(-1).ops[0],['insert',{title:'Escribir una letra',space_kind:'creative'}],'la conexión selecciona el espacio, no el formulario');
 await creative.openDocument('obra');
 ok(calls.at(-1).ops.some(op=>JSON.stringify(op)===JSON.stringify(['eq','space_kind','creative'])),'el documento se busca en el espacio activo');
 answer={data:null,error:{message:'Revisa el inicio: cada widget…'}};await rejects(api.saveHome([{}]),/No pudimos guardar tu inicio/);
 const byTable=prefs=>m.personalSpaceApi({from(table){const chain=new Proxy({},{get(_,op){if(op==='then')return (res,rej)=>Promise.resolve(table==='workspace_personal_preferences'?{data:prefs,error:null}:{data:[],error:null}).then(res,rej);return ()=>chain;}});return chain;}});
 eq((await byTable({home:[{id:'quick',size:'large'}]}).load()).home,[{id:'quick',size:'large'}],'load trae el inicio de la cuenta');
 eq((await byTable(null).load()).home,null,'sin fila: el inicio original');
 const homeMap=new Map(),demoHome=m.demoPersonalSpaceApi({getItem:k=>homeMap.get(k)??null,setItem:(k,v)=>homeMap.set(k,v)},'k');
 eq((await demoHome.load()).home,null);await demoHome.saveHome([{id:'docs',size:'large'}]);eq((await demoHome.load()).home,[{id:'docs',size:'large'}],'la demostración también lo guarda');
 // Los colores van en la misma fila que el inicio y no lo tocan.
 answer={data:{palette:['#0b2239']},error:null};eq(await api.savePalette(['#0B2239','azul']),['#0b2239']);
 eq(calls.at(-1).ops[0],['upsert',{palette:['#0b2239'],space_kind:'personal'},{onConflict:'owner_id,space_kind'}],'los colores se guardan sin mandar el inicio');
 answer={data:null,error:{message:'violates check constraint "workspace_personal_preferences_palette"'}};await rejects(api.savePalette([]),/No pudimos guardar tus colores/);
 eq((await byTable({home:null,palette:['#0b2239']}).load()).palette,['#0b2239'],'load trae los colores de la cuenta');
 const older={from(table){let fields='';const chain=new Proxy({},{get(_,op){if(op==='then')return (res,rej)=>Promise.resolve(table!=='workspace_personal_preferences'?{data:[],error:null}:/palette/.test(fields)?{data:null,error:{message:'column workspace_personal_preferences.palette does not exist'}}:{data:{home:[{id:'docs',size:'small'}]},error:null}).then(res,rej);return (...args)=>{if(op==='select')fields=args[0];return chain;};}});return chain;}};
 const old=await m.personalSpaceApi(older).load();eq([old.home,old.palette],[[{id:'docs',size:'small'}],[]],'si la base aún no guarda colores, el espacio abre con los originales');
 await demoHome.savePalette(['#0b2239']);eq([(await demoHome.load()).palette,(await demoHome.load()).home],[['#0b2239'],[{id:'docs',size:'large'}]],'la demostración también guarda los colores');
 // Los colores se ven al tocarlos, pero sólo se guardan con «Guardar».
 const spaceCode=await fs.readFile('src/workspace/PersonalSpace.jsx','utf8'),modalCode=await fs.readFile('src/workspace/ColorsModal.jsx','utf8');
 ok(/onPreview=\{setTrying\} onSave=\{saveLook\}/.test(spaceCode)&&(spaceCode.match(/savePalette/g)||[]).length===1,'elegir un color no lo guarda');
 ok(/type="submit"[^>]*>\{saving \? tr\('Guardando…'\) : tr\('Guardar'\)\}/.test(modalCode)&&/¿Salir sin guardar los colores\?/.test(modalCode),'hay botón de guardar y pregunta antes de salir');
 eq(m.homeCounts([{day:today-1},{day:today},{day:today+3},{day:today+9},{day:null},{day:today,done_at:'x'}],today),{late:1,today:1,week:1,someday:1});
 // En el servidor de pruebas no hay ventana ancha: es la versión fija, la del celular.
 const board=render(m.PersonalHome,{layout:[{id:'counts',size:'small'},{id:'docs',size:'small'}],available:['classes','upcoming','docs','counts'],render:Object.fromEntries(['classes','upcoming','grades','docs','counts'].map(id=>[id,form=>`[${id} ${form}]`])),onChange:()=>{},onReset:()=>{}});
 ok(/\[classes v\].*\[upcoming l\].*\[docs m\]/.test(board)&&!/\[grades|\[counts/.test(board),'sin personalizar: el orden original, sin los opcionales ni los que no aplican');
 ok(board.indexOf('Personalizar inicio')>0&&board.indexOf('Personalizar inicio')<board.indexOf('[classes v]'),'el teléfono también se personaliza, y el botón va arriba de los widgets');
 const chico=render(m.PersonalHome,{layout:m.DEFAULT_HOME,phone:[{id:'docs',size:'small'},{id:'classes',size:'small'},{id:'upcoming',size:'large',off:true},{id:'counts',size:'large'}],available:['classes','upcoming','docs','counts'],render:Object.fromEntries(['classes','upcoming','grades','docs','counts'].map(id=>[id,form=>`[${id} ${form}]`])),onChange:()=>{},onReset:()=>{},onPhone:()=>{}});
 ok(/\[docs s\].*\[classes s\].*\[counts/.test(chico)&&!/\[upcoming/.test(chico),'con su orden, sus tamaños y sin lo que quitaste');

// Si la base todavía no guarda lugares, el acomodo se queda en el dispositivo y el orden, en la cuenta.
{
  const store = new Map(), storage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) };
  let strict = true, saved = null;
  const client = { from: table => { let body; const chain = new Proxy({}, { get: (_, op) => op === 'then' ? (yes, no) => Promise.resolve(table !== 'workspace_personal_preferences' ? { data: [], error: null }
    : body && strict && body.home?.some(item => 'x' in item) ? { data: null, error: { message: 'Revisa el inicio: cada widget…' } } : { data: { home: body ? (saved = body.home) : saved }, error: null }).then(yes, no)
    : (...args) => { if (op === 'upsert') body = args[0]; return chain; } }); return chain; } };
  const api = m.personalSpaceApi(client, 'personal', storage), desk = [{ id: 'docs', size: 'small', x: 3, y: 2, w: 6, h: 8 }];
  eq(await api.saveHome(desk), desk); eq(saved, [{ id: 'docs', size: 'small' }], 'la cuenta recibe lo que acepta'); eq((await api.load()).home, desk, 'al abrir sigue donde lo dejaste');
  saved = [{ id: 'upcoming', size: 'large' }]; eq((await api.load()).home, saved, 'si lo cambiaste en otro dispositivo, gana la cuenta');
  strict = false; eq(await api.saveHome(desk), desk); eq([saved, store.size], [desk, 0], 'con la base nueva todo va a la cuenta');
}

 // Áreas con tipo: materias con calificaciones; trabajo, deportes y lo personal sin ellas.
 const futbol={id:'s3',name:'Futbol',kind:'actividad',color:'oro',grade_scale:10,schedule:[{day:3,start:'08:30',end:'10:00'}]};
 const casa={id:'s4',name:'Casa',kind:'personal',color:'pizarra',grade_scale:10,schedule:[]};
 eq([m.kindOf(subs[0]),m.kindOf(futbol),m.kindOf({kind:'otro'})],['materia','actividad','materia'],'sin tipo (o desconocido) es materia');
 eq([m.hasGrades(subs[0]),m.hasGrades(futbol)],[true,false]);
 eq(m.PERSONAL_SECTIONS.subjects,'Áreas','«Áreas» para todos: la escuela es una parte de la semana');
 const nueva=school=>render(m.SubjectEditor,{subject:null,subjects:[],school,busy:false});
 ok([true,false].every(school=>/<h2>Nueva área</.test(nueva(school))),'el botón y el formulario dicen lo mismo');
 ok(/value="materia"[^>]*checked|checked=""[^>]*value="materia"/.test(nueva(true))&&/value="actividad"[^>]*checked|checked=""[^>]*value="actividad"/.test(nueva(false)),'con perfil escolar empieza en materia; sin él, en actividad');
 eq(m.areasByKind([futbol,...subs,casa]).map(g=>[g.kind,g.rows.length]),[['materia',2],['actividad',1],['personal',1]],'agrupadas en orden, sin grupos vacíos');
 const mixed=render(m.SubjectsSection,{subjects:[...subs,futbol,casa],tasks:graded,today,busy:false,editing:null,onEdit:()=>{},onCreate:()=>{},onUpdate:()=>{},onDelete:()=>{},onTasks:()=>{}});
 ok(/>Materias <span>2</.test(mixed)&&/>Deportes y actividades <span>1</.test(mixed)&&/>Personal <span>1</.test(mixed),'con varios tipos, cada uno con su título');
 ok((mixed.match(/<dt>Promedio<\/dt>/g)||[]).length===2,'promedio sólo en las materias');
 ok(!/gw-ps-area-heading/.test(subjectsHtml),'sólo materias: sin títulos de grupo');
 const futEditor=render(m.SubjectsSection,{subjects:[...subs,futbol],tasks:[],today,editing:futbol,onEdit:()=>{},onCreate:()=>{},onUpdate:()=>{},onDelete:()=>{},onTasks:()=>{}});
 ok(/Editar Futbol/.test(futEditor)&&/¿Qué es\?/.test(futEditor)&&/Entrenador o maestro/.test(futEditor)&&!/De 0 a 100/.test(futEditor)&&/Horario/.test(futEditor)&&!/Salón/.test(futEditor),'un deporte: sin calificaciones ni salón');
 const casaEditor=render(m.SubjectsSection,{subjects:[casa],tasks:[],today,editing:casa,onEdit:()=>{},onCreate:()=>{},onUpdate:()=>{},onDelete:()=>{},onTasks:()=>{}});
 ok(!/Horario|Calificaciones|Lugar/.test(casaEditor)&&/Eliminar</.test(casaEditor),'lo personal: sólo nombre y color');
 const futNow=m.whereNow({areas:[futbol],today:today+1,minute:minuteOf('09:00')});
 const quickFut=sheet({where:futNow,registered:[futbol],start:{text:'Llevar uniforme'},today:today+1});
 ok(/>Futbol</.test(quickFut)&&/próxima vez/.test(quickFut)&&!/próxima clase|>Ejercicios</.test(quickFut),'en un entrenamiento no se habla de clases');
 // Al empezar: una pregunta por pantalla, y con las respuestas se arma la semana.
 const ask=(p,initial)=>render(m.DaySetup,{profile:'student',habits:true,onSave:()=>{},onSkip:()=>{},initial,...p});
 const hola=ask({name:'Ana'});
 ok(/Ana, ¿vas a la escuela\?/.test(hola)&&/>Sí</.test(hola)&&/>No</.test(hola)&&/Lo hago después/.test(hola)&&!/Matemáticas|Atrás/.test(hola),'empieza con una sola pregunta');
 ok(/¿Das clases\?/.test(ask({profile:'teacher'})),'docentes: si dan clases');
 eq(m.setupSteps({school:false,subjects:[],work:false,more:[]}),['school','work','more','done'],'sin escuela ni trabajo son cuatro pantallas');
 eq(m.setupSteps({school:true,subjects:[{}],work:true,more:[{}]}),['school','hours','subjects','breaks','timetable','people','work','shift','more','when','done']);
 const plan=m.schoolPeriods(escuela);
 eq([plan.periods.length,plan.rest,plan.periods.at(-1)],[7,20,{start:'12:20',end:'13:10'}],'de 7:00 a 13:10: siete clases de 50 y 20 de receso');
 eq([m.schoolPeriods({start:'07:00',end:'07:30'}).periods,m.schoolPeriods({start:'13:00',end:'07:00'}).periods],[[],[]]);
 // Los recesos: uno al día, entre clases o ninguno.
 const horas=(from,to,extra)=>m.schoolPeriods({start:from,end:to,...extra}), tiempos=p=>p.periods.map(x=>x.start+'-'+x.end);
 const uni=horas('07:00','14:00',{length:60,breaks:'between'});
 eq([uni.gap,tiempos(uni).slice(0,3),uni.periods.length],[10,['07:00-08:00','08:10-09:10','09:20-10:20'],6],'universidad: 1 hora y 10 minutos');
 eq([45,50,60,90,120].map(n=>horas('07:00','20:00',{length:n,breaks:'between'}).gap),[10,10,10,15,20],'2 horas, 20 minutos');
 const dobles={'1-0':'Mate','1-1':'Mate','1-2':'Arte','2-0':'Mate','2-2':'Mate'};
 eq(m.paintedSchedule(dobles,uni,'Mate'),[{day:1,start:'07:00',end:'09:00'},{day:2,start:'07:00',end:'08:00'},{day:2,start:'09:20',end:'10:20'}],'dos juntas son 2 horas corridas y queda el receso de 20 antes de las 9:20');
 const sec=horas('07:00','13:40',{length:50,breaks:'one',rest:30,after:3});
 eq([sec.periods.length,sec.rest,sec.after,sec.periods[2].end,sec.periods[3].start],[7,30,3,'09:30','10:00'],'secundaria: uno al día, donde lo pongas');
 eq(m.paintedSchedule({'1-2':'Mate','1-3':'Mate'},sec,'Mate').length,2,'el receso del día sí separa dos clases');
 eq([horas('07:00','12:00',{length:50}).breaks,horas('07:00','13:10',{length:50}).breaks,horas('07:00','13:10',{length:50,breaks:'none'}).rest],['none','one',0],'sin decirlo se deduce');
 ok(tiempos(horas('07:00','14:00',{length:45,breaks:'none'})).slice(0,2).join()==='07:00-07:45,07:45-08:30');
 // Clases de distinto largo: el día en orden, cada una empieza donde acaba la anterior y se recuerda cuánto duran.
 const regla={start:'07:00',gap:null}, horasDe=(list,r=regla)=>m.classDay(list,r).map(x=>`${x.name} ${x.start}-${x.end}`);
 let dias={}; const poner=(day,name,length)=>{const list=m.addClass(dias,day,name,50,regla);dias={...dias,[day]:length?m.sizeClass(list,list.length-1,length):list};};
 poner(1,'Fund',90);poner(1,'Cálculo',45);poner(1,'Inglés',50);poner(2,'calculo');poner(2,'Física');
 eq(horasDe(dias[1]),['Fund 07:00-08:30','Cálculo 08:45-09:30','Inglés 09:40-10:30'],'90, 45 y 50 minutos con su receso');
 eq(horasDe(dias[2]),['calculo 07:00-07:45','Física 07:55-08:40'],'recuerda los 45 de la otra vez; una nueva dura como la anterior');
 eq(horasDe(dias[1],{start:'07:00',gap:0}),['Fund 07:00-08:30','Cálculo 08:30-09:15','Inglés 09:15-10:05'],'sin receso, seguidas');
 eq(m.nextClass(dias[1],regla),'10:40');eq(m.nextClass([{name:'a',length:600},{name:'b',length:500}],regla),null,'el día no pasa de medianoche');
 const tarde=m.moveClass(dias[1],2,'12:00',regla);
 eq([horasDe(tarde.list)[2],m.classDay(tarde.list,regla)[2].free],['Inglés 12:00-12:50',150],'más tarde deja el rato libre');
 eq(horasDe(m.dropClass(tarde.list,0,regla)),['Cálculo 08:45-09:30','Inglés 12:00-12:50'],'al quitar una, las demás no se mueven');
 eq(m.moveClass(dias[1],2,'09:00',regla),{busy:'Cálculo'},'a esa hora hay otra: avisa y no mueve nada');
 const antes=m.moveClass(dias[1],2,'06:00',regla);
 eq([antes.index,horasDe(antes.list)],[0,['Inglés 06:00-06:50','Fund 07:00-08:30','Cálculo 08:45-09:30']],'más temprano se acomoda en su hueco');
 eq([m.endClass(dias[1],0,'08:20',regla)[0].length,m.endClass(dias[1],0,'06:50',regla)],[80,null],'la hora de fin también decide cuánto dura');
 // «12» o «1» con «a.m.» puesto: el reloj de 12 horas da la madrugada, pero era en la tarde.
 eq([m.endHour('10:10','00:30',6),m.endHour('10:10','01:20',6),m.endHour('10:10','11:30',6),m.endHour('10:10','09:30',6)],['12:30','13:20','11:30','09:30'],'la clase puede terminar a las 12 o a la 1; un error de verdad se sigue avisando');
 eq([m.startHour('00:00'),m.startHour('01:15'),m.startHour('07:00'),m.startHour('12:00'),m.startHour(''),m.startHour('04:30','04:00')],['12:00','13:15','07:00','12:00','','04:30'],'nadie entra a clase de madrugada; correr a las 4:30 sí');
 eq([m.tidyHours({days:[1],start:'07:00',end:'02:00'},'end'),m.tidyHours({start:'00:00',end:'18:00'},'start','00:00'),m.tidyHours({start:'00:00',end:'08:00'},'start','00:00'),m.tidyHours({start:'16:00',end:'05:30'},'end')],[{days:[1],start:'07:00',end:'14:00'},{start:'12:00',end:'18:00'},{start:'00:00',end:'08:00'},{start:'16:00',end:'17:30'}],'salida a las 2, entrada al mediodía, turno de noche y actividad de la tarde');
 eq([m.endHour('10:10','23:30',6),m.endHour('10:10','21:30',6),m.endHour('18:00','21:00',6),m.endHour('16:00','23:00',6)],['11:30','21:30','21:00','23:00'],'con «p.m.» puesto, 11:30 vuelve a la mañana; una clase de noche se respeta');
 eq([m.tidyHours({start:'06:00',end:'19:00'},'start','00:00').start,m.tidyHours({start:'08:00',end:'22:00'},'end').end,m.tidyHours({start:'07:00',end:'23:00'},'end').end],['06:00','22:00','11:00'],'una jornada larga de verdad no se cambia');
 eq([m.tidyHours({start:'07:00',end:''},'end').end,m.tidyHours({start:'18:00',end:'17:00'},'start').end],['','17:00'],'vacía o a medias no se inventa nada');
 eq(horasDe(m.sizeClass(antes.list,0,120)),['Inglés 06:00-08:00','Fund 08:20-09:50','Cálculo 10:05-10:50'],'si crece, empuja a las que siguen con todo y receso; nunca se enciman');
 eq(m.classesFromCells(dobles,uni,[1,2])[1],[{name:'Mate',length:120,at:'07:00'},{name:'Arte',length:60,at:'09:20'}],'lo que ya estaba en cuadros pasa tal cual');
 const semanaDe={school:true,hours:escuela,length:50,after:null,loose:false,cells:{'1-0':'Mate','1-1':'Mate','3-4':'Mate','6-0':'Mate'},subjects:[{name:'Mate',color:'grana',teacher:' Luz ',room:''}],
  work:true,shift:{name:'',days:[2,4],start:'14:00',end:'18:00'},more:[{name:'Gimnasio',kind:'actividad',color:'rosa',fixed:true,weekly:3,groups:[{days:[1,3],start:'16:00',end:'17:00'}]},{name:'Leer',kind:'personal',color:'jade',fixed:false,weekly:4,groups:[]}]};
 const armada=m.setupAreas(semanaDe,true);
 eq(armada.map(item=>[item.name,item.kind,item.schedule.length]),[['Mate','materia',2],['Mi trabajo','trabajo',2],['Gimnasio','actividad',2],['Leer','personal',0]]);
 eq([armada[0].teacher,armada[0].schedule],['Luz',[{day:1,start:'07:00',end:'08:40'},{day:3,start:'10:40',end:'11:30'}]],'dos clases seguidas son una, y sólo cuentan los días de escuela');
 eq([m.setupAreas(semanaDe,false).some(item=>'weekly' in item),m.setupAreas({...semanaDe,school:false},true).length],[false,3]);
 const grid=ask({},{step:'timetable',answers:semanaDe});
 ok(/Receso, 20 min/.test(grid)&&(grid.match(/class="ds-cell"/g)||[]).length===35&&/Lunes, 7:00–7:50: Mate/.test(grid),'siete clases por cinco días');
 ok(/class="ds-time"[^>]*><time>7:00<\/time><time>7:50<\/time>/.test(grid)&&/class="ds-cube"[^>]*><time>7:00<\/time><b>Mate<\/b><time>8:40<\/time>/.test(grid),'cada cuadro dice arriba a qué hora empieza y abajo a qué hora termina');
 const ritmo=ask({},{step:'breaks',answers:{...semanaDe,length:60,breaks:'between'}});
 ok(/Uno al día/.test(ritmo)&&/aria-pressed="true"[^>]*><span[^>]*>(<i[^>]*><\/i>)+<\/span>Entre clases/.test(ritmo)&&/Si juntas dos, el receso también: 20 min\./.test(ritmo)&&/aria-pressed="false"[^>]*>Varía/.test(ritmo)&&/Mis clases no duran lo mismo/.test(grid),'se puede cambiar a clases de distinto largo en cualquiera de las dos');
 const distintas={...semanaDe,loose:true,between:null,classes:{1:[{name:'Mate',length:90,at:null},{name:'Mate',length:45,at:'11:00'}],6:[{name:'Mate',length:50,at:null}]}};
 eq(m.setupAreas(distintas,true)[0].schedule,[{day:1,start:'07:00',end:'08:30'},{day:1,start:'11:00',end:'11:45'}],'se guarda con sus horas; un día que ya no vas no cuenta');
 const porDia=ask({},{step:'timetable',answers:distintas});
 ok(/¿Qué te toca cada día\?/.test(porDia)&&/aria-label="Mate, 7:00–8:30"/.test(porDia)&&/2 h 30 libre/.test(porDia)&&/<b>Martes, 7:00\.<\/b> ¿Cuál es la primera\?/.test(porDia)&&/Todas mis clases duran lo mismo/.test(porDia));
 ok(/Igual que el lunes/i.test(porDia),'un día vacío se copia de otro');
 const varia=ask({},{step:'breaks',answers:distintas});
 ok(/aria-pressed="true"[^>]*>Varía/.test(varia)&&/aria-pressed="true"[^>]*>10 por hora/.test(varia)&&!/Uno al día/.test(varia));
 ok(/aria-label="Biología, 8:00–9:30"[^>]*><strong lang="es">Biología<\/strong><time>8:00–9:30<\/time>/.test(render(m.WeekSchedule,{subjects:[subs[0]],today})),'el horario de la semana, igual');
 // Un nombre largo se corta en una palabra completa dentro del saludo.
 eq([m.brief('Fundamentos de Ingeniería Mecatrónica y Robótica'),m.brief('Cálculo')],['Fundamentos de Ingeniería Mecatrónica…','Cálculo']);
 // El teléfono tiene su propio inicio.
 const todos=['classes','upcoming','habits','counts'], inicio=['classes','upcoming','habits'];
 eq(m.phoneLayout(null,todos,inicio).map(x=>x.id+x.size),['classeslarge','upcominglarge','habitslarge'],'original: todo grande, en orden');
 let tel=m.sizePhone(m.movePhone(m.phoneLayout(null,todos,inicio),'habits',0),'habits','small');
 eq([tel.map(x=>x.id),m.phoneRows(tel).map(x=>x.wide)],[['habits','classes','upcoming'],[true,true,true]],'un chico sin pareja ocupa la fila');
 eq(m.phoneRows([{id:'a',size:'small'},{id:'b',size:'small'},{id:'c',size:'small'}]).map(x=>x.wide),[false,false,true]);
 const guardado=m.keepPhone(tel.filter(x=>x.id!=='upcoming'),null,todos);
 eq([m.phoneLayout(guardado,todos,inicio).map(x=>x.id),m.phoneLayout(guardado,[...todos,'grades'],[...inicio,'grades']).map(x=>x.id)],[['habits','classes'],['habits','classes','grades']],'lo que quitas no regresa; lo nuevo llega al final');
 eq(m.phoneLayout(guardado,['mentis',...todos],['mentis',...inicio])[0].id,'mentis','lo que abre el original llega arriba');
 const cuenta=[...m.DEFAULT_HOME,...m.phoneToHome(guardado)];
 eq([m.phoneFromHome(cuenta,m.PHONE_WIDGETS),m.isOriginalHome(m.normalizeHome(cuenta)),m.phoneFromHome(m.DEFAULT_HOME,m.PHONE_WIDGETS)],[guardado,true,null],'van juntos en la cuenta sin mezclarse');
 ok(cuenta.every(x=>/^[a-z]{1,24}$/.test(x.id)&&Object.keys(x).length===2)&&cuenta.length<=20,'y la base los acepta como están');
 const caja={};const apiTel=m.demoPersonalSpaceApi({getItem:k=>caja[k]??null,setItem:(k,v)=>{caja[k]=v;}},'x'); await apiTel.saveHome(null,guardado,'phone');
 eq(m.phoneFromHome((await apiTel.load()).home,m.PHONE_WIDGETS),guardado); await apiTel.saveHome(null,null,'phone'); eq((await apiTel.load()).home,null);
 // Con la cuenta real, cambiar uno respeta lo último que se guardó del otro, aunque este aparato no lo supiera.
 const fila={home:[{id:'docs',size:'large'},...m.phoneToHome(guardado)]};
 const cliente={from:()=>{let escribe=null;const q={select:()=>q,eq:()=>q,upsert:v=>{escribe=v;return q;},single:async()=>{fila.home=escribe.home;return{data:{home:fila.home},error:null};},maybeSingle:async()=>({data:{home:fila.home},error:null})};return q;}};
 const apiReal=m.personalSpaceApi(cliente);
 await apiReal.saveHome([{id:'upcoming',size:'large'}],null,'desk');
 eq([fila.home[0].id,m.phoneFromHome(fila.home,m.PHONE_WIDGETS)],['upcoming',guardado],'acomodar la computadora no borra el teléfono');
 await apiReal.saveHome([{id:'docs',size:'large'}],[{id:'classes',size:'small'}],'phone');
 eq(fila.home.map(x=>x.id),['upcoming','telclasses'],'ni al revés');
 const fin=ask({},{step:'done',answers:semanaDe});
 ok(/Así queda tu semana/.test(fin)&&/Gimnasio/.test(fin)&&/Sin hora fija: Leer\./.test(fin)&&/>Empezar</.test(fin));
 ok(/¿vas a la escuela\?|¿Vas a la escuela\?/.test(ask({},{step:'inventada',answers:{}})),'un borrador raro empieza de nuevo');
 // Actividades por semana: días fijos o tantas veces, y se marcan desde su tarjeta.
 const correr={id:'s5',name:'Correr',kind:'actividad',color:'rosa',schedule:[],weekly:3};
 const semana=(checkins,editing=null)=>render(m.SubjectsSection,{subjects:[correr],tasks:[],today,busy:false,checkins,editing,onEdit:()=>{},onCreate:()=>{},onUpdate:()=>{},onDelete:()=>{},onTasks:()=>{},onMark:()=>{}});
 ok(/3 veces por semana/.test(semana([]))&&/0 de 3/.test(semana([]))&&/1 de 3/.test(semana([{area_id:'s5',day:today,state:'done'}])),'dice cuántas llevas');
 ok(!/hb-week/.test(semana(null))&&!/Veces por semana/.test(semana(null,correr))&&/Veces por semana/.test(semana([],correr))&&/Días y hora fijos/.test(semana([],correr)),'sin la migración no se ofrece');
 // La cuenta: con la base de hoy abre igual y no manda lo que no conoce; con la migración, guarda la marca.
 {
  const log=[];let modern=false;const table=name=>{const q={name,ops:[]};const p=new Proxy(q,{get:(t,k)=>k==='then'?(ok2)=>{log.push(q);const old=!modern&&(name==='workspace_personal_checkins'||q.ops.some(o=>o[0]==='select'&&/weekly/.test(o[1])));return Promise.resolve(old?{data:null,error:{message:name.endsWith('checkins')?'relation does not exist':'column weekly does not exist'}}:{data:q.ops.some(o=>o[0]==='single'||o[0]==='maybeSingle')?{id:'n'}:[],error:null}).then(ok2);}:(...a)=>{q.ops.push([k,...a]);return p;}});return p;};
  const cuenta=m.personalSpaceApi({from:table},'personal',null);
  eq((await cuenta.load()).checkins,null,'base de hoy: abre sin actividades por semana');
  await cuenta.createSubject({name:'Correr',kind:'actividad',weekly:3});ok(!('weekly' in log.at(-1).ops.find(o=>o[0]==='insert')[1])&&!/weekly/.test(log.at(-1).ops.find(o=>o[0]==='select')[1]),'ni manda ni pide la columna nueva');
  modern=true;const nueva2=m.personalSpaceApi({from:table},'personal',null);eq((await nueva2.load()).checkins,[]);
  // Vacaciones: sin la columna no se ofrecen y lo demás abre igual; con ella, se guardan solas.
  eq((await nueva2.load()).breaks,[],'con la migración: todavía ninguna');
  { const sin=m.personalSpaceApi({from:()=>{let campos='';const q=new Proxy({},{get:(t,k)=>k==='then'?(r=>Promise.resolve(/breaks/.test(campos)?{data:null,error:{message:'column workspace_personal_preferences.breaks does not exist'}}:{data:/palette/.test(campos)?{home:null,palette:[],school:null}:[],error:null}).then(r)):k==='maybeSingle'?()=>{return q;}:(...x)=>{if(k==='select')campos=x[0];return q;}});return q;}},'personal',null);const v=await sin.load();eq([v.breaks,v.school,v.checkins],[null,null,[]],'base de hoy: abre sin vacaciones'); }
  await nueva2.saveBreaks([{from:'2026-12-19',to:'2027-01-06',of:'school'},{from:'x'}]);eq(log.at(-1).ops[0],['upsert',{breaks:[{from:'2026-12-19',to:'2027-01-06',of:'school'}],space_kind:'personal'},{onConflict:'owner_id,space_kind'}]);
  await nueva2.createSubject({name:'Correr',kind:'actividad',weekly:3});eq(log.at(-1).ops.find(o=>o[0]==='insert')[1].weekly,3);
  await nueva2.checkIn({id:'a'},'2026-12-08','done');eq(log.at(-1).ops[0],['upsert',{area_id:'a',day:'2026-12-08',state:'done'},{onConflict:'area_id,day'}]);
  await nueva2.checkIn({id:'a'},'2026-12-08',null);eq(log.at(-1).ops.map(o=>o[0]),['delete','eq','eq'],'quitar una marca sólo borra la de ese día');
 }

 ok(!/filter\(\(\[id\]\) => id !== 'subjects'/.test(await fs.readFile('src/workspace/PersonalSpace.jsx','utf8')),'«Áreas» siempre en la fila de secciones, con o sin perfil escolar');
 // Pantalla: abre con un aviso de carga y el menú general ofrece «Mi espacio» primero.
 ok(/Abriendo tu espacio…/.test(render(m.PersonalSpace,{api:demo,name:'Ana'})));
 const nav=render(m.WorkspaceNavigation,{screen:'personal',onScreenChange:()=>{},context:{units:[{id:'u',name:'GIMG'}]},unitId:'u',name:'Ana',onRefresh:()=>{}});
 ok(/aria-current="true"[^>]*>.*?Mi espacio</.test(nav)&&nav.indexOf('Mi espacio')<nav.indexOf('GIMG'),'«Mi espacio» primero y marcado en el selector de espacios');
 ok(!/>Producciones</.test(nav),'en Mi espacio la barra no muestra las producciones del estudio');
 // Barra común: sin logo, avatar de la cuenta y agregar un espacio que todavía no tienes.
 const solo=render(m.WorkspaceNavigation,{screen:'personal',onScreenChange:()=>{},context:{units:[]},name:'Ana',personalProfiles:['student'],activePersonalProfile:'student',onPersonalProfile:()=>{},onAddPersonalProfile:()=>{},onSignOut:()=>{}});
 ok(!/gw-brand/.test(solo)&&/gw-spaces-bar/.test(solo),'sin logo');
 ok(/Agregar un espacio/.test(solo)&&/Espacio de artista/.test(solo)&&!/Mi espacio de estudiante/.test(solo),'ofrece el espacio de artista que falta');
 ok(/Pide que te invite con tu GBA ID/.test(solo),'sin estudio: cómo unirse a uno');
 ok(/Cerrar sesión/.test(solo)&&/Tu GBA ID y seguridad/.test(solo)&&!/>Configuración</.test(solo),'tu cuenta: GBA ID y seguridad, y Cerrar sesión (los ajustes van con cada espacio)');
 // Cada espacio tiene su engrane de ajustes; la producción tiene su «+» pequeño.
 const gear=render(m.SpaceSettingsButton,{onClick:()=>{}});
 ok(/gw-space-settings/.test(gear)&&/Ajustes del espacio/.test(gear),'engrane de ajustes del espacio');
 const artistBar=render(m.WorkspaceNavigation,{screen:'personal',onScreenChange:()=>{},context:{units:[]},name:'Ana',personalProfiles:['freelance'],activePersonalProfile:'freelance',accountArtist:{alias:'Lune'},onPersonalProfile:()=>{},artistNav:[{id:'ideas',label:'Ideas',action:()=>{},current:true}]});
 ok(/>Ideas</.test(artistBar),'el espacio de artista pone sus secciones en la barra común');
 const both=render(m.WorkspaceNavigation,{screen:'personal',onScreenChange:()=>{},context:{units:[]},name:'Ana',personalProfiles:['student','freelance'],activePersonalProfile:'freelance',accountArtist:{alias:'Lune'},onPersonalProfile:()=>{},onAddPersonalProfile:()=>{}});
 ok(/Estás en Lune, Artista/.test(both)&&!/Agregar un espacio<\/p><ul>/.test(both),'varios espacios a la vez; nada que agregar');

 // Calendario en modo personal: sin filtros de equipo, sin responsables y «Abrir tarea».
 const todayReal=m.calendarDay(new Date());const iso=m.dateFromDay(todayReal);
 const calData={tasks:[{id:'c1',title:'Examen',subject:'Biología',project_id:'personal',responsible_id:'personal',state:'assigned',due_at:iso,due_has_time:false}],areas:[],members:[],events:[{id:'c1',title:'Examen',project_id:'personal',deliverable_id:'c1',starts_at:`${iso}T23:59:00-06:00`,kind:'deadline'}]};
 const personalCal=render(m.EditionCalendar,{actorId:'personal',project:{id:'personal',title:'Mi espacio'},data:calData,permissions:{},onPick:()=>{},personal:true});
 ok(/Abrir tarea/.test(personalCal)&&/>Tarea</.test(personalCal)&&/Biología/.test(personalCal));
 ok(!/Mis asignaciones|Por revisar|Sin responsable visible|Historial del plazo|Abrir trabajo/.test(personalCal),'nada de equipo en el calendario personal');
 const area={id:'bio',name:'Biología',color:'jade',schedule:[{day:m.weekday?m.weekday(todayReal):1,start:'09:00',end:'10:00'}]};
 const own=render(m.PersonalCalendar,{tasks:[{id:'c1',title:'Examen de células',subject:'Biología',day:todayReal,due_on:iso},{id:'c2',title:'Leer',subject:'',day:todayReal,due_on:iso,done_at:'2026-01-01T00:00:00Z'}],registered:[area],today:todayReal,onOpen:()=>{},onToggle:()=>{},onAdd:()=>{}});
 ok(/data-exam=""[^>]*>Examen de células/.test(own)&&/--subject:#1f6b52/.test(own),'cada fecha lleva el color de su materia y los exámenes resaltan');
 ok(/Con horario/.test(own)&&/<time>9:00<\/time>/.test(own),'el día elegido muestra las clases de ese día');
 ok(/Marcar «Examen de células» como lista/.test(own)&&/Agregar algo a este día/.test(own)&&/Este mes llevas 1 de 2 listas/.test(own),'desde el calendario se marca y se agrega');
 const teamCal=render(m.EditionCalendar,{actorId:'personal',project:{id:'personal',title:'Mi espacio'},data:calData,permissions:{},onPick:()=>{}});
 ok(/Mis asignaciones/.test(teamCal)&&/Abrir trabajo/.test(teamCal),'el calendario de producciones no cambia');
}finally{await fs.rm(folder,{recursive:true,force:true});}

// La app conecta el espacio personal: real con Supabase, demostración en este navegador, y entra ahí quien no tiene equipo.
const view=await fs.readFile('src/views/Workspace.jsx','utf8');
ok(/previewMode\s*\?\s*demoPersonalSpaceApi\(/.test(view)&&/:\s*personalSpaceApi\(supabase, personalSpaceKind\)/.test(view));
ok(/launch=\{personalProfile \? null : launch\}/.test(view)&&/if \(launch \|\| \(!context\.units/.test(view),'el acceso directo y «Compartir» abren Mi espacio');
ok(/profile=\{activePersonalProfile\}/.test(view)&&/screen === 'personal' \? <PersonalSpace /.test(view)&&/!context\.units\?\.length && \(accountProfile \|\| previewMode\)\)\) setScreen\('personal'\)/.test(view));
ok(/onPersonal=\{profile => profile \? selectPersonalProfile\(profile\) : selectScreen\('personal'\)\}/.test(view)&&/profileSaving && !accountProfile \? <p/.test(view),'al terminar la bienvenida se abre el espacio elegido y espera a que el perfil se guarde');
const screenSource=(await fs.readFile('src/workspace/PersonalSpace.jsx','utf8')).replace(/\/\/.*$/gm,'');
ok(!/GIMG/.test(screenSource),'el espacio personal no depende de ninguna unidad');
ok(/<PersonalDocument key=\{mount\}/.test(await fs.readFile('src/workspace/PersonalDocuments.jsx','utf8')),'el editor se vuelve a montar sólo al recargar por conflicto');
const desk=await fs.readFile('src/workspace/PersonalDocuments.jsx','utf8'), paper=await fs.readFile('src/workspace/PersonalDocument.jsx','utf8');
ok(/section === 'documents' \? <DocumentsDesk/.test(screenSource)&&!/gw-ps-empty-card/.test(screenSource),'Documentos abre directo en el editor, sin una lista antes');
ok(/!current\.current && \(docId \|\| !written\(changes\)\)/.test(desk),'una hoja en blanco no se guarda hasta que escribes');
ok(/key=\{born\.current\[docId\] \|\| docId \|\| page\.key\}/.test(desk),'el editor no se reinicia cuando la hoja nueva se guarda por primera vez');
ok(/if \(touched\(content_document, hydrated\)\)/.test(paper),'abrir un documento no cuenta como editarlo');
console.log(`PASS: ${checks} comprobaciones del espacio personal.`);
