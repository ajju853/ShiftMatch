const storage = new Map();

export default {
  setGenericPassword: async (service, username, password) => {
    storage.set(service, { username, password });
    return true;
  },
  getGenericPassword: async (service) => {
    const entry = storage.get(service);
    return entry ? { ...entry, service } : false;
  },
  resetGenericPassword: async (service) => {
    storage.delete(service);
    return true;
  },
};
