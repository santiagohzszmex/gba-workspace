// GBA ID · segunda llave en la entrada de Workspace: aparato de confianza, tarjeta de recuperación
// y aprobar desde otro aparato (sin navegador). El servidor vive en VISTA; aquí se prueba el cliente.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import path from 'node:path';import {pathToFileURL} from 'node:url';
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {build} from 'esbuild';
import {approvalCodeLabel,workspaceIdentityRequest} from '../src/auth/workspaceIdentity.mjs';
import {callIdentity,checkApproval,identityDevice,identityDeviceLabel,requestApproval,requestIdentity,requestRecoveryCard} from '../src/auth/identityRequest.mjs';
let checks=0;const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++;};const ok=(v,m)=>{assert.ok(v,m);checks++;};
const rejects=async(p,check,m)=>{await assert.rejects(p,check,m);checks++;};

// Formulario: la tarjeta en un aparato nuevo, la tarjeta generada al crear cuenta y las frases anteriores.
const base={handle:' @Ana ',pin:'0123',confirmation:'0123'};
eq(workspaceIdentityRequest('login',{...base,recovery:'nopal faro'}),{action:'login',handle:'Ana',pin:'0123',recovery:''},'sin segunda llave la entrada no manda la frase');
eq(workspaceIdentityRequest('login',{...base,recovery:'  Nopal, Faro  ',secondKey:true}).recovery,'Nopal, Faro','el servidor normaliza la tarjeta');
assert.throws(()=>workspaceIdentityRequest('login',{...base,recovery:'  ',secondKey:true}),/tarjeta/);checks++;
const card=['nopal','faro','cometa','lima','tambor'];
eq(workspaceIdentityRequest('register',{...base,card,recoverySaved:true}).recovery,'nopal faro cometa lima tambor');
assert.throws(()=>workspaceIdentityRequest('register',{...base,card}),/tarjeta de recuperación/);checks++;
assert.throws(()=>workspaceIdentityRequest('register',{...base,card:['a'],recovery:'corta',recoverySaved:true}),/8 caracteres/,'una tarjeta inválida vuelve a la frase elegida');checks++;
eq(workspaceIdentityRequest('register',{...base,card:null,recovery:' mi frase larga ',recoverySaved:true}).recovery,'mi frase larga','si el servidor aún no hace tarjetas se elige una frase');
eq(workspaceIdentityRequest('recover',{...base,recovery:'NOPAL faro cometa lima tambor'}).recovery,'NOPAL faro cometa lima tambor');
eq(Object.keys(workspaceIdentityRequest('register',{...base,card,recoverySaved:true})).sort(),['action','handle','pin','recovery']);
eq([approvalCodeLabel('ktr4qm'),approvalCodeLabel('KTR 4QM'),approvalCodeLabel('')],['KTR 4QM','KTR 4QM','']);

// Nombre del aparato: legible, corto y sin marcas de HTML. Nunca decide el acceso.
const ua={
 iphone:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
 android:'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
 edge:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0',
 desktop:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)',
};
eq([identityDeviceLabel(ua.iphone),identityDeviceLabel(ua.android),identityDeviceLabel(ua.edge),identityDeviceLabel(ua.desktop,'Workspace')],['iPhone · Safari','Android · Chrome','Windows · Edge','Mac · Workspace']);
eq(identityDeviceLabel('',''),'');
ok(identityDeviceLabel('Macintosh','<b>'+'x'.repeat(80)).length<=60&&!/[<>]/.test(identityDeviceLabel('Macintosh','<b>x')),'etiqueta limpia y de máximo 60');

// El aparato es fijo: el servidor reconoce los aparatos de confianza por este identificador.
const memory=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};};
const storage=memory();const random={getRandomValues:a=>a.fill(7)};
const device=identityDevice({storage,secureRandom:random});
eq(identityDevice({storage,secureRandom:{getRandomValues:a=>a.fill(9)}}),device,'el mismo aparato en cada entrada');
ok(/^[a-z0-9-]{16,64}$/i.test(device));

// Servidor simulado con las respuestas del GBA ID nuevo (VISTA, rama de la segunda llave) y del actual.
const sent=[];
const server=answers=>async(url,request)=>{const body=JSON.parse(request.body);sent.push(body);const [status,data]=answers(body);return {status,json:async()=>data};};
const options=fetchRequest=>({storage,secureRandom:random,fetchRequest});
const session={access_token:'a'.repeat(30),refresh_token:'r'};

