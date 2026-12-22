// Painel do Almoxarifado: processo principal.
// Fica na bandeja do Windows, busca as requisições na planilha a cada 30 segundos,
// avisa quando chega uma nova, imprime e marca entregas.
const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, dialog, net, nativeImage, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const APP_ID = 'br.froc.painel-almoxarifado';
const INTERVALO = 30 * 1000;
const iniciarOculto = process.argv.includes('--oculto');

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
app.setAppUserModelId(APP_ID);

let janela = null, bandeja = null, saindo = false, timer = null;
let sincronizando = false, primeiraSync = true;
let situacao = { ok: false, quando: null, erro: null };

/* ---------- arquivos locais ---------- */

const arq = nome => path.join(app.getPath('userData'), nome);
function ler(nome, padrao) {
  try { return JSON.parse(fs.readFileSync(arq(nome), 'utf8')); } catch (e) { return padrao; }
}
function gravar(nome, valor) {
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  const tmp = arq(nome) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(valor));
  fs.renameSync(tmp, arq(nome));
}
let config = null;  // { url, chave, iniciarComWindows }
let dados = null;   // { ultimoId, reqs: {id: req}, pendentes: {id: status} }
function carregar() {
  config = ler('config.json', null);
  dados = ler('dados.json', { ultimoId: 0, reqs: {}, pendentes: {} });
}

/* ---------- comunicação com a planilha ---------- */

async function chamar(params, corpo) {
  const u = new URL(config.url);
  Object.entries(params || {}).forEach(([k, v]) => u.searchParams.set(k, v));
  const opcoes = corpo
    ? { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corpo) }
    : { method: 'GET' };
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await net.fetch(u.toString(), { ...opcoes, signal: ctl.signal, cache: 'no-store' });
    const texto = await r.text();
    let j;
    try { j = JSON.parse(texto); } catch (e) {
      throw new Error(r.ok ? 'A planilha respondeu algo inesperado. Confira se o App da Web foi publicado com acesso "Qualquer pessoa".' : `Erro ${r.status} ao falar com a planilha.`);
    }
    if (!j.ok) throw new Error(j.erro || 'Erro na planilha.');
    return j;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('A planilha demorou demais para responder.');
    if (/net::ERR_/.test(String(e.message))) throw new Error('sem internet ou a planilha não respondeu.');
    throw e;
  } finally { clearTimeout(t); }
}

function listaOrdenada() {
  return Object.values(dados.reqs).sort((a, b) => b.id - a.id);
}
function pendentesCount() {
  return listaOrdenada().filter(r => r.status !== 'Entregue').length;
}

function enviarParaTela() {
  if (janela && !janela.isDestroyed()) {
    janela.webContents.send('dados', { requisicoes: listaOrdenada(), situacao, configurado: !!config });
  }
  atualizarBandeja();
}

async function sincronizar() {
  if (!config || sincronizando) return;
  sincronizando = true;
  try {
    // 1) Entregas marcadas aqui que ainda não chegaram à planilha
    for (const [id, status] of Object.entries(dados.pendentes)) {
      await chamar(null, { acao: 'status', chave: config.chave, id: Number(id), status });
      delete dados.pendentes[id];
      gravar('dados.json', dados);
    }
    // 2) Requisições: tudo na primeira vez que o app abre; depois, só as novas
    const desde = primeiraSync ? 0 : dados.ultimoId;
    const j = await chamar({ acao: 'lista', chave: config.chave, desde });
    const nenhumaAntes = dados.ultimoId === 0;
    const novas = [];
    for (const r of j.requisicoes) {
      if (r.id > dados.ultimoId) novas.push(r);
      if (dados.pendentes[r.id]) r.status = dados.pendentes[r.id];
      dados.reqs[r.id] = r;
    }
    if (primeiraSync) {
      // Some do painel o que foi apagado da planilha
      const ids = new Set(j.requisicoes.map(r => String(r.id)));
      Object.keys(dados.reqs).forEach(id => { if (!ids.has(id)) delete dados.reqs[id]; });
    }
    if (novas.length) dados.ultimoId = Math.max(dados.ultimoId, ...novas.map(r => r.id));
    gravar('dados.json', dados);
    primeiraSync = false;
    situacao = { ok: true, quando: new Date().toISOString(), erro: null };
    avisarNovas(novas, nenhumaAntes);
  } catch (e) {
    situacao = { ok: false, quando: situacao.quando, erro: String(e.message || e) };
  } finally {
    sincronizando = false;
    enviarParaTela();
  }
}

