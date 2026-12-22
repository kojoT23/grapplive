// Voice notes live in IndexedDB, apart from the sales records, so audio can never fill the space
// the sales book saves into (ROADMAP.md §16 phase 7-B29).
function store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("grapplive-voice", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("notes");
    open.onsuccess = () => resolve(open.result.transaction("notes", mode).objectStore("notes"));
    open.onerror = () => reject(open.error);
  });
}

const done = <T,>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

export const saveVoice = async (id: string, blob: Blob) => void (await done((await store("readwrite")).put(blob, id)));
export const loadVoice = async (id: string) => done<Blob | undefined>((await store("readonly")).get(id));

// Nothing to clean up where the browser has no IndexedDB.
export async function deleteVoice(id: string): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  await done((await store("readwrite")).delete(id)).catch(() => {});
}