eq(await requestIdentity('/api',{action:'login',handle:'Ana',pin:'0123',recovery:'',label:'iPhone · Safari'},options(server(()=>[200,{session}]))),session);
eq([sent.at(-1).device,sent.at(-1).label],[device,'iPhone · Safari'],'manda el aparato fijo y su nombre');
await rejects(requestIdentity('/api',{action:'login'},options(server(()=>[401,{error:'Este aparato es nuevo para tu GBA ID.',second_key_required:true}]))),error=>error.secondKeyRequired===true&&error.status===401&&/aparato es nuevo/.test(error.message));
await rejects(requestIdentity('/api',{action:'login'},options(server(()=>[429,{error:'Espera un momento.',retry_after:30}]))),error=>error.retryAfter===30&&!error.secondKeyRequired);
await rejects(requestIdentity('/api',{action:'login'},options(server(()=>[401,{error:'Acceso no autorizado'}]))),error=>!error.secondKeyRequired&&error.message==='Acceso no autorizado');
eq(await callIdentity('/api',{action:'card'},options(async()=>({status:502,json:async()=>{throw Error('html');}}))),{status:502,data:{}},'una respuesta que no es JSON no rompe la entrada');

// Tarjeta: 5 palabras del servidor; si el servidor actual aún no las hace (400) o no hay red, se elige una frase.
eq(await requestRecoveryCard('/api',options(server(body=>[200,{words:card,echo:body.action}]))),card);
eq(sent.at(-1).action,'card');
eq(await requestRecoveryCard('/api',options(server(()=>[400,{error:'Datos inválidos'}]))),null);
eq(await requestRecoveryCard('/api',options(async()=>{throw TypeError('offline');})),null);
eq(await requestRecoveryCard('/api',options(server(()=>[200,{words:['<b>','x','y','z','w']}]))),null,'sólo palabras simples');
eq(await requestRecoveryCard('/api',options(server(()=>[200,{words:['uno','dos']}]))),null);

// Aprobar desde otro aparato: código, espera (202) y sesión (200); negada o vencida termina con su motivo.
eq(await requestApproval('/api',{handle:'Ana',pin:'0123',label:'Mac · Safari'},options(server(()=>[200,{approval:'5f1e2d3c-0000-4000-8000-000000000001',code:'ktr4qm',expires_at:'2026-12-11T20:10:00Z'}]))),{approval:'5f1e2d3c-0000-4000-8000-000000000001',code:'ktr4qm',expiresAt:'2026-12-11T20:10:00Z'});
eq([sent.at(-1).action,sent.at(-1).handle,sent.at(-1).label],['approval_request','Ana','Mac · Safari']);
await rejects(requestApproval('/api',{handle:'Ana',pin:'9999'},options(server(()=>[401,{error:'Acceso no autorizado'}]))),/Acceso no autorizado/);
await rejects(requestApproval('/api',{handle:'Ana',pin:'0123'},options(server(()=>[503,{error:'Esta función del GBA ID todavía no está activa.'}]))),/todavía no está activa/,'con el servidor anterior se avisa con claridad');
eq(await checkApproval('/api','5f1e2d3c-0000-4000-8000-000000000001',options(server(()=>[202,{pending:true}]))),{pending:true});
eq([sent.at(-1).action,sent.at(-1).approval,sent.at(-1).device],['approval_check','5f1e2d3c-0000-4000-8000-000000000001',device]);
eq(await checkApproval('/api','5f1e2d3c-0000-4000-8000-000000000001',options(server(()=>[200,{session}]))),{session});
await rejects(checkApproval('/api','x',options(server(()=>[401,{error:'Rechazaron la solicitud.'}]))),error=>error.status===401&&/Rechazaron/.test(error.message));

