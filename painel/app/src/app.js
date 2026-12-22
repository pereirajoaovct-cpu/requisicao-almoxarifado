// Tela do Painel do Almoxarifado.
{
const UNIDADES = [
  'FUNDAÇÃO RIO DAS OSTRAS DE CULTURA',
  'CASA DA CULTURA',
  'CENTRO DE FORMAÇÃO ARTÍSTICA (ONDA)',
  'TEATRO',
  'BIBLIOTECA',
  'ESCOLA DE ARTES E OFÍCIO',
  'CENTRO FERROVIÁRIO ROCHA LEÃO',
  'SEDE',
  'QUIOSQUE DO ARTESÃO',
  'CASA DO JAZZ'
];
const UNID = {UN:'Unidade', PC:'Peça', RM:'Resma', LT:'Litro', GL:'Galão', KG:'Quilo'};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';

let reqs = [], situacao = {}, cfg = null;
let filtro = 'pendentes', unidadeSel = '', selId = null;
const vistas = new Set();   // requisições já abertas nesta sessão (tiram o destaque de "nova")

$('logo').src = LOGO; $('logoInicio').src = LOGO;

function dataHora(iso) {
  if (!iso) return '';
  const d = new Date(iso); if (isNaN(d)) return String(iso);
  const p = n => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} às ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function dataBr(r) { return r.data || dataHora(r.recebida).slice(0, 10); }
const pend = r => r.status !== 'Entregue';
const qtItens = n => `${n} ${n === 1 ? 'item' : 'itens'}`;

function aviso(txt) {
  const a = $('aviso'); a.textContent = txt; a.hidden = false;
  clearTimeout(aviso.t); aviso.t = setTimeout(() => a.hidden = true, 5000);
}

/* ---------- desenho ---------- */

function desenharSituacao() {
  const s = $('situacao');
  s.classList.toggle('erro', !!situacao.erro);
  if (situacao.erro) s.textContent = 'Sem conexão: ' + situacao.erro;
  else if (situacao.quando) s.textContent = 'Atualizado às ' + dataHora(situacao.quando).slice(-5);
  else s.textContent = 'Conectando…';
  s.title = s.textContent;
}

function desenharUnidades() {
  const contagem = u => reqs.filter(r => pend(r) && (!u || r.unidade === u)).length;
  const linha = (u, nome, cls) => {
    const n = contagem(u);
    return `<button class="un ${cls || ''} ${unidadeSel === u ? 'on' : ''}" data-u="${esc(u)}">
      <span>${esc(nome)}</span><span class="qt ${n ? 'tem' : ''}" title="${n} pendentes">${n}</span></button>`;
  };
  const extras = [...new Set(reqs.map(r => r.unidade))].filter(u => !UNIDADES.includes(u));
  $('unidades').innerHTML = linha('', 'Todas as unidades', 'todas') + '<h2>Pendentes por unidade</h2>' +
    [...UNIDADES, ...extras].map(u => linha(u, u)).join('');
}

function visiveis() {
  return reqs.filter(r => (!unidadeSel || r.unidade === unidadeSel) &&
    (filtro === 'todas' || (filtro === 'pendentes' ? pend(r) : !pend(r))));
}

function desenharLista() {
  document.querySelectorAll('.filtros button').forEach(b => b.classList.toggle('on', b.dataset.f === filtro));
  const v = visiveis();
  const um = v.length === 1;
  const nomeF = {pendentes: um ? 'pendente' : 'pendentes', entregues: um ? 'entregue' : 'entregues', todas: 'no total'}[filtro];
  $('tituloLista').textContent = `${v.length} ${v.length === 1 ? 'requisição' : 'requisições'} ${nomeF}${unidadeSel ? ' · ' + unidadeSel : ''}`;
  $('lista').innerHTML = v.length ? v.map(r => `<li><button class="req ${r.id === selId ? 'on' : ''} ${pend(r) && !vistas.has(r.id) ? 'nova' : ''}" data-id="${r.id}">
      <span class="l1"><span class="uni">${esc(r.unidade)}</span><span class="chip ${pend(r) ? 'pend' : 'ok'}">${pend(r) ? 'Pendente' : 'Entregue'}</span></span>
      <span class="l2">Pedido ${r.id} · ${qtItens(r.itens.length)} · recebido em ${esc(dataHora(r.recebida))}</span></button></li>`).join('')
    : `<li class="vazio">${filtro === 'pendentes' ? 'Nenhuma requisição pendente.' : 'Nada por aqui.'}</li>`;
}

function desenharDetalhe() {
  const r = reqs.find(x => x.id === selId);
  const d = $('detalhe');
  if (!r) { d.className = ''; d.innerHTML = '<div class="sel"><div><b>Selecione uma requisição</b>As novas chegam sozinhas e aparecem com uma faixa laranja.</div></div>'; return; }
  d.className = 'detalhe';
  d.innerHTML = `<div class="topo"><div>
      <h2>Pedido ${r.id}</h2><p class="unid">${esc(r.unidade)}</p></div>
      <span class="chip ${pend(r) ? 'pend' : 'ok'}">${pend(r) ? 'Pendente' : 'Entregue'}</span></div>
    <div class="meta"><span>Data do pedido: <b>${esc(dataBr(r))}</b></span><span>Recebido em <b>${esc(dataHora(r.recebida))}</b></span>
      ${pend(r) ? '' : `<span>Entregue em <b>${esc(dataHora(r.entregueEm))}</b></span>`}</div>
    <div class="botoes">
      <button class="bt" id="btImprimir">Imprimir</button>
      <button class="bt claro" id="btPdf">Salvar PDF</button>
      ${pend(r) ? '<button class="bt verde" id="btEntregue">Marcar como entregue</button>' : '<button class="bt claro" id="btVoltar">Voltar para pendente</button>'}
    </div>
    <table><thead><tr><th class="c">Nº</th><th>Código</th><th>Descrição</th><th>Unidade</th><th class="c">Qtd. pedida</th></tr></thead>
    <tbody>${r.itens.map((i, n) => `<tr><td class="c">${n + 1}</td><td class="cod">${esc(i.c)}</td><td>${esc(i.d)}</td><td>${esc(UNID[i.u] || i.u)}</td><td class="c q">${esc(i.q)}</td></tr>`).join('')}</tbody></table>`;
}

function desenharTudo() { desenharSituacao(); desenharUnidades(); desenharLista(); desenharDetalhe(); }

function receber(d) {
  reqs = d.requisicoes || []; situacao = d.situacao || {};
  $('inicio').hidden = !!d.configurado;
  if (selId && !reqs.some(r => r.id === selId)) selId = null;
  desenharTudo();
}

/* ---------- PDF e impressão ---------- */

function montarPdf(r) {
  return gerarPdfRequisicao(window.jspdf.jsPDF, {logo: LOGO, unidade: r.unidade, data: dataBr(r), itens: r.itens});
}
async function paginasPng(r) {
  const pdf = await pdfjsLib.getDocument({data: montarPdf(r).output('arraybuffer')}).promise;
  const paginas = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const pg = await pdf.getPage(n);
    const vp = pg.getViewport({scale: 2.5});
    const cv = document.createElement('canvas');
    cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    await pg.render({canvasContext: ctx, viewport: vp}).promise;
    paginas.push(cv.toDataURL('image/png'));
  }
  return paginas;
}
function nomeArquivo(r) {
  const s = r.unidade.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `requisicao_${r.id}_${s}.pdf`;
}

