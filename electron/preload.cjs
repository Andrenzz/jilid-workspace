const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('jilidPlatform', {
  runtime: 'electron',
});
