// La página de descargas (/workspace) la sirve la web de GBA.
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';

const web = 'dist/workspace/web';
await fs.mkdir(web, { recursive: true });
await fs.cp('public/workspace', 'dist/workspace', { recursive: true });
await fs.copyFile('public/gba/workspace/workspace-icon.png', web + '/workspace-icon.png');

// Marca Grana (por defecto desde la beta cerrada): íconos, nombre de la app instalable y textos de los avisos.
// Lo interno (rutas /workspace/web, dominio, nombres de archivo) se queda igual para no romper instalaciones.
if (process.env.WORKSPACE_BRAND !== 'workspace') {
  const icons = 'src/workspace/grana/web';
  for (const name of await fs.readdir(icons)) {
    if (!name.endsWith('.png')) continue;
    await fs.copyFile(`${icons}/${name}`, name === 'notification-icon.png' ? 'dist/workspace/notification-icon.png' : `${web}/${name}`);
  }
  const manifestFile = web + '/manifest.webmanifest';
  const manifest = JSON.parse(await fs.readFile(manifestFile, 'utf8'));
  Object.assign(manifest, { name: 'Grana', short_name: 'Grana', background_color: '#fafafa', theme_color: '#fafafa' });
  await fs.writeFile(manifestFile, JSON.stringify(manifest, null, 2) + '\n');
  const workerFile = 'dist/workspace/notification-worker.js';
  const texts = [['Sin conexión · Workspace', 'Sin conexión · Grana'], ['Workspace · GIMG', 'Grana'], ['Avisos de Workspace activados', 'Avisos de Grana activados'],
    ['Workspace · Tienes una actualización', 'Grana · Tienes una actualización'], ['Abre Workspace para', 'Abre Grana para']];
  let worker = await fs.readFile(workerFile, 'utf8');
  for (const [from, to] of texts) {
    if (!worker.includes(from)) throw new Error(`Falta el texto «${from}» en el trabajador de avisos`);
    worker = worker.replaceAll(from, to);
  }
  await fs.writeFile(workerFile, worker);
}

// Safari también busca nombres convencionales en la raíz del dominio de Workspace.
const iosIcon = web + '/apple-touch-icon-labradorita.png';
await Promise.all([
  fs.copyFile(iosIcon, web + '/icon-180.png'),
  fs.copyFile(iosIcon, web + '/apple-touch-icon.png'),
  ...['apple-touch-icon.png', 'apple-touch-icon-precomposed.png', 'apple-touch-icon-180x180.png'].map(name =>
    fs.copyFile(iosIcon, 'dist/' + name)),
  ...[120, 152, 167].map(size => {
    const name = `apple-touch-icon-${size}x${size}.png`;
    return fs.copyFile(web + '/' + name, 'dist/' + name);
  })
]);
const worker = 'dist/workspace/notification-worker.js';
const source = await fs.readFile(worker, 'utf8');
// Sólo se admiten archivos de Vite que llevan una huella de su contenido en el nombre.
const files = await fs.readdir(web + '/assets', { withFileTypes: true });
const assets = files.filter(file => file.isFile() && /-[\w-]{8,}\.[\w]+$/.test(file.name))
  .map(file => '/workspace/web/assets/' + file.name).sort();
const version = createHash('sha256').update(source).update(JSON.stringify(assets)).digest('hex').slice(0, 16);
await fs.writeFile(worker, `self.WORKSPACE_APP_SHELL = ${JSON.stringify({ version, assets })};\n${source}`);
console.log('Archivos estáticos de Workspace copiados a dist/.');
