// One-time move of saved settings from the game's old save prefix to `derecho-de-admision:`. Runs before anything reads
// game.save, so a returning player keeps their language, club, volume, tutorial flag and the rest. Old keys are deleted
// after copying; a key already present under the new prefix wins. Does nothing when localStorage is unavailable.
const OLD = ['stamp', 'the', 'barra'].join('-') + ':';
const NEW = 'derecho-de-admision:';

export function migrateSaveKeys(): void {
  let store: Storage;
  try { store = globalThis.localStorage; if (!store) return; } catch { return; }
  try {
    const old: string[] = [];
    for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k && k.startsWith(OLD)) old.push(k); }
    for (const k of old) {
      const nk = NEW + k.slice(OLD.length);
      const v = store.getItem(k);
      if (v !== null && store.getItem(nk) === null) store.setItem(nk, v);
      store.removeItem(k);
    }
  } catch { /* a full or blocked store: keep the old keys and carry on */ }
}

migrateSaveKeys();