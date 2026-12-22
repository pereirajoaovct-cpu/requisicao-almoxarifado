// Monta o PDF da requisição. O mesmo arquivo é usado pelo site e pelo aplicativo.
// Cada página usa só a metade de cima da folha A4 (148,5 mm); cabeçalho,
// dados, assinaturas e rodapé se repetem em todas as páginas.
// dados = { logo: dataURL JPEG, unidade, data: 'dd/mm/aaaa', itens: [{c, d, u, q}] }
function gerarPdfRequisicao(jsPDF, dados) {
  const UNID = {UN:'Unidade', PC:'Peça', RM:'Resma', LT:'Litro', GL:'Galão', KG:'Quilo'};
  const doc = new jsPDF({unit:'mm', format:'a4'});
  const W = 210, H = 297, M = 12, navy = [29,44,124];
  const TOPO_TAB = 33, FIM_TAB = 113, LINHA_ASS = 127, RODAPE = 140;

  const corpo = dados.itens.map((i, n) => [String(n + 1), i.c, i.d, UNID[i.u] || i.u || '', String(i.q), '']);
  doc.autoTable({
    startY: TOPO_TAB,
    margin: {left: M, right: M, top: TOPO_TAB, bottom: H - FIM_TAB},
    head: [['Nº', 'Código', 'Descrição', 'Unidade', 'Qtd. pedida', 'Qtd. enviada']],
    body: corpo,
    theme: 'grid',
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    styles: {font:'helvetica', fontSize:7.5, cellPadding:1.3, lineColor:[170,176,196], lineWidth:0.2, textColor:20, valign:'middle'},
    headStyles: {fillColor: navy, textColor: 255, fontStyle:'bold', halign:'center', fontSize:7.5},
    alternateRowStyles: {fillColor: [244,246,251]},
    columnStyles: {
      0:{cellWidth:8, halign:'center'},
      1:{cellWidth:15, halign:'center', fontStyle:'bold'},
      2:{cellWidth:'auto'},
      3:{cellWidth:16, halign:'center'},
      4:{cellWidth:16, halign:'center', fontStyle:'bold'},
      5:{cellWidth:18, halign:'center', fillColor:[255,255,255]}
    }
  });

  const tp = doc.getNumberOfPages();
  for (let p = 1; p <= tp; p++) {
    doc.setPage(p);

    // Cabeçalho
    doc.addImage(dados.logo, 'JPEG', M, 6, 13, 16.4);
    doc.setTextColor(...navy);
    doc.setFont('helvetica','bold'); doc.setFontSize(12.5);
    doc.text('REQUISIÇÃO DE MATERIAIS', M + 17, 11.5);
    doc.setFont('helvetica','normal'); doc.setFontSize(8.5);
    doc.text('Fundação Rio das Ostras de Cultura', M + 17, 16);
    doc.text('Almoxarifado: SEDE', M + 17, 20);

    // Caixa do nº da requisição (em branco)
    const bw = 46, bx = W - M - bw;
    doc.setDrawColor(...navy); doc.setLineWidth(0.4);
    doc.roundedRect(bx, 6, bw, 16, 2, 2);
    doc.setFontSize(7); doc.setFont('helvetica','bold');
    doc.text('Nº DA REQUISIÇÃO', bx + bw/2, 10, {align:'center'});
    doc.setDrawColor(150); doc.setLineWidth(0.2);
    doc.line(bx + 5, 18.5, bx + bw - 5, 18.5);

    // Dados do pedido
    doc.setDrawColor(...navy); doc.setLineWidth(0.4); doc.line(M, 24.5, W - M, 24.5);
    doc.setTextColor(20); doc.setFontSize(8.5);
    const campo = (rot, val, x) => {
      doc.setFont('helvetica','bold'); doc.text(rot, x, 29.3); const w = doc.getTextWidth(rot);
      doc.setFont('helvetica','normal'); doc.text(val, x + w + 1.5, 29.3);
    };
    campo('Data do pedido:', dados.data, M);
    campo('Unidade solicitante:', dados.unidade, M + 52);

    // Assinaturas
    const colW = (W - 2*M - 20) / 2;
    doc.setDrawColor(60); doc.setLineWidth(0.3); doc.setFontSize(8.5); doc.setFont('helvetica','bold');
    ['Assinatura do requisitante', 'Responsável pelo almoxarifado'].forEach((rot, k) => {
      const x = M + k * (colW + 20);
      doc.line(x, LINHA_ASS, x + colW, LINHA_ASS);
      doc.text(rot, x + colW/2, LINHA_ASS + 4, {align:'center'});
    });

    // Rodapé
    doc.setFont('helvetica','normal'); doc.setFontSize(7); doc.setTextColor(110);
    doc.text(`Requisição de materiais · ${dados.unidade} · ${dados.data}`, M, RODAPE);
    doc.text(`Página ${p} de ${tp}`, W - M, RODAPE, {align:'right'});
  }
  return doc;
}
