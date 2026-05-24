export function launchImageLibrary(options, callback) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.multiple = options?.selectionLimit !== 1;
  input.onchange = () => {
    const files = Array.from(input.files);
    const assets = files.map((f) => ({
      uri: URL.createObjectURL(f),
      fileName: f.name,
      fileSize: f.size,
      type: f.type,
      width: 0,
      height: 0,
    }));
    callback?.({ assets, didCancel: false, errorCode: null });
  };
  input.click();
  return Promise.resolve({ assets: [], didCancel: false, errorCode: null });
}

export function launchCamera(options, callback) {
  callback?.({ assets: [], didCancel: true, errorCode: null });
  return Promise.resolve({ assets: [], didCancel: true, errorCode: null });
}
