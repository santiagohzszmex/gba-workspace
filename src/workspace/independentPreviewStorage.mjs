const DATABASE = 'gba-independent-preview';
const RECORDS = 'records';

export function fragmentWorks(item) {
  if (Array.isArray(item.projectIds)) return item.projectIds;
  return item.projectId ? [item.projectId] : [];
}

function openStorage() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(RECORDS);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction(mode, operation) {
  const db = await openStorage();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(RECORDS, mode);
      let result;
      let conflict;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(conflict || tx.error || Error('Se interrumpió el guardado.'));
      operation(tx.objectStore(RECORDS), value => { result = value; }, error => { conflict = error; tx.abort(); });
    });
  } finally {
    db.close();
  }
}

function read(key) {
  return transaction('readonly', (store, done) => {
    const request = store.get(key);
    request.onsuccess = () => done(request.result);
  });
}

export const readIndependentPreview = key => read(`workspace:${key}`);
export const readIndependentFile = id => read(`file:${id}`);

export function saveIndependentPreview(key, data, attachment) {
  const workspaceKey = `workspace:${key}`;
  return transaction('readwrite', (store, done, abort) => {
    const request = store.get(workspaceKey);
    request.onsuccess = () => {
      const revision = request.result?.revision || 0;
      if (revision !== data.revision) {
        abort(Error('La demo cambió en otra pestaña. Se cargó la última versión.'));
        return;
      }
      const next = { ...data, revision: revision + 1 };
      if (attachment) store.put(attachment.file, `file:${attachment.id}`);
      store.put(next, workspaceKey);
      done(next);
    };
  });
}
