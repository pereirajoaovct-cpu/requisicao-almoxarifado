/**
 * Recebe as requisições do site e as entrega ao aplicativo do almoxarifado.
 *
 * Fica dentro de uma planilha do Google (Extensões > Apps Script) e é
 * publicado como "App da Web". Cada requisição vira uma linha da aba
 * "Requisicoes", que também serve de histórico.
 *
 * - O site envia requisições novas (POST, sem senha).
 * - O aplicativo lê a lista e marca entregas (com a chave do computador).
 *   A chave é gravada na primeira vez que o aplicativo se conecta.
 *   Para trocar de computador, rode a função liberarComputador().
 */

var ABA = 'Requisicoes';
var CABECALHO = ['ID', 'Recebida em', 'Data do pedido', 'Unidade', 'Itens', 'Itens (dados)', 'Status', 'Entregue em', 'Código de envio'];
var COL = { id: 1, recebida: 2, data: 3, unidade: 4, resumo: 5, itens: 6, status: 7, entregue: 8, uid: 9 };

var UNIDADES = [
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

function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    if (p.acao === 'conectar') return json_(conectar_(p.chave));
    if (p.acao === 'lista') {
      exigirChave_(p.chave);
      return json_({ ok: true, requisicoes: listar_(Number(p.desde) || 0) });
    }
    return json_({ ok: true, servico: 'requisicoes-almoxarifado' });
  } catch (err) {
    return json_({ ok: false, erro: String(err.message || err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.acao === 'status') {
      exigirChave_(d.chave);
      return json_(mudarStatus_(Number(d.id), d.status));
    }
    return json_(novaRequisicao_(d));
  } catch (err) {
    return json_({ ok: false, erro: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

/* ---------- requisições ---------- */

function novaRequisicao_(d) {
  var unidade = String(d.unidade || '');
  if (UNIDADES.indexOf(unidade) < 0) throw new Error('Unidade inválida.');
  if (!Array.isArray(d.itens) || !d.itens.length || d.itens.length > 200) throw new Error('Lista de itens inválida.');
  var itens = d.itens.map(function (i) {
    var q = Math.floor(Number(i.q));
    var c = String(i.c || '');
    if (!/^\d{6}$/.test(c) || !(q > 0 && q <= 99999)) throw new Error('Item inválido.');
    return { c: c, d: String(i.d || '').slice(0, 300), u: String(i.u || '').slice(0, 20), q: q };
  });
  var uid = String(d.uid || '').replace(/[^\w-]/g, '').slice(0, 64);
  var data = /^\d{2}\/\d{2}\/\d{4}$/.test(String(d.data)) ? String(d.data) : '';

  var sh = aba_();
  // Mesmo envio repetido (o gestor tocou em "enviar de novo"): não duplica.
  if (uid && sh.getLastRow() > 1) {
    var uids = sh.getRange(2, COL.uid, sh.getLastRow() - 1, 1).getValues();
    for (var k = 0; k < uids.length; k++) {
      if (uids[k][0] === uid) return { ok: true, id: sh.getRange(k + 2, COL.id).getValue(), repetido: true };
    }
  }

  var props = PropertiesService.getScriptProperties();
  var id = (Number(props.getProperty('ultimoId')) || 0) + 1;
  props.setProperty('ultimoId', String(id));

  var resumo = itens.map(function (i) { return i.q + ' x ' + i.c + ' ' + i.d; }).join('\n');
  // Texto começando com apóstrofo para a planilha não tratar como fórmula.
  sh.appendRow([id, new Date(), "'" + data, "'" + unidade, "'" + resumo, "'" + JSON.stringify(itens), 'Pendente', '', "'" + uid]);
  return { ok: true, id: id };
}

function listar_(desde) {
  var sh = aba_();
  if (sh.getLastRow() < 2) return [];
  var linhas = sh.getRange(2, 1, sh.getLastRow() - 1, CABECALHO.length).getValues();
  var lista = [];
  linhas.forEach(function (l) {
    var id = Number(l[COL.id - 1]);
    if (!id || id <= desde) return;
    var itens = [];
    try { itens = JSON.parse(l[COL.itens - 1]); } catch (err) {}
    lista.push({
      id: id,
      recebida: data_(l[COL.recebida - 1]),
      data: String(l[COL.data - 1]),
      unidade: String(l[COL.unidade - 1]),
      itens: itens,
      status: String(l[COL.status - 1] || 'Pendente'),
      entregueEm: data_(l[COL.entregue - 1])
    });
  });
  return lista;
}

function mudarStatus_(id, status) {
  if (status !== 'Pendente' && status !== 'Entregue') throw new Error('Status inválido.');
  var sh = aba_();
  if (sh.getLastRow() < 2) throw new Error('Requisição não encontrada.');
  var ids = sh.getRange(2, COL.id, sh.getLastRow() - 1, 1).getValues();
  for (var k = 0; k < ids.length; k++) {
    if (Number(ids[k][0]) === id) {
      var linha = k + 2;
      sh.getRange(linha, COL.status).setValue(status);
      sh.getRange(linha, COL.entregue).setValue(status === 'Entregue' ? new Date() : '');
      return { ok: true };
    }
  }
  throw new Error('Requisição não encontrada.');
}

/* ---------- chave do computador ---------- */

function conectar_(chave) {
  chave = String(chave || '');
  if (chave.length < 24) throw new Error('Chave inválida.');
  var props = PropertiesService.getScriptProperties();
  var salva = props.getProperty('chave');
  if (!salva) { props.setProperty('chave', chave); aba_(); return { ok: true, nova: true }; }
  if (salva !== chave) throw new Error('Esta planilha já está ligada a outro computador. Para trocar, rode a função liberarComputador no Apps Script.');
  return { ok: true };
}

function exigirChave_(chave) {
  var salva = PropertiesService.getScriptProperties().getProperty('chave');
  if (!salva || String(chave || '') !== salva) throw new Error('Computador não autorizado.');
}

/** Rode esta função (botão "Executar") para ligar a planilha a outro computador. */
function liberarComputador() {
  PropertiesService.getScriptProperties().deleteProperty('chave');
}

/* ---------- utilidades ---------- */

function aba_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(ABA);
  if (!sh) {
    sh = ss.insertSheet(ABA);
    sh.appendRow(CABECALHO);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, CABECALHO.length).setFontWeight('bold');
    sh.setColumnWidth(COL.resumo, 420);
    sh.hideColumns(COL.itens);
    sh.hideColumns(COL.uid);
  }
  return sh;
}

function data_(v) {
  return v instanceof Date ? v.toISOString() : (v ? String(v) : '');
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