// Pantalla: aparato nuevo, aprobación y registro con tarjeta (demostración sin envío).
await fs.mkdir(path.resolve('release-candidates'),{recursive:true});
const folder=await fs.mkdtemp(path.resolve('release-candidates','workspace-second-key-'));
try{
 await build({stdin:{contents:"export {default as WorkspaceAuth} from './src/workspace/WorkspaceAuth.jsx'; export {recoveryCardImage} from './src/workspace/RecoveryCardImage.jsx';",resolveDir:process.cwd(),sourcefile:'auth-entry.jsx',loader:'jsx'},outfile:path.join(folder,'auth.js'),bundle:true,platform:'node',format:'esm',packages:'external',loader:{'.css':'empty','.png':'dataurl'},define:{'import.meta.env':JSON.stringify({VITE_SUPABASE_URL:'https://fixture.supabase.co',VITE_SUPABASE_ANON_KEY:'fixture-local-only',DEV:false})},logLevel:'error'});
 const {WorkspaceAuth,recoveryCardImage}=await import(pathToFileURL(path.join(folder,'auth.js')));
 const render=props=>renderToStaticMarkup(React.createElement(WorkspaceAuth,{preview:true,...props}));
 const login=render({});
 ok(/Entrar a Workspace/.test(login)&&!/Tarjeta de recuperación/.test(login)&&/¿Olvidaste tu PIN\?/.test(login),'la entrada normal no cambia');
 const second=render({previewState:'second-key'});
 ok(/Confirma que eres tú\./.test(second)&&/Este aparato es nuevo para tu GBA ID/.test(second));
 ok(/id="workspace-second-key"[^>]*autoComplete="off"|id="workspace-second-key"[^>]*autocomplete="off"/i.test(second)&&/>Tarjeta de recuperación</.test(second));
 ok(/Confirmar y entrar/.test(second)&&/Aprobar desde otro aparato/.test(second)&&/Usar otro GBA ID/.test(second));
 ok(!/aria-label="Acceso con GBA ID"/.test(second),'sin las pestañas mientras se confirma el aparato');
 const waiting=render({previewState:'approval'});
 ok(/Apruébalo desde otro aparato\./.test(waiting)&&/>KTR 4QM</.test(waiting)&&/Esperando la aprobación/.test(waiting)&&/>Cancelar</.test(waiting));
 ok(/href="https:\/\/gba\.software\/id"[^>]*rel="noopener noreferrer"/.test(waiting)&&!/<form/.test(waiting),'el código remite a gba.software/id y oculta el formulario');
 const register=render({initialMode:'register'});
 ok(/No te pedimos correo ni teléfono/.test(register)&&/Tu tarjeta de recuperación/.test(register));
 ok(['nopal','faro','cometa','lima','tambor'].every(word=>register.includes(`<li>${word}</li>`))&&/Guardé mi tarjeta de recuperación/.test(register));
 ok(/Otra tarjeta/.test(register)&&/>Copiar</.test(register)&&!/Elige una frase de recuperación/.test(register),'con tarjeta no se elige frase');
 const artistRegister=render({initialMode:'register',registrationProfile:'Artista independiente',artistRegistration:true,onArtistPreview:()=>{}});
 ok(/Artista independiente/.test(artistRegister)&&/Elige el nombre de tu GBA ID/.test(artistRegister)&&/nombre con el que firmas tu obra/.test(artistRegister)&&/Ver mi espacio creativo de ejemplo/.test(artistRegister));
 ok(/¿Con qué nombre creas\?/.test(artistRegister)&&/wa-artist-seal/.test(artistRegister)&&/Continuar/.test(artistRegister)&&!/id="workspace-pin"|nopal/.test(artistRegister),'el primer paso sólo muestra el nombre y el sello');
 const studentRegister=render({initialMode:'register',registrationProfile:'Mi día a día',guided:true});
 ok(/¿Cómo quieres llamarte\?/.test(studentRegister)&&/No te pedimos correo ni teléfono/.test(studentRegister)&&/wa-artist-seal/.test(studentRegister)&&/>Continuar</.test(studentRegister)&&!/id="workspace-pin"|nopal|firmas tu obra/.test(studentRegister),'todos crean su GBA ID con una decisión por pantalla');
 const artistRecovery=render({initialMode:'register',artistRegistration:true,registrationProfile:'Artista independiente',previewState:'artist-recovery'});
 ok(/Estela Norte/.test(artistRecovery)&&/Tu tarjeta de recuperación/.test(artistRecovery)&&/Crear mi GBA ID/.test(artistRecovery)&&!/id="workspace-pin"|id="workspace-gba-id"/.test(artistRecovery),'la tarjeta aparece en su propio paso');
 ok(/Guardar como imagen/.test(artistRecovery)&&/Guardar como imagen/.test(register));
 const drawn=[];let dimensions;
 const originalDocument=globalThis.document;
 try {
   globalThis.document={createElement(tag){eq(tag,'canvas');return {
     getContext(){return {fillText:text=>drawn.push(text),fillRect(){}};},
     toBlob(callback,type){dimensions=[this.width,this.height];callback(new Blob([], {type}));},
     toDataURL(type){return `data:${type};base64,AA==`;},
   };}};
   eq((await recoveryCardImage('Estela Norte',card)).type,'image/png');
   eq(dimensions,[1080,1350]);
   eq(drawn.slice(0,2),['GBA ID · Tarjeta de recuperación','Estela Norte']);
   eq(drawn.slice(2,12).filter((_,index)=>index%2===1),card);
   eq(await recoveryCardImage('Estela Norte',card,true),'data:image/png;base64,AA==');
 } finally { if (originalDocument === undefined) delete globalThis.document; else globalThis.document=originalDocument; }
 ok(!/nombre con el que firmas tu obra/.test(render({initialMode:'login',artistRegistration:true})),'el inicio de sesión reutiliza el GBA ID existente');
 const recover=render({initialMode:'recover'});
 ok(/Tarjeta o frase de recuperación/.test(recover)&&/tarjeta de recuperación \(o la frase que elegiste\)/.test(recover));
 ok(/Entrar a Mothership/.test(render({productName:'Mothership'})),'el botón usa el nombre del producto');
}finally{await fs.rm(folder,{recursive:true,force:true});}

console.log(`PASS: ${checks} GBA ID second-key checks: fixed device and label, new-device card, approval from another device, generated recovery card with fallback, and the access screens.`);
