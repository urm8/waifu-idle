const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('waifuAPI', {
  getMousePosition: () => ipcRenderer.invoke('get-mouse-position'),
  getSystemAudioPlaying: () => ipcRenderer.invoke('get-system-audio-playing'),
  chatWaifu: (payload) => ipcRenderer.invoke('waifu-chat', payload),
  onMouseMove: (callback) => {
    ipcRenderer.on('mouse-move', (_event, pos) => callback(pos));
  },
  onSystemAudioPlayingChanged: (callback) => {
    ipcRenderer.on('system-audio-playing-changed', (_event, state) => {
      callback(Boolean(state && state.isPlaying));
    });
  },
});
