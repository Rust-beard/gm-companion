const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  saveFile: (jsonString) => ipcRenderer.invoke('save-file', jsonString),
  loadFile: () => ipcRenderer.invoke('load-file'),
  setDirty: (value) => ipcRenderer.send('set-dirty', value),
});