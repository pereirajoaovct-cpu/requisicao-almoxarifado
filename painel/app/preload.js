// Ponte segura entre a tela e o processo principal.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('painel', {
  estado: () => ipcRenderer.invoke('estado'),
  conectar: url => ipcRenderer.invoke('conectar', url),
  desconectar: () => ipcRenderer.invoke('desconectar'),
  iniciarComWindows: ligado => ipcRenderer.invoke('iniciarComWindows', ligado),
  atualizar: () => ipcRenderer.invoke('atualizar'),
  mudarStatus: (id, status) => ipcRenderer.invoke('status', id, status),
  imprimir: paginas => ipcRenderer.invoke('imprimir', paginas),
  salvarPdf: (bytes, nome) => ipcRenderer.invoke('salvarPdf', bytes, nome),
  aoReceberDados: fn => ipcRenderer.on('dados', (_e, d) => fn(d)),
  aoAbrir: fn => ipcRenderer.on('abrir', (_e, id) => fn(id))
});