async function imprimir(r, bt) {
  bt.disabled = true; bt.textContent = 'Preparando…';
  try {
    const res = await window.painel.imprimir(await paginasPng(r));
    if (!res.ok && res.motivo && !/cancel/i.test(res.motivo)) aviso('Não foi possível imprimir: ' + res.motivo);
  } catch (e) { aviso('Não foi possível imprimir: ' + e.message); }
  finally { bt.disabled = false; bt.textContent = 'Imprimir'; }
}
async function salvarPdf(r) {
  try {
    const res = await window.painel.salvarPdf(new Uint8Array(montarPdf(r).output('arraybuffer')), nomeArquivo(r));
    if (res.ok) aviso('PDF salvo em ' + res.caminho);
  } catch (e) { aviso('Não foi possível salvar: ' + e.message); }
}
async function mudarStatus(r, status) {
  const res = await window.painel.mudarStatus(r.id, status);
  if (!res.ok) return aviso('Não foi possível mudar a situação.');
  if (res.adiado) aviso('Sem conexão agora. A mudança fica guardada e vai para a planilha quando a internet voltar.');
  else aviso(status === 'Entregue' ? `Pedido ${r.id} marcado como entregue.` : `Pedido ${r.id} voltou para pendente.`);
}

/* ---------- eventos ---------- */

