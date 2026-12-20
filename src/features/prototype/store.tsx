import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { initialState, transition, type Action, type State } from "./model";
import { parseState, serializeState, STORAGE_KEY } from "./storage";
import { readBrowserState, saveBrowserState } from "./browser-storage";

type LoadedScenario = Awaited<ReturnType<typeof readBrowserState>>;
function warnBeforeLeaving(event: BeforeUnloadEvent) {
  event.preventDefault();
}
function useStore(loaded: LoadedScenario, createPreviewState?: () => State) {
  const [state, setState] = useState(loaded.state);
  const [issue, setIssue] = useState(loaded.issue);
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(loaded.blocked);
  const latest = useRef(state);
  const persisted = useRef(loaded.raw);
  const pendingWrites = useRef(0);
  async function commit(next: State, replace = false) {
    if (createPreviewState) {
      latest.current = next;
      setState(next);
      setError("");
      return true;
    }
    const raw = serializeState(next);
    latest.current = next;
    setError("");
    let saved = false;
    if (!blocked || replace) {
      if (pendingWrites.current++ === 0) window.addEventListener("beforeunload", warnBeforeLeaving);
      try {
        if (!navigator.locks)
          throw new Error(
            "Zapis wymaga bezpiecznego połączenia i obsługi blokad w przeglądarce. Wyeksportuj zmiany przed zamknięciem strony.",
          );
        await navigator.locks.request(STORAGE_KEY, async () => {
          await saveBrowserState(raw, persisted.current);
          persisted.current = raw;
        });
        saved = true;
        setIssue("");
        if (replace) setBlocked(false);
      } catch (e) {
        setIssue(e instanceof Error ? e.message : "Zapis się nie powiódł. Wyeksportuj zmiany.");
      } finally {
        if (--pendingWrites.current === 0)
          window.removeEventListener("beforeunload", warnBeforeLeaving);
      }
    }
    if (latest.current === next) setState(next);
    return saved;
  }
  async function run(action: Action, { requirePersistence = false } = {}) {
    try {
      const saved = await commit(transition(latest.current, action));
      return !requirePersistence || saved;
    } catch (e) {
      setError(
        e instanceof Error && e.name !== "ZodError"
          ? e.message
          : "Sprawdź poprawność i długość wprowadzonych danych.",
      );
      return false;
    }
  }
  async function importState(raw: string) {
    try {
      const next = parseState(raw);
      return await commit(next, true);
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }
  useEffect(() => {
    document.documentElement.classList.remove("dark");
  }, []);
  return {
    state,
    issue,
    error,
    blocked,
    original: loaded.original,
    run,
    importState,
    clearError: () => setError(""),
    reset: () => commit(createPreviewState ? createPreviewState() : initialState(), true),
  };
}
type Store = ReturnType<typeof useStore>;
const Context = createContext<Store | null>(null);
function LoadedProvider({
  children,
  loaded,
  createPreviewState,
}: {
  children: ReactNode;
  loaded: LoadedScenario;
  createPreviewState?: () => State;
}) {
  const store = useStore(loaded, createPreviewState);
  return <Context.Provider value={store}>{children}</Context.Provider>;
}
export function PrototypeProvider({
  children,
  createPreviewState,
}: {
  children: ReactNode;
  createPreviewState?: () => State;
}) {
  const [loaded, setLoaded] = useState<LoadedScenario | null>(() =>
    createPreviewState
      ? { state: createPreviewState(), raw: null, issue: "", blocked: false, original: null }
      : null,
  );
  useEffect(() => {
    if (createPreviewState) return;
    let active = true;
    void readBrowserState().then((scenario) => {
      if (active) setLoaded(scenario);
    });
    return () => {
      active = false;
    };
  }, [createPreviewState]);
  if (!loaded) return <p role="status">Wczytywanie scenariusza…</p>;
  return (
    <LoadedProvider loaded={loaded} createPreviewState={createPreviewState}>
      {children}
    </LoadedProvider>
  );
}
export function usePrototype() {
  const store = useContext(Context);
  if (!store) throw new Error("PrototypeProvider is required");
  return store;
}
