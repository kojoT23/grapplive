// Item photos live in IndexedDB, like voice notes, so pictures can never fill the
// space the sales book saves into (ROADMAP.md §16 phase 7-B37).
function store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("grapplive-photos", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("items");
    open.onsuccess = () => resolve(open.result.transaction("items", mode).objectStore("items"));
    open.onerror = () => reject(open.error);
  });
}

const done = <T,>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

export const savePhoto = async (id: string, dataUrl: string) => void (await done((await store("readwrite")).put(dataUrl, id)));
export const loadPhoto = async (id: string) => done<string | undefined>((await store("readonly")).get(id));
export const deletePhoto = async (id: string) => void (await done((await store("readwrite")).delete(id)));

export const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("not a picture"));
    image.src = src;
  });

// A square cut from the middle, small enough to keep and to send.
export async function shrinkPhoto(file: File, size = 600): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const side = Math.min(image.width, image.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    canvas.getContext("2d")!.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.75);
  } finally {
    URL.revokeObjectURL(url);
  }
}