function avisarNovas(novas, nenhumaAntes) {
  if (!novas.length || !Notification.isSupported()) return;
  const icone = nativeImage.createFromPath(path.join(__dirname, 'src', 'icone.png'));
  if (nenhumaAntes) {
    // Primeira conexão: um aviso só, em vez de um por requisição antiga
    const p = novas.filter(r => r.status !== 'Entregue').length;
    if (!p) return;
    const n = new Notification({ title: 'Painel do Almoxarifado', body: `${p} ${p === 1 ? 'requisição pendente' : 'requisições pendentes'}.`, icon: icone });
    n.on('click', () => mostrarJanela());
    n.show();
    return;
  }
  const lista = novas.filter(r => r.status !== 'Entregue').slice(-5);
  lista.forEach(r => {
    const qt = r.itens.length;
    const n = new Notification({
      title: 'Nova requisição de material',
      body: `${r.unidade}\n${qt} ${qt === 1 ? 'item' : 'itens'} · pedido ${r.id}`,
      icon: icone
    });
    n.on('click', () => abrirRequisicao(r.id));
    n.show();
  });
  if (janela && !janela.isFocused()) janela.flashFrame(true);
}

function abrirRequisicao(id) {
  mostrarJanela();
  const enviar = () => janela.webContents.send('abrir', id);
  if (janela.webContents.isLoading()) janela.webContents.once('did-finish-load', enviar); else enviar();
}

function agendar() {
  clearInterval(timer);
  timer = setInterval(sincronizar, INTERVALO);
  sincronizar();
}

/* ---------- janela e bandeja ---------- */

