import {
  Directory,
  File,
  OpenFile,
  OpenDirectory,
  PreopenDirectory,
  wasi,
  type Inode,
} from "@bjorn3/browser_wasi_shim";

// The WASI guest sees one in-memory volume. Only flat project files are
// writable. No guest-supplied string is ever passed to fetch or a host FS.
const filename = (path: string) => {
  const name = path.replace(/^(?:\.\/)+/, "");
  return name &&
    name !== "." &&
    name !== ".." &&
    name !== "fonts" &&
    !/[\\/\x00-\x1f]/.test(name)
    ? name
    : null;
};
const denied = wasi.ERRNO_PERM;

export class WorkspaceFiles extends PreopenDirectory {
  changed = new Set<string>();
  constructor(fonts: Map<string, File>, saves: Map<string, Uint8Array>) {
    const root = new Map<string, Inode>([["fonts", new Directory(fonts)]]);
    for (const [name, data] of saves)
      if (filename(name) === name) root.set(name, new File(data));
    super("/", root);
  }
  override path_open(...args: Parameters<OpenDirectory["path_open"]>) {
    const [, path, flags, rights] = args;
    const name = filename(path);
    const write =
      flags & (wasi.OFLAGS_CREAT | wasi.OFLAGS_TRUNC) ||
      rights & BigInt(wasi.RIGHTS_FD_WRITE);
    if (path.split("/").includes("..") || (write && !name))
      return { ret: denied, fd_obj: null };
    const result = super.path_open(...args);
    const fd = result.fd_obj;
    if (fd instanceof OpenDirectory) {
      // Directory handles are for enumeration only. All opens go through this preopen.
      fd.path_open = () => ({ ret: denied, fd_obj: null });
      fd.path_create_directory =
        fd.path_link =
        fd.path_remove_directory =
        fd.path_unlink_file =
          () => denied;
      fd.path_unlink = () => ({ ret: denied, inode_obj: null });
    } else if (fd instanceof OpenFile) {
      if (!write) {
        fd.fd_write = fd.fd_pwrite = () => ({ ret: denied, nwritten: 0 });
        fd.fd_allocate = fd.fd_filestat_set_size = () => denied;
      } else if (name) {
        this.changed.add(name);
        fd.fd_sync = () => 0;
      }
    }
    return result;
  }
  override path_create_directory() {
    return denied;
  }
  override path_remove_directory() {
    return denied;
  }
  override path_unlink_file(path: string) {
    const name = filename(path);
    if (!name) return denied;
    this.changed.add(name);
    return super.path_unlink_file(name);
  }
  override path_unlink(path: string) {
    const name = filename(path);
    if (!name) return { ret: denied, inode_obj: null };
    this.changed.add(name);
    return super.path_unlink(name);
  }
  override path_link(path: string, inode: Inode, allowDirectory: boolean) {
    const name = filename(path);
    if (!name || !(inode instanceof File) || inode.readonly) return denied;
    this.changed.add(name);
    return super.path_link(name, inode, allowDirectory);
  }

  async flush(db: IDBDatabase) {
    if (!this.changed.size) return;
    const tx = db.transaction("files", "readwrite");
    const store = tx.objectStore("files");
    for (const name of this.changed) {
      const entry = this.dir.contents.get(name);
      if (entry instanceof File) store.put(entry.data, name);
      else store.delete(name);
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    this.changed.clear();
  }
}

export async function openStorage() {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("figby-workspace", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
  const files = new Map<string, Uint8Array>();
  await new Promise<void>((resolve, reject) => {
    const cursor = db.transaction("files").objectStore("files").openCursor();
    cursor.onerror = () => reject(cursor.error);
    cursor.onsuccess = () => {
      const record = cursor.result;
      if (!record) return resolve();
      if (typeof record.key === "string" && record.value instanceof Uint8Array)
        files.set(record.key, record.value);
      record.continue();
    };
  });
  return { db, files };
}
