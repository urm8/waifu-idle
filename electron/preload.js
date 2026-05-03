const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('waifuAPI', {
  getMousePosition: () => ipcRenderer.invoke('get-mouse-position'),
  onMouseMove: (callback) => {
    ipcRenderer.on('mouse-move', (_event, pos) => callback(pos));
  },
});