function criarJanela(mostrar) {
  janela = new BrowserWindow({
    width: 1320, height: 840, minWidth: 980, minHeight: 620,
    show: false,
    title: 'Painel do Almoxarifado',
    icon: path.join(__dirname, 'build', 'icon.png'),
    autoHideMenuBar: true,
    backgroundColor: '#f4f6fb',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  janela.setMenu(null);
  janela.loadFile(path.join(__dirname, 'src', 'index.html'));
  janela.once('ready-to-show', () => { if (mostrar) janela.show(); });
  janela.on('close', e => {
    if (!saindo) { e.preventDefault(); janela.hide(); }
  });
  janela.on('focus', () => janela.flashFrame(false));
  // Links externos abrem no navegador
  janela.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  janela.webContents.on('will-navigate', e => e.preventDefault());
}

function mostrarJanela() {
  if (!janela || janela.isDestroyed()) criarJanela(true);
  if (janela.isMinimized()) janela.restore();
  janela.show(); janela.focus();
}

function atualizarBandeja() {
  if (!bandeja) return;
  const p = config ? pendentesCount() : 0;
  bandeja.setToolTip(`Painel do Almoxarifado${config ? ` · ${p} ${p === 1 ? 'pendente' : 'pendentes'}` : ''}`);
}

function criarBandeja() {
  bandeja = new Tray(nativeImage.createFromPath(path.join(__dirname, 'src', 'icone.png')).resize({ width: 16, height: 16 }));
  bandeja.setContextMenu(Menu.buildFromTemplate([
    { label: 'Abrir o painel', click: mostrarJanela },
    { label: 'Atualizar agora', click: sincronizar },
    { type: 'separator' },
    { label: 'Sair', click: () => { saindo = true; app.quit(); } }
  ]));
  bandeja.on('click', mostrarJanela);
  atualizarBandeja();
}

function aplicarInicioComWindows() {
  if (!app.isPackaged) return;
  const ligado = !config || config.iniciarComWindows !== false;
  app.setLoginItemSettings({ openAtLogin: ligado, args: ['--oculto'] });
}

/* ---------- pedidos da tela ---------- */

ipcMain.handle('estado', () => ({
  requisicoes: listaOrdenada(), situacao, configurado: !!config,
  config: config ? { url: config.url, iniciarComWindows: config.iniciarComWindows !== false } : null
}));

ipcMain.handle('conectar', async (_e, url) => {
  url = String(url || '').trim();
  const valido = /^https:\/\/script\.google\.com\/(macros|a\/macros\/[\w.-]+)\/s\/[\w-]+\/exec$/.test(url)
    || (!app.isPackaged && process.env.PAINEL_TESTE === '1' && /^http:\/\/localhost:\d+\/exec$/.test(url));
  if (!valido) {
    return { ok: false, erro: 'O endereço deve ser o do App da Web, no formato https://script.google.com/macros/s/.../exec' };
  }
  const anterior = config;
  config = { url, chave: crypto.randomBytes(24).toString('hex'), iniciarComWindows: true };
  try {
    await chamar({ acao: 'conectar', chave: config.chave });
  } catch (e) {
    config = anterior;
    return { ok: false, erro: String(e.message || e) };
  }
  dados = { ultimoId: 0, reqs: {}, pendentes: {} };
  gravar('dados.json', dados);
  gravar('config.json', config);
  primeiraSync = true;
  aplicarInicioComWindows();
  agendar();
  return { ok: true };
});

ipcMain.handle('desconectar', () => {
  config = null;
  dados = { ultimoId: 0, reqs: {}, pendentes: {} };
  try { fs.unlinkSync(arq('config.json')); } catch (e) {}
  gravar('dados.json', dados);
  situacao = { ok: false, quando: null, erro: null };
  clearInterval(timer);
  enviarParaTela();
  return { ok: true };
});

ipcMain.handle('iniciarComWindows', (_e, ligado) => {
  if (!config) return { ok: false };
  config.iniciarComWindows = !!ligado;
  gravar('config.json', config);
  aplicarInicioComWindows();
  return { ok: true };
});

ipcMain.handle('atualizar', async () => { await sincronizar(); return situacao; });

ipcMain.handle('status', async (_e, id, status) => {
  id = Number(id);
  const r = dados.reqs[id];
  if (!config || !r || (status !== 'Entregue' && status !== 'Pendente')) return { ok: false };
  r.status = status;
  r.entregueEm = status === 'Entregue' ? new Date().toISOString() : '';
  dados.pendentes[id] = status;
  gravar('dados.json', dados);
  enviarParaTela();
  try {
    await chamar(null, { acao: 'status', chave: config.chave, id, status });
    delete dados.pendentes[id];
    gravar('dados.json', dados);
    return { ok: true };
  } catch (e) {
    // Fica guardado e vai para a planilha na próxima atualização
    return { ok: true, adiado: true, erro: String(e.message || e) };
  }
});

// Imprime as páginas (imagens em PNG) com a janela de impressão do Windows.
ipcMain.handle('imprimir', async (_e, paginas) => {
  const dir = fs.mkdtempSync(path.join(app.getPath('temp'), 'requisicao-'));
  paginas.forEach((p, i) => fs.writeFileSync(path.join(dir, `p${i}.png`), Buffer.from(p.split(',')[1], 'base64')));
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    @page{size:A4;margin:0}html,body{margin:0;padding:0}
    img{display:block;width:210mm;height:297mm;page-break-after:always;break-after:page}
    img:last-child{page-break-after:auto;break-after:auto}</style></head><body>
    ${paginas.map((_, i) => `<img src="p${i}.png">`).join('')}</body></html>`;
  fs.writeFileSync(path.join(dir, 'imprimir.html'), html);
  // Só em teste (fora do instalador): guarda as páginas em vez de abrir a impressora.
  if (!app.isPackaged && process.env.PAINEL_TESTE_IMPRESSAO) {
    fs.cpSync(dir, process.env.PAINEL_TESTE_IMPRESSAO, { recursive: true });
    fs.rmSync(dir, { recursive: true, force: true });
    return { ok: true };
  }
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  try {
    await w.loadFile(path.join(dir, 'imprimir.html'));
    return await new Promise(res => {
      w.webContents.print({ silent: false, printBackground: true, margins: { marginType: 'none' }, pageSize: 'A4' },
        (ok, motivo) => res({ ok, motivo: ok ? '' : String(motivo || '') }));
    });
  } finally {
    w.destroy();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

ipcMain.handle('salvarPdf', async (_e, bytes, nome) => {
  const r = await dialog.showSaveDialog(janela, {
    title: 'Salvar requisição em PDF',
    defaultPath: path.join(app.getPath('documents'), nome),
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (r.canceled || !r.filePath) return { ok: false };
  fs.writeFileSync(r.filePath, Buffer.from(bytes));
  return { ok: true, caminho: r.filePath };
});

/* ---------- início ---------- */

app.on('second-instance', mostrarJanela);
app.on('before-quit', () => { saindo = true; });
app.on('window-all-closed', e => e.preventDefault());

app.whenReady().then(() => {
  carregar();
  criarBandeja();
  criarJanela(!iniciarOculto);
  aplicarInicioComWindows();
  if (config) agendar();
});
