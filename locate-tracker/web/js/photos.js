// Photos of the marks, kept on this device in IndexedDB (too big for localStorage, and never
// uploaded anywhere). Every call fails soft: if storage is blocked, the app still works.
const DB = 'lt-photos';
let dbp = null;

function db() {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => {
        const store = req.result.createObjectStore('photos', { keyPath: 'id', autoIncrement: true });
        store.createIndex('ticketId', 'ticketId');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbp;
}

function tx(mode, fn) {
  return db().then((d) => new Promise((resolve, reject) => {
    const t = d.transaction('photos', mode);
    const out = fn(t.objectStore('photos'));
    t.oncomplete = () => resolve(out && 'result' in out ? out.result : undefined);
    t.onerror = () => reject(t.error);
  }));
}

// Shrink to at most 1600px on the long side as JPEG, so a phone photo is ~200-400 KB.
export async function shrink(file, max = 1600) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob((b) => r(b || file), 'image/jpeg', 0.75));
  } catch {
    return file;
  }
}

export async function addPhoto(ticketId, file) {
  const blob = await shrink(file);
  return tx('readwrite', (s) => s.add({ ticketId, blob, takenAt: new Date().toISOString() }));
}

export function listPhotos(ticketId) {
  return tx('readonly', (s) => s.index('ticketId').getAll(ticketId)).catch(() => []);
}

export function deletePhoto(id) {
  return tx('readwrite', (s) => s.delete(id));
}

export async function deletePhotosFor(ticketId) {
  const list = await listPhotos(ticketId);
  await Promise.all(list.map((p) => deletePhoto(p.id)));
}
