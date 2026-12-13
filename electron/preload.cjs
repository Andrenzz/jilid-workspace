const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('jilidPlatform', {
  runtime: 'electron',
  getAppVersion: () => ipcRenderer.invoke('jilid:get-app-version'),
  downloadAndInstallUpdate: (url) => ipcRenderer.invoke('jilid:download-install-update', url),
  onUpdateProgress: (cb) => {
    const fn = (_event, data) => cb(data);
    ipcRenderer.on('jilid:update-progress', fn);
    return () => ipcRenderer.removeListener('jilid:update-progress', fn);
  },
});
