const geolocation = navigator.geolocation;

export default {
  getCurrentPosition: (success, error, options) => {
    if (geolocation) {
      geolocation.getCurrentPosition(success, error, options);
    } else {
      error?.({ code: 0, message: 'Geolocation not available', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
    }
  },
  watchPosition: (success, error, options) => {
    if (geolocation) return geolocation.watchPosition(success, error, options);
    return -1;
  },
  clearWatch: (id) => geolocation?.clearWatch(id),
  requestAuthorization: () => Promise.resolve(),
  setRNConfiguration: () => {},
};
