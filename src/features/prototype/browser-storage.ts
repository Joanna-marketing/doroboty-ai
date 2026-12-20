import { readState, saveState, STORAGE_KEY, type StoragePort } from "./storage";

export const SCENARIO_DB = "doroboty.prototype";
export const SCENARIO_STORE = "scenario";
const unavailable =
  "Zapis w przeglądarce jest niedostępny. Wyeksportuj zmiany przed zamknięciem strony.";

function legacyStorage(): StoragePort | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(SCENARIO_DB, 1);
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore(SCENARIO_STORE);
    request.onerror = () => reject(new Error(unavailable));
    request.onblocked = () => {
      blocked = true;
      reject(new Error(unavailable));
    };
    request.onsuccess = () => {
      if (blocked) {
        request.result.close();
        return;
      }
      resolve(request.result);
    };
  });
}

async function scenarioTransaction<T>(
  mode: IDBTransactionMode,
  action: (raw: string | null, store: IDBObjectStore) => T,
) {
  const database = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(SCENARIO_STORE, mode);
      const store = transaction.objectStore(SCENARIO_STORE);
      const request = store.get(STORAGE_KEY);
      let result: T;
      let error: unknown;
      request.onsuccess = () => {
        try {
          // Older releases stored this same JSON in localStorage. The first
          // successful IndexedDB write replaces it as the source for this device.
          const current = request.result as string | undefined;
          result = action(current ?? legacyStorage()?.getItem(STORAGE_KEY) ?? null, store);
        } catch (cause) {
          error = cause;
          transaction.abort();
        }
      };
      transaction.onabort = () => reject(error ?? new Error(unavailable));
      transaction.oncomplete = () => resolve(result);
    });
  } finally {
    database.close();
  }
}

export async function readBrowserState() {
  try {
    return await scenarioTransaction("readonly", (raw) => readState({ getItem: () => raw }));
  } catch {
    const legacy = readState(legacyStorage());
    return { ...legacy, issue: legacy.issue || unavailable };
  }
}

export function saveBrowserState(raw: string, previous: string | null) {
  return scenarioTransaction("readwrite", (current, store) => {
    saveState(
      {
        getItem: () => current,
        setItem: (key, value) => {
          store.put(value, key);
        },
      },
      raw,
      previous,
    );
  });
}
