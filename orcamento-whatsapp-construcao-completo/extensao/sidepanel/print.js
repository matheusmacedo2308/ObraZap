function escaparHtml(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatarBRL(valor) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(Number(valor || 0));
}

function atualizarEstiloPagina(formato) {
  const styleEl = document.getElementById('dynamicPageStyle');
  const mapaTamanho = {
    A4: 'A4 portrait',
    A5: 'A5 portrait',
    A3: 'A3 portrait',
    A2: 'A2 portrait',
    '80mm': '80mm auto'
  };
  const margem = formato === '80mm' ? '4mm' : '10mm';
  styleEl.textContent = `@page { size: ${mapaTamanho[formato] || 'A4 portrait'}; margin: ${margem}; }`;
}

function renderizarFolha(job) {
  const folha = document.getElementById('folha');
  const info = document.getElementById('infoFormato');
  const { orcamento, nomeLoja, formato, pretoEBranco } = job;

  folha.className = `sheet size-${formato}${pretoEBranco ? ' bw' : ''}`;
  info.textContent = `Formato: ${formato} • Modo: ${pretoEBranco ? 'Preto e Branco (P&B)' : 'Colorido'}`;
  atualizarEstiloPagina(formato);

  const linhasHtml = orcamento.itens.map((item) => {
    if (!item.encontrado) {
      return `
        <tr>
          <td><span class="not-found">produto não encontrado, revise</span><br><small>${escaparHtml(item.textoOriginal)}</small></td>
          <td class="num">${escaparHtml(item.quantidadePedida)}</td>
          <td class="num">—</td>
          <td class="num">—</td>
          <td>—</td>
        </tr>
      `;
    }
    const status = item.estoqueSuficiente
      ? `${escaparHtml(item.estoqueDisponivel)} ${escaparHtml(item.unidade || 'un')}`
      : `<span class="warn">${escaparHtml(item.aviso)}</span>`;
    return `
      <tr>
        <td><strong>${escaparHtml(item.nome)}</strong></td>
        <td class="num">${escaparHtml(item.quantidadePedida)} ${escaparHtml(item.unidade || '')}</td>
        <td class="num">${escaparHtml(formatarBRL(item.precoUnitario))}</td>
        <td class="num"><strong>${escaparHtml(formatarBRL(item.subtotal))}</strong></td>
        <td>${status}</td>
      </tr>
    `;
  }).join('');

  const pag = orcamento.pagamento;
  const totalExibido = pag ? pag.totalFinal : orcamento.totalGeral;
  const temFrete = pag && pag.frete > 0;
  const detalhesPagamentoHtml = pag && (pag.forma !== 'padrao' || temFrete)
    ? `
      <div style="margin-bottom:10px;padding:10px 14px;border:1px solid #cbd5e1;border-radius:6px;font-size:0.9em;">
        <div><strong>Condição de Pagamento:</strong> ${escaparHtml(pag.descricaoCurta)}</div>
        <div style="margin-top:4px;">Subtotal dos itens: ${escaparHtml(formatarBRL(pag.subtotalProdutos))}${temFrete ? ` | Frete: ${escaparHtml(formatarBRL(pag.frete))}` : ''}${pag.tipoAjuste !== 'nenhum' ? ` | ${pag.tipoAjuste === 'desconto' ? 'Desconto' : 'Acréscimo'}: ${pag.tipoAjuste === 'desconto' ? '-' : '+'}${escaparHtml(formatarBRL(pag.valorAjuste))}` : ''}</div>
      </div>
    `
    : '';

  const entregaObsHtml = (orcamento.tipoEntrega || orcamento.observacao)
    ? `
      <div style="margin-top:10px;padding:8px 12px;border:1px solid #cbd5e1;border-radius:6px;font-size:0.88em;">
        ${orcamento.tipoEntrega ? `<div><strong>Entrega:</strong> ${escaparHtml(orcamento.tipoEntrega)}</div>` : ''}
        ${orcamento.observacao ? `<div style="margin-top:3px;"><strong>Observação:</strong> ${escaparHtml(orcamento.observacao)}</div>` : ''}
      </div>
    `
    : '';

  folha.innerHTML = `
    <header class="doc-header">
      <div>
        <h1>${escaparHtml(nomeLoja)}</h1>
        <p>${orcamento.nomeCliente ? `Cliente / Obra: ${escaparHtml(orcamento.nomeCliente)}` : 'Orçamento de Materiais de Construção'}</p>
      </div>
      <div class="doc-date">Emissão: ${escaparHtml(orcamento.dataEmissao)}</div>
    </header>
    <table>
      <thead>
        <tr>
          <th>Produto</th>
          <th class="num">Qtd.</th>
          <th class="num">Unit.</th>
          <th class="num">Subtotal</th>
          <th>Estoque</th>
        </tr>
      </thead>
      <tbody>${linhasHtml}</tbody>
    </table>
    ${detalhesPagamentoHtml}
    <div class="total-box">
      <span>${pag && pag.forma !== 'padrao' ? 'TOTAL FINAL' : 'TOTAL GERAL'}</span>
      <span>${escaparHtml(formatarBRL(totalExibido))}</span>
    </div>
    ${entregaObsHtml}
  `;
}

document.addEventListener('DOMContentLoaded', () => {
  const selFormato = document.getElementById('selFormato');
  const selCor = document.getElementById('selCor');
  const btnImprimir = document.getElementById('btnImprimirAgora');
  const btnFechar = document.getElementById('btnFechar');

  chrome.storage.local.get(['ultimoPrintJob'], (res) => {
    const job = res.ultimoPrintJob;
    if (!job || !job.orcamento) {
      document.getElementById('folha').innerHTML = '<p>Nenhum orçamento selecionado para impressão.</p>';
      return;
    }

    selFormato.value = job.formato || 'A4';
    selCor.value = job.pretoEBranco ? 'bw' : 'color';
    renderizarFolha(job);

    selFormato.addEventListener('change', () => {
      job.formato = selFormato.value;
      renderizarFolha(job);
    });
    selCor.addEventListener('change', () => {
      job.pretoEBranco = selCor.value === 'bw';
      renderizarFolha(job);
    });

    btnImprimir.addEventListener('click', () => window.print());
    btnFechar.addEventListener('click', () => window.close());

    // Abre automaticamente a janela do sistema para selecionar a impressora conectada
    setTimeout(() => window.print(), 250);
  });
});
