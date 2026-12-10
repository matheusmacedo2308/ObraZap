/**
 * Gerador de PDF 1.4 em JavaScript puro (compatível com CSP do Manifest V3).
 * Suporta múltiplos tamanhos de papel de loja (A4, A5, A3, A2, Bobina 80mm)
 * e modo Colorido ou Preto e Branco (P&B).
 */
(function (globalScope) {
  // 1 mm = 2.83465 pt
  const FORMATOS_PAPEL = {
    A4: { width: 595.28, height: 841.89, margin: 36, nome: 'A4 (210x297mm)' },
    A5: { width: 419.53, height: 595.28, margin: 24, nome: 'A5 (148x210mm)' },
    A3: { width: 841.89, height: 1190.55, margin: 44, nome: 'A3 (297x420mm)' },
    A2: { width: 1190.55, height: 1683.78, margin: 52, nome: 'A2 (420x594mm)' },
    '80mm': { width: 226.77, height: 700.00, margin: 10, nome: 'Bobina 80mm' }
  };

  const WIN_ANSI_EXTRA = {
    0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85,
    0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a,
    0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92,
    0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
    0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c,
    0x017e: 0x9e, 0x0178: 0x9f
  };

  function textoParaWinAnsiHex(texto) {
    const str = String(texto ?? '');
    let hex = '<';
    for (let i = 0; i < str.length; i += 1) {
      const code = str.charCodeAt(i);
      let byte = 0x3f;
      if (code >= 0x20 && code <= 0x7e) byte = code;
      else if (code >= 0xa0 && code <= 0xff) byte = code;
      else if (WIN_ANSI_EXTRA[code] !== undefined) byte = WIN_ANSI_EXTRA[code];
      hex += byte.toString(16).padStart(2, '0');
    }
    hex += '>';
    return hex;
  }

  function formatarBRL(valor) {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(Number(valor || 0));
  }

  function quebrarTexto(texto, maxChars) {
    const palavras = String(texto || '').split(/\s+/).filter(Boolean);
    if (palavras.length === 0) return [''];
    const linhas = [];
    let atual = '';
    for (const palavra of palavras) {
      if (!atual) {
        atual = palavra;
      } else if ((atual.length + 1 + palavra.length) <= maxChars) {
        atual += ` ${palavra}`;
      } else {
        linhas.push(atual);
        atual = palavra;
      }
    }
    if (atual) linhas.push(atual);
    return linhas;
  }

  function desenharTexto(cmds, x, y, texto, opts = {}) {
    const fonte = opts.bold ? '/F2' : '/F1';
    const tamanho = opts.size || 10;
    const cor = opts.color || [0.1, 0.1, 0.1];
    cmds.push(`BT ${fonte} ${tamanho.toFixed(1)} Tf ${cor[0]} ${cor[1]} ${cor[2]} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm ${textoParaWinAnsiHex(texto)} Tj ET`);
  }

  function desenharRetangulo(cmds, x, y, w, h, fillColor, strokeColor = null) {
    cmds.push('q');
    if (fillColor) cmds.push(`${fillColor[0]} ${fillColor[1]} ${fillColor[2]} rg`);
    if (strokeColor) cmds.push(`${strokeColor[0]} ${strokeColor[1]} ${strokeColor[2]} RG 0.6 w`);
    const op = fillColor && strokeColor ? 'B' : fillColor ? 'f' : 'S';
    cmds.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${op}`);
    cmds.push('Q');
  }

  function desenharLinha(cmds, x1, y1, x2, y2, strokeColor = [0.7, 0.7, 0.7]) {
    cmds.push(`q ${strokeColor[0]} ${strokeColor[1]} ${strokeColor[2]} RG 0.6 w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`);
  }

  function montarDocumentoPdf(paginasComandos, pageWidth, pageHeight) {
    const objetos = [];
    function adicionarObjeto(conteudo) {
      const id = objetos.length + 1;
      objetos.push({ id, conteudo });
      return id;
    }

    const fontRegularId = adicionarObjeto('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const fontBoldId = adicionarObjeto('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const pagesPlaceholderId = adicionarObjeto('');
    const pageIds = [];

    for (const cmds of paginasComandos) {
      const streamStr = cmds.join('\n');
      const contentId = adicionarObjeto(`<< /Length ${streamStr.length} >>\nstream\n${streamStr}\nendstream`);
      const pageId = adicionarObjeto(
        `<< /Type /Page /Parent ${pagesPlaceholderId} 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
      );
      pageIds.push(pageId);
    }

    objetos[pagesPlaceholderId - 1].conteudo = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
    const catalogId = adicionarObjeto(`<< /Type /Catalog /Pages ${pagesPlaceholderId} 0 R >>`);

    const partes = ['%PDF-1.4\n'];
    const offsets = [0];
    let byteOffset = partes[0].length;

    for (const obj of objetos) {
      offsets.push(byteOffset);
      const bloco = `${obj.id} 0 obj\n${obj.conteudo}\nendobj\n`;
      partes.push(bloco);
      byteOffset += bloco.length;
    }

    const xrefStart = byteOffset;
    const xrefLinhas = [`xref\n0 ${objetos.length + 1}\n`, '0000000000 65535 f \n'];
    for (let i = 1; i <= objetos.length; i += 1) {
      xrefLinhas.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }

    const trailer = `trailer\n<< /Size ${objetos.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
    const pdfTexto = partes.join('') + xrefLinhas.join('') + trailer;

    const bytes = new Uint8Array(pdfTexto.length);
    for (let i = 0; i < pdfTexto.length; i += 1) {
      bytes[i] = pdfTexto.charCodeAt(i) & 0xff;
    }
    return bytes;
  }

  function obterPaleta(pretoEBranco) {
    if (pretoEBranco) {
      return {
        headerBg: [1, 1, 1],
        headerBorder: [0.05, 0.05, 0.05],
        headerText: [0.05, 0.05, 0.05],
        headerSub: [0.25, 0.25, 0.25],
        tableHeaderBg: [0.9, 0.9, 0.9],
        tableBorder: [0.35, 0.35, 0.35],
        rowNormal: [1, 1, 1],
        rowLowStock: [0.95, 0.95, 0.95],
        rowNotFound: [0.95, 0.95, 0.95],
        textMain: [0.05, 0.05, 0.05],
        textOk: [0.1, 0.1, 0.1],
        textDanger: [0.05, 0.05, 0.05],
        textWarn: [0.15, 0.15, 0.15],
        totalBg: [0.92, 0.92, 0.92],
        totalBorder: [0.05, 0.05, 0.05],
        totalText: [0.05, 0.05, 0.05]
      };
    }
    return {
      headerBg: [0.06, 0.09, 0.16],
      headerBorder: [0.06, 0.09, 0.16],
      headerText: [1, 1, 1],
      headerSub: [0.98, 0.72, 0.45],
      tableHeaderBg: [0.95, 0.96, 0.98],
      tableBorder: [0.82, 0.85, 0.89],
      rowNormal: [1, 1, 1],
      rowLowStock: [1, 0.94, 0.94],
      rowNotFound: [1, 0.97, 0.91],
      textMain: [0.08, 0.11, 0.16],
      textOk: [0.08, 0.48, 0.25],
      textDanger: [0.8, 0.1, 0.1],
      textWarn: [0.7, 0.33, 0.04],
      totalBg: [1, 0.97, 0.93],
      totalBorder: [0.92, 0.35, 0.05],
      totalText: [0.76, 0.25, 0.04]
    };
  }

  function gerarPdfCupom80mm(orcamento, nomeLoja, paleta) {
    const W = FORMATOS_PAPEL['80mm'].width;
    const M = FORMATOS_PAPEL['80mm'].margin;
    const CW = W - M * 2;
    const alturaExtra = (orcamento.nomeCliente ? 12 : 0) + (orcamento.tipoEntrega ? 12 : 0) + (orcamento.observacao ? 20 : 0);
    const alturaEstimada = Math.max(260, 155 + alturaExtra + orcamento.itens.length * 46);
    const cmds = [];
    let y = alturaEstimada - 18;

    desenharTexto(cmds, M, y, nomeLoja.slice(0, 32), { bold: true, size: 10, color: paleta.textMain });
    y -= 13;
    desenharTexto(cmds, M, y, `ORCAMENTO - Emissao: ${orcamento.dataEmissao}`, { size: 7.5, color: paleta.textWarn });
    y -= 10;
    if (orcamento.nomeCliente) {
      desenharTexto(cmds, M, y, `Cliente: ${orcamento.nomeCliente}`.slice(0, 36), { bold: true, size: 7.5, color: paleta.textMain });
      y -= 10;
    }
    if (orcamento.tipoEntrega) {
      desenharTexto(cmds, M, y, `Entrega: ${orcamento.tipoEntrega}`.slice(0, 36), { size: 7.5, color: paleta.textMain });
      y -= 10;
    }
    desenharLinha(cmds, M, y, W - M, y, paleta.tableBorder);
    y -= 12;

    for (const item of orcamento.itens) {
      const titulo = item.encontrado ? item.nome : `${item.termoBuscado} (produto não encontrado, revise)`;
      const linhas = quebrarTexto(titulo, 35);
      for (const l of linhas) {
        desenharTexto(cmds, M, y, l, { bold: true, size: 7.5, color: item.encontrado ? paleta.textMain : paleta.textWarn });
        y -= 10;
      }
      if (item.encontrado) {
        desenharTexto(
          cmds,
          M,
          y,
          `${item.quantidadePedida} ${item.unidade || 'un'} x ${formatarBRL(item.precoUnitario)} = ${formatarBRL(item.subtotal)}`,
          { size: 7.5, color: paleta.textMain }
        );
        y -= 10;
        if (!item.estoqueSuficiente) {
          desenharTexto(cmds, M, y, `AVISO: ${item.aviso}`, { bold: true, size: 7, color: paleta.textDanger });
          y -= 10;
        }
      }
      desenharLinha(cmds, M, y + 3, W - M, y + 3, [0.85, 0.85, 0.85]);
      y -= 6;
    }

    y -= 4;
    const pag = orcamento.pagamento;
    const temPag = pag && (pag.forma !== 'padrao' || pag.frete > 0);
    const boxH = temPag ? 54 : 26;
    desenharRetangulo(cmds, M, y - boxH, CW, boxH, paleta.totalBg, paleta.totalBorder);
    if (temPag) {
      let cy = y - 12;
      if (pag.frete > 0) {
        desenharTexto(cmds, M + 6, cy, `Subtotal: ${formatarBRL(pag.subtotalProdutos)} | Frete: ${formatarBRL(pag.frete)}`.slice(0, 42), {
          size: 6.8,
          color: paleta.textMain
        });
        cy -= 10;
      }
      desenharTexto(cmds, M + 6, cy, `Pag.: ${pag.descricaoCurta}`.slice(0, 38), {
        size: 7,
        color: paleta.textMain
      });
      cy -= 12;
      desenharTexto(cmds, M + 6, cy, `TOTAL FINAL: ${formatarBRL(pag.totalFinal)}`, {
        bold: true,
        size: 9.5,
        color: paleta.totalText
      });
    } else {
      desenharTexto(cmds, M + 6, y - 16, `TOTAL GERAL: ${formatarBRL(orcamento.totalGeral)}`, {
        bold: true,
        size: 10,
        color: paleta.totalText
      });
    }

    if (orcamento.observacao) {
      y -= boxH + 12;
      desenharTexto(cmds, M, y, `Obs: ${orcamento.observacao}`.slice(0, 42), { size: 7, color: paleta.textMain });
    }

    const bytes = montarDocumentoPdf([cmds], W, alturaEstimada);
    return typeof Blob !== 'undefined' ? new Blob([bytes], { type: 'application/pdf' }) : bytes;
  }

  /**
   * @param {object} orcamento
   * @param {string} nomeLoja
   * @param {{ formato?: 'A4'|'A5'|'A3'|'A2'|'80mm', pretoEBranco?: boolean }} opcoes
   */
  function gerarPdfOrcamento(orcamento, nomeLoja = 'Loja de Material de Construção', opcoes = {}) {
    const formatoKey = FORMATOS_PAPEL[opcoes.formato] ? opcoes.formato : 'A4';
    const pretoEBranco = Boolean(opcoes.pretoEBranco);
    const paleta = obterPaleta(pretoEBranco);

    if (formatoKey === '80mm') {
      return gerarPdfCupom80mm(orcamento, nomeLoja, paleta);
    }

    const fmt = FORMATOS_PAPEL[formatoKey];
    const W = fmt.width;
    const H = fmt.height;
    const M = fmt.margin;
    const CW = W - M * 2;
    // Escala proporcional baseada no A4 (595pt)
    const escala = Math.max(0.76, Math.min(1.55, W / 595.28));

    const colProdX = M + 6 * escala;
    const colQtdX = M + CW * 0.43;
    const colUnitX = M + CW * 0.53;
    const colSubX = M + CW * 0.67;
    const colEstX = M + CW * 0.80;

    const paginas = [];
    let cmds = [];
    let y = H - M;

    function iniciarCabecalho(continuacao = false) {
      const cabH = 54 * escala;
      desenharRetangulo(cmds, M, y - cabH, CW, cabH, paleta.headerBg, paleta.headerBorder);
      desenharTexto(cmds, M + 14 * escala, y - 20 * escala, nomeLoja, {
        bold: true,
        size: 14 * escala,
        color: paleta.headerText
      });
      desenharTexto(
        cmds,
        M + 14 * escala,
        y - 38 * escala,
        continuacao
          ? 'Orçamento de Materiais (continuação)'
          : (orcamento.nomeCliente ? `Cliente / Obra: ${orcamento.nomeCliente}` : 'Orçamento de Materiais de Construção'),
        { size: 9.5 * escala, color: paleta.headerSub }
      );
      desenharTexto(
        cmds,
        M + CW - 125 * escala,
        y - 24 * escala,
        `Emissão: ${orcamento.dataEmissao}`,
        { bold: true, size: 9.5 * escala, color: paleta.headerText }
      );
      y -= cabH + 14 * escala;
    }

    function desenharCabecalhoTabela() {
      const thH = 22 * escala;
      desenharRetangulo(cmds, M, y - thH, CW, thH, paleta.tableHeaderBg, paleta.tableBorder);
      const textY = y - 14 * escala;
      desenharTexto(cmds, colProdX, textY, 'Produto', { bold: true, size: 8.8 * escala, color: paleta.textMain });
      desenharTexto(cmds, colQtdX, textY, 'Qtd.', { bold: true, size: 8.8 * escala, color: paleta.textMain });
      desenharTexto(cmds, colUnitX, textY, 'Preço Unit.', { bold: true, size: 8.8 * escala, color: paleta.textMain });
      desenharTexto(cmds, colSubX, textY, 'Subtotal', { bold: true, size: 8.8 * escala, color: paleta.textMain });
      desenharTexto(cmds, colEstX, textY, 'Estoque / Status', { bold: true, size: 8.8 * escala, color: paleta.textMain });
      y -= thH;
    }

    iniciarCabecalho(false);
    desenharCabecalhoTabela();

    const maxCharsProd = Math.floor((CW * 0.39) / (4.4 * escala));
    const maxCharsStatus = Math.floor((CW * 0.18) / (4.2 * escala));

    for (const item of orcamento.itens) {
      const titulo = item.encontrado
        ? item.nome
        : `${item.termoBuscado} (produto não encontrado, revise)`;

      const linhasNome = quebrarTexto(titulo, Math.max(20, maxCharsProd));
      const statusTexto = item.encontrado
        ? (item.estoqueSuficiente
          ? `Disp.: ${item.estoqueDisponivel} ${item.unidade || ''}`.trim()
          : item.aviso)
        : 'Não encontrado';
      const linhasStatus = quebrarTexto(statusTexto, Math.max(14, maxCharsStatus));

      const qtdLinhas = Math.max(linhasNome.length, linhasStatus.length);
      const lineStep = 11.5 * escala;
      const alturaLinha = Math.max(23 * escala, qtdLinhas * lineStep + 10 * escala);

      if (y - alturaLinha < M + 70 * escala) {
        paginas.push(cmds);
        cmds = [];
        y = H - M;
        iniciarCabecalho(true);
        desenharCabecalhoTabela();
      }

      const fundo = !item.encontrado
        ? paleta.rowNotFound
        : (!item.estoqueSuficiente ? paleta.rowLowStock : paleta.rowNormal);

      desenharRetangulo(cmds, M, y - alturaLinha, CW, alturaLinha, fundo, paleta.tableBorder);

      linhasNome.forEach((linha, idx) => {
        desenharTexto(cmds, colProdX, y - 13 * escala - idx * lineStep, linha, {
          bold: item.encontrado,
          size: 8.4 * escala,
          color: item.encontrado ? paleta.textMain : paleta.textWarn
        });
      });

      const qtdStr = item.encontrado
        ? `${item.quantidadePedida} ${item.unidade || ''}`.trim()
        : String(item.quantidadePedida);
      desenharTexto(cmds, colQtdX, y - 13 * escala, qtdStr, { size: 8.4 * escala, color: paleta.textMain });

      desenharTexto(
        cmds,
        colUnitX,
        y - 13 * escala,
        item.encontrado ? formatarBRL(item.precoUnitario) : '-',
        { size: 8.4 * escala, color: paleta.textMain }
      );

      desenharTexto(
        cmds,
        colSubX,
        y - 13 * escala,
        item.encontrado ? formatarBRL(item.subtotal) : '-',
        { bold: item.encontrado, size: 8.4 * escala, color: paleta.textMain }
      );

      const corStatus = !item.encontrado
        ? paleta.textWarn
        : (!item.estoqueSuficiente ? paleta.textDanger : paleta.textOk);

      linhasStatus.forEach((linha, idx) => {
        desenharTexto(cmds, colEstX, y - 13 * escala - idx * lineStep, linha, {
          bold: !item.estoqueSuficiente,
          size: 7.8 * escala,
          color: corStatus
        });
      });

      y -= alturaLinha;
    }

    y -= 14 * escala;
    const pag = orcamento.pagamento;
    const temAjuste = pag && pag.tipoAjuste !== 'nenhum';
    const temFrete = pag && pag.frete > 0;
    const temPag = pag && (pag.forma !== 'padrao' || temFrete);
    const boxTotalH = (temAjuste || temPag ? 60 : 40) * escala;
    if (y - boxTotalH < M) {
      paginas.push(cmds);
      cmds = [];
      y = H - M - 10;
    }

    const totalExibido = pag ? pag.totalFinal : orcamento.totalGeral;

    desenharRetangulo(cmds, M, y - boxTotalH, CW, boxTotalH, paleta.totalBg, paleta.totalBorder);
    if (temPag) {
      desenharTexto(
        cmds,
        M + 12 * escala,
        y - 18 * escala,
        `Pagamento: ${pag.descricaoCurta}`,
        { bold: true, size: 9 * escala, color: paleta.textMain }
      );
      const partesDetalhe = [`Subtotal itens: ${formatarBRL(pag.subtotalProdutos)}`];
      if (temFrete) partesDetalhe.push(`Frete: ${formatarBRL(pag.frete)}`);
      if (temAjuste) {
        partesDetalhe.push(`${pag.tipoAjuste === 'desconto' ? 'Desconto' : 'Acréscimo'}: ${pag.tipoAjuste === 'desconto' ? '-' : '+'}${formatarBRL(pag.valorAjuste)}`);
      }
      desenharTexto(cmds, M + 12 * escala, y - 34 * escala, partesDetalhe.join(' | '), {
        size: 8.2 * escala,
        color: paleta.textMain
      });
      desenharTexto(
        cmds,
        M + 12 * escala,
        y - 48 * escala,
        `Emitido em ${orcamento.dataEmissao} • Sujeito à disponibilidade de estoque.`,
        { size: 7.5 * escala, color: paleta.textWarn }
      );
      desenharTexto(cmds, M + CW - 155 * escala, y - 20 * escala, 'TOTAL FINAL:', {
        bold: true,
        size: 9.2 * escala,
        color: paleta.textMain
      });
      desenharTexto(cmds, M + CW - 155 * escala, y - 40 * escala, formatarBRL(totalExibido), {
        bold: true,
        size: 14 * escala,
        color: paleta.totalText
      });
    } else {
      desenharTexto(
        cmds,
        M + 12 * escala,
        y - 24 * escala,
        `Orçamento gerado em ${orcamento.dataEmissao} • Sujeito à disponibilidade de estoque.`,
        { size: 8.5 * escala, color: paleta.textMain }
      );
      desenharTexto(cmds, M + CW - 155 * escala, y - 16 * escala, 'TOTAL GERAL:', {
        bold: true,
        size: 9.2 * escala,
        color: paleta.textMain
      });
      desenharTexto(cmds, M + CW - 155 * escala, y - 32 * escala, formatarBRL(totalExibido), {
        bold: true,
        size: 13.5 * escala,
        color: paleta.totalText
      });
    }

    if (orcamento.tipoEntrega || orcamento.observacao) {
      y -= boxTotalH + 14 * escala;
      if (y < M + 20 * escala) {
        paginas.push(cmds);
        cmds = [];
        y = H - M - 10;
      }
      const linhaRodape = [
        orcamento.tipoEntrega ? `Entrega: ${orcamento.tipoEntrega}` : '',
        orcamento.observacao ? `Obs.: ${orcamento.observacao}` : ''
      ].filter(Boolean).join('  |  ');
      desenharTexto(cmds, M + 4 * escala, y, linhaRodape, { size: 8.5 * escala, color: paleta.textMain });
    }

    paginas.push(cmds);
    const bytes = montarDocumentoPdf(paginas, W, H);
    return typeof Blob !== 'undefined' ? new Blob([bytes], { type: 'application/pdf' }) : bytes;
  }

  globalScope.gerarPdfOrcamento = gerarPdfOrcamento;
  globalScope.FORMATOS_PAPEL_PDF = FORMATOS_PAPEL;
})(typeof window !== 'undefined' ? window : globalThis);
