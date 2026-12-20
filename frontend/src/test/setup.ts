import "@testing-library/jest-dom/vitest";

// The jsdom test environment here does not expose a working `localStorage`
// (Node's native one is inert without --localstorage-file). Provide a small
// in-memory implementation so code that persists UI preferences — e.g. the
// theme choice in src/lib/theme.ts — can be tested.
if (typeof globalThis.localStorage === "undefined") {
  const store = new Map<string, string>();
  const localStorageMock: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => void store.delete(key),
    setItem: (key: string, value: string) => void store.set(key, String(value)),
  };
  Object.defineProperty(globalThis, "localStorage", {
    value: localStorageMock,
    configurable: true,
  });
}
