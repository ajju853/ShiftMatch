const store = new Map();

export default {
  getItem: async (key) => store.get(key) ?? null,
  setItem: async (key, value) => { store.set(key, value); },
  removeItem: async (key) => { store.delete(key); },
  clear: async () => store.clear(),
  getAllKeys: async () => Array.from(store.keys()),
};
