// Web mock for react-native-keychain.
// Native signature follow karta hai: setGenericPassword(username, password, { service })
// Har `service` ki alag entry — access/refresh token ek doosre ko overwrite nahi karte.
const storage = new Map();

const serviceOf = (options) =>
  (options && options.service) || 'default';

const Keychain = {
  setGenericPassword: async (username, password, options) => {
    storage.set(serviceOf(options), { username, password });
    return true;
  },
  getGenericPassword: async (options) => {
    const service = serviceOf(options);
    const entry = storage.get(service);
    return entry ? { ...entry, service } : false;
  },
  resetGenericPassword: async (options) => {
    storage.delete(serviceOf(options));
    return true;
  },
};

export const setGenericPassword = Keychain.setGenericPassword;
export const getGenericPassword = Keychain.getGenericPassword;
export const resetGenericPassword = Keychain.resetGenericPassword;
export default Keychain;