$('unidades').addEventListener('click', e => {
  const b = e.target.closest('.un'); if (!b) return;
  unidadeSel = b.dataset.u; desenharUnidades(); desenharLista();
});
document.querySelector('.filtros').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  filtro = b.dataset.f; desenharLista();
});
$('lista').addEventListener('click', e => {
  const b = e.target.closest('.req'); if (!b) return;
  selId = Number(b.dataset.id); vistas.add(selId); desenharLista(); desenharDetalhe();
});
$('detalhe').addEventListener('click', e => {
  const r = reqs.find(x => x.id === selId); if (!r) return;
  const id = e.target.id;
  if (id === 'btImprimir') imprimir(r, e.target);
  if (id === 'btPdf') salvarPdf(r);
  if (id === 'btEntregue') mudarStatus(r, 'Entregue');
  if (id === 'btVoltar') mudarStatus(r, 'Pendente');
});
$('btAtualizar').addEventListener('click', async () => {
  $('btAtualizar').disabled = true;
  try { await window.painel.atualizar(); } finally { $('btAtualizar').disabled = false; }
});

$('btConectar').addEventListener('click', async () => {
  const b = $('btConectar'); b.disabled = true; b.textContent = 'Conectando…'; $('erroInicio').textContent = '';
  try {
    const res = await window.painel.conectar($('url').value);
    if (!res.ok) $('erroInicio').textContent = res.erro;
  } finally { b.disabled = false; b.textContent = 'Conectar'; }
});
$('url').addEventListener('keydown', e => { if (e.key === 'Enter') $('btConectar').click(); });

$('btConfig').addEventListener('click', async () => {
  const st = await window.painel.estado();
  if (!st.config) return;
  $('cfgUrl').textContent = st.config.url;
  $('cfgInicio').checked = st.config.iniciarComWindows;
  $('dlgConfig').showModal();
});
$('cfgInicio').addEventListener('change', e => window.painel.iniciarComWindows(e.target.checked));
$('btFecharCfg').addEventListener('click', () => $('dlgConfig').close());
let tDesligar;
$('btDesligar').addEventListener('click', async () => {
  const b = $('btDesligar');
  if (!b.classList.contains('conf')) {
    b.classList.add('conf'); b.textContent = 'Clique de novo para desligar';
    clearTimeout(tDesligar); tDesligar = setTimeout(() => { b.classList.remove('conf'); b.textContent = 'Desligar desta planilha'; }, 4000);
    return;
  }
  clearTimeout(tDesligar); b.classList.remove('conf'); b.textContent = 'Desligar desta planilha';
  await window.painel.desconectar();
  $('dlgConfig').close();
});

window.painel.aoReceberDados(receber);
window.painel.aoAbrir(id => {
  selId = id; vistas.add(id); filtro = 'pendentes'; unidadeSel = '';
  desenharTudo();
});
window.painel.estado().then(receber);
}
