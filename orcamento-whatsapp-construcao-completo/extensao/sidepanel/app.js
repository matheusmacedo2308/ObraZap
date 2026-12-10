const DEFAULT_CONFIG = {
  backendUrl: 'http://localhost:3001',
  tokenLoja: '',
  nomeLoja: 'Casa & Obra Materiais de Construção',
  modoOperacao: 'auto', // 'auto' | 'servidor' | 'offline'
  descPix: 5,
  descDinheiro: 5,
  descDebito: 0,
  descCreditoAvista: 0,
  maxParcelas: 10,
  parcelasSemJuros: 3,
  jurosParcelado: 0
};

const PEDIDO_EXEMPLO = '200 blocos, 20 sacos de cimento, 5 barras de ferro 10mm e 2 joelho 1/2 com rosca';

let configAtual = { ...DEFAULT_CONFIG };
let apelidosBalcao = {};
let historicoOrcamentos = [];
let orcamentoAtual = null;
let orcamentoIdAtual = null;

const el = {
  statusConexao: document.getElementById('statusConexao'),
  btnToggleHistorico: document.getElementById('btnToggleHistorico'),
  badgeHistoricoCount: document.getElementById('badgeHistoricoCount'),
  painelHistorico: document.getElementById('painelHistorico'),
  btnLimparHistorico: document.getElementById('btnLimparHistorico'),
  btnFecharHistorico: document.getElementById('btnFecharHistorico'),
  listaHistorico: document.getElementById('listaHistorico'),
  btnToggleConfig: document.getElementById('btnToggleConfig'),
  painelConfig: document.getElementById('painelConfig'),
  selectModoOperacao: document.getElementById('selectModoOperacao'),
  inputNomeLoja: document.getElementById('inputNomeLoja'),
  inputBackendUrl: document.getElementById('inputBackendUrl'),
  inputTokenLoja: document.getElementById('inputTokenLoja'),
  inputDescPix: document.getElementById('inputDescPix'),
  inputDescDinheiro: document.getElementById('inputDescDinheiro'),
  inputDescDebito: document.getElementById('inputDescDebito'),
  inputDescCreditoAvista: document.getElementById('inputDescCreditoAvista'),
  inputMaxParcelas: document.getElementById('inputMaxParcelas'),
  inputParcelasSemJuros: document.getElementById('inputParcelasSemJuros'),
  inputJurosParcelado: document.getElementById('inputJurosParcelado'),
  btnSalvarConfig: document.getElementById('btnSalvarConfig'),
  btnLimparMemoria: document.getElementById('btnLimparMemoria'),
  btnFecharConfig: document.getElementById('btnFecharConfig'),
  btnCapturarWhatsApp: document.getElementById('btnCapturarWhatsApp'),
  btnEnviarMidia: document.getElementById('btnEnviarMidia'),
  inputMidiaArquivo: document.getElementById('inputMidiaArquivo'),
  btnPreencherExemplo: document.getElementById('btnPreencherExemplo'),
  textoPedido: document.getElementById('textoPedido'),
  btnGerar: document.getElementById('btnGerar'),
  erroMensagem: document.getElementById('erroMensagem'),
  secaoResultado: document.getElementById('secaoResultado'),
  textoEmissao: document.getElementById('textoEmissao'),
  badgeModo: document.getElementById('badgeModo'),
  alertaGeral: document.getElementById('alertaGeral'),
  resumoEntregaTag: document.getElementById('resumoEntregaTag'),
  inputNomeCliente: document.getElementById('inputNomeCliente'),
  inputValorFrete: document.getElementById('inputValorFrete'),
  selectTipoEntrega: document.getElementById('selectTipoEntrega'),
  inputObservacao: document.getElementById('inputObservacao'),
  tabelaItens: document.getElementById('tabelaItens'),
  boxSugestoes: document.getElementById('boxSugestoes'),
  listaSugestoes: document.getElementById('listaSugestoes'),
  payPills: document.getElementById('payPills'),
  selectFormaPagamento: document.getElementById('selectFormaPagamento'),
  grupoDescontoPercentual: document.getElementById('grupoDescontoPercentual'),
  labelPercentualAjuste: document.getElementById('labelPercentualAjuste'),
  inputPercentualAjuste: document.getElementById('inputPercentualAjuste'),
  grupoParcelas: document.getElementById('grupoParcelas'),
  selectParcelas: document.getElementById('selectParcelas'),
  valorSubtotalProdutos: document.getElementById('valorSubtotalProdutos'),
  linhaFrete: document.getElementById('linhaFrete'),
  valorFreteResumo: document.getElementById('valorFreteResumo'),
  linhaAjustePagamento: document.getElementById('linhaAjustePagamento'),
  textoAjustePagamento: document.getElementById('textoAjustePagamento'),
  valorAjustePagamento: document.getElementById('valorAjustePagamento'),
  textoParcelamentoResumo: document.getElementById('textoParcelamentoResumo'),
  valorTotalGeral: document.getElementById('valorTotalGeral'),
  resumoImpressaoTag: document.getElementById('resumoImpressaoTag'),
  selectFormatoPapel: document.getElementById('selectFormatoPapel'),
  selectModoCor: document.getElementById('selectModoCor'),
  btnCopiarWhatsApp: document.getElementById('btnCopiarWhatsApp'),
  btnBaixarPdf: document.getElementById('btnBaixarPdf'),
  btnImprimir: document.getElementById('btnImprimir'),
  btnLimpar: document.getElementById('btnLimpar'),
  toast: document.getElementById('toast')
};

const btnHtmlOriginal = {
  gerar: el.btnGerar.innerHTML,
  midia: el.btnEnviarMidia.innerHTML,
  capturar: el.btnCapturarWhatsApp.innerHTML
};

function arredondar(valor) {
  return Math.round((Number(valor || 0) + Number.EPSILON) * 100) / 100;
}

function formatarBRL(valor) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(Number(valor || 0));
}

function numSeguro(val, fallback, min = 0, max = 100) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function mostrarToast(mensagem) {
  el.toast.textContent = mensagem;
  el.toast.classList.remove('oculto');
  clearTimeout(mostrarToast.timer);
  mostrarToast.timer = setTimeout(() => {
    el.toast.classList.add('oculto');
  }, 2600);
}

function mostrarErro(mensagem) {
  if (!mensagem) {
    el.erroMensagem.textContent = '';
    el.erroMensagem.classList.add('oculto');
    return;
  }
  el.erroMensagem.textContent = mensagem;
  el.erroMensagem.classList.remove('oculto');
}

function obterHeadersBackend() {
  const headers = { 'Content-Type': 'application/json' };
  if (configAtual.tokenLoja) {
    headers['X-Loja-Token'] = configAtual.tokenLoja;
  }
  return headers;
}

async function lerJsonSeguro(resp) {
  const texto = await resp.text();
  try {
    return JSON.parse(texto);
  } catch {
    if (texto.trim().startsWith('<')) {
      throw new Error(
        `O endereço ${configAtual.backendUrl} retornou uma página HTML em vez da API. Verifique se o backend Node.js atualizado está rodando nessa porta.`
      );
    }
    throw new Error(`Resposta inesperada do servidor (HTTP ${resp.status}).`);
  }
}

function normalizarChaveMemoria(termo) {
  return String(termo || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9./\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function carregarApelidosBalcao() {
  return new Promise((resolve) => {
    if (!chrome?.storage?.local) {
      resolve({});
      return;
    }
    chrome.storage.local.get(['apelidosBalcao'], (res) => {
      resolve(res.apelidosBalcao || {});
    });
  });
}

async function registrarAprendizadoBalcao(termoBuscado, alt) {
  const chave = normalizarChaveMemoria(termoBuscado);
  if (!chave || !alt?.nome) return;

  apelidosBalcao[chave] = {
    produtoId: alt.id ?? null,
    produtoNome: alt.nome
  };

  if (chrome?.storage?.local) {
    chrome.storage.local.set({ apelidosBalcao });
  }

  if (configAtual.modoOperacao !== 'offline') {
    try {
      await fetch(`${configAtual.backendUrl}/aprender-sinonimo`, {
        method: 'POST',
        headers: obterHeadersBackend(),
        body: JSON.stringify({
          termoBuscado,
          produtoId: alt.id ?? null,
          produtoNome: alt.nome
        }),
        signal: AbortSignal.timeout(3000)
      });
    } catch {
      // Silencioso caso esteja em demo offline
    }
  }
}

function carregarConfig() {
  return new Promise((resolve) => {
    if (!chrome?.storage?.local) {
      resolve({ ...DEFAULT_CONFIG });
      return;
    }
    const chaves = [
      'backendUrl', 'tokenLoja', 'nomeLoja', 'modoOperacao', 'formatoPapel', 'modoCor',
      'descPix', 'descDinheiro', 'descDebito', 'descCreditoAvista',
      'maxParcelas', 'parcelasSemJuros', 'jurosParcelado'
    ];
    chrome.storage.local.get(chaves, (res) => {
      resolve({
        backendUrl: (res.backendUrl || DEFAULT_CONFIG.backendUrl).replace(/\/$/, ''),
        tokenLoja: res.tokenLoja || '',
        nomeLoja: res.nomeLoja || DEFAULT_CONFIG.nomeLoja,
        modoOperacao: res.modoOperacao || DEFAULT_CONFIG.modoOperacao,
        formatoPapel: res.formatoPapel || 'A4',
        modoCor: res.modoCor || 'color',
        descPix: numSeguro(res.descPix, DEFAULT_CONFIG.descPix, 0, 100),
        descDinheiro: numSeguro(res.descDinheiro, DEFAULT_CONFIG.descDinheiro, 0, 100),
        descDebito: numSeguro(res.descDebito, DEFAULT_CONFIG.descDebito, 0, 100),
        descCreditoAvista: numSeguro(res.descCreditoAvista, DEFAULT_CONFIG.descCreditoAvista, 0, 100),
        maxParcelas: Math.round(numSeguro(res.maxParcelas, DEFAULT_CONFIG.maxParcelas, 1, 24)),
        parcelasSemJuros: Math.round(numSeguro(res.parcelasSemJuros, DEFAULT_CONFIG.parcelasSemJuros, 1, 24)),
        jurosParcelado: numSeguro(res.jurosParcelado, DEFAULT_CONFIG.jurosParcelado, 0, 100)
      });
    });
  });
}

function salvarConfig(novaConfig) {
  return new Promise((resolve) => {
    configAtual = {
      ...configAtual,
      backendUrl: (novaConfig.backendUrl || DEFAULT_CONFIG.backendUrl).replace(/\/$/, ''),
      tokenLoja: (novaConfig.tokenLoja || '').trim(),
      nomeLoja: novaConfig.nomeLoja || DEFAULT_CONFIG.nomeLoja,
      modoOperacao: novaConfig.modoOperacao || DEFAULT_CONFIG.modoOperacao,
      descPix: numSeguro(novaConfig.descPix, DEFAULT_CONFIG.descPix, 0, 100),
      descDinheiro: numSeguro(novaConfig.descDinheiro, DEFAULT_CONFIG.descDinheiro, 0, 100),
      descDebito: numSeguro(novaConfig.descDebito, DEFAULT_CONFIG.descDebito, 0, 100),
      descCreditoAvista: numSeguro(novaConfig.descCreditoAvista, DEFAULT_CONFIG.descCreditoAvista, 0, 100),
      maxParcelas: Math.round(numSeguro(novaConfig.maxParcelas, DEFAULT_CONFIG.maxParcelas, 1, 24)),
      parcelasSemJuros: Math.round(numSeguro(novaConfig.parcelasSemJuros, DEFAULT_CONFIG.parcelasSemJuros, 1, 24)),
      jurosParcelado: numSeguro(novaConfig.jurosParcelado, DEFAULT_CONFIG.jurosParcelado, 0, 100)
    };
    if (!chrome?.storage?.local) {
      resolve();
      return;
    }
    chrome.storage.local.set(configAtual, resolve);
  });
}

function preencherInputsConfig() {
  el.inputBackendUrl.value = configAtual.backendUrl;
  el.inputTokenLoja.value = configAtual.tokenLoja;
  el.inputNomeLoja.value = configAtual.nomeLoja;
  el.selectModoOperacao.value = configAtual.modoOperacao;
  el.inputDescPix.value = configAtual.descPix;
  el.inputDescDinheiro.value = configAtual.descDinheiro;
  el.inputDescDebito.value = configAtual.descDebito;
  el.inputDescCreditoAvista.value = configAtual.descCreditoAvista;
  el.inputMaxParcelas.value = configAtual.maxParcelas;
  el.inputParcelasSemJuros.value = configAtual.parcelasSemJuros;
  el.inputJurosParcelado.value = configAtual.jurosParcelado;
}

async function verificarServidor() {
  if (configAtual.modoOperacao === 'offline') {
    el.statusConexao.textContent = '● Modo Demo Offline (Sem servidor)';
    el.statusConexao.className = 'status-pill status-demo';
    return;
  }

  el.statusConexao.textContent = 'Verificando servidor...';
  el.statusConexao.className = 'status-pill status-verificando';

  try {
    const resp = await fetch(`${configAtual.backendUrl}/health`, {
      method: 'GET',
      headers: obterHeadersBackend(),
      signal: AbortSignal.timeout(2500)
    });
    if (resp.status === 401 || resp.status === 403) {
      el.statusConexao.textContent = '● Licença inválida/obrigatória (veja ⚙️)';
      el.statusConexao.className = 'status-pill status-offline';
      return;
    }
    if (!resp.ok) throw new Error('Status inválido');
    const data = await resp.json();
    const modoTexto = data.modo === 'mock' ? 'Servidor (Teste)' : `SaaS: ${data.saas}`;
    el.statusConexao.textContent = `● Online • ${modoTexto}`;
    el.statusConexao.className = 'status-pill status-online';
  } catch {
    if (configAtual.modoOperacao === 'auto') {
      el.statusConexao.textContent = '● Demo Offline (Pronto sem Node.js)';
      el.statusConexao.className = 'status-pill status-demo';
    } else {
      el.statusConexao.textContent = '● Servidor da loja offline';
      el.statusConexao.className = 'status-pill status-offline';
    }
  }
}

function obterFreteAtual() {
  const v = Number(el.inputValorFrete.value);
  return Number.isFinite(v) && v > 0 ? arredondar(v) : 0;
}

function popularOpcoesParcelas() {
  const subtotal = orcamentoAtual ? orcamentoAtual.totalGeral : 0;
  const base = arredondar(subtotal + obterFreteAtual());
  const parcelaAtual = Number(el.selectParcelas.value) || 1;
  const maxP = Math.max(1, configAtual.maxParcelas);

  el.selectParcelas.innerHTML = '';
  for (let p = 1; p <= maxP; p += 1) {
    const opt = document.createElement('option');
    opt.value = String(p);
    let totalP = base;
    let info = '';

    if (p === 1) {
      const desc = configAtual.descCreditoAvista;
      totalP = arredondar(subtotal * (1 - desc / 100) + obterFreteAtual());
      info = desc > 0 ? `(-${desc}%)` : '(à vista)';
    } else if (p <= configAtual.parcelasSemJuros) {
      info = 'sem juros';
    } else if (configAtual.jurosParcelado > 0) {
      totalP = arredondar(base * (1 + configAtual.jurosParcelado / 100));
      info = `(+${configAtual.jurosParcelado}%)`;
    } else {
      info = 'sem juros';
    }

    const vParcela = arredondar(totalP / p);
    opt.textContent = base > 0
      ? `${p}x de ${formatarBRL(vParcela)} ${info}`
      : `${p}x ${info}`;
    el.selectParcelas.appendChild(opt);
  }

  el.selectParcelas.value = String(Math.min(parcelaAtual, maxP));
}

function sincronizarPayPills(forma) {
  if (!el.payPills) return;
  const botoes = el.payPills.querySelectorAll('.pay-pill');
  botoes.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.forma === forma);
  });
}

function atualizarTagsResumoAcordeoes() {
  if (el.resumoEntregaTag) {
    const cli = el.inputNomeCliente.value.trim();
    const frete = obterFreteAtual();
    const ent = el.selectTipoEntrega.value;
    const partes = [];
    if (cli) partes.push(cli.slice(0, 14));
    if (frete > 0) partes.push(`Frete ${formatarBRL(frete)}`);
    if (ent && partes.length < 2) partes.push(ent);
    el.resumoEntregaTag.textContent = partes.length > 0 ? partes.join(' • ') : 'Opcional';
  }
  if (el.resumoImpressaoTag) {
    const fmt = el.selectFormatoPapel.value || 'A4';
    const cor = el.selectModoCor.value === 'bw' ? 'P&B' : 'Colorido';
    el.resumoImpressaoTag.textContent = `${fmt} • ${cor}`;
  }
}

function aplicarPadraoDaFormaSelecionada() {
  const forma = el.selectFormaPagamento.value;
  sincronizarPayPills(forma);

  if (forma === 'padrao') {
    el.grupoDescontoPercentual.classList.add('oculto');
    el.grupoParcelas.classList.add('oculto');
    el.inputPercentualAjuste.value = '0';
  } else if (forma === 'pix') {
    el.grupoDescontoPercentual.classList.remove('oculto');
    el.grupoParcelas.classList.add('oculto');
    el.labelPercentualAjuste.textContent = 'Desconto PIX (%)';
    el.inputPercentualAjuste.value = String(configAtual.descPix);
  } else if (forma === 'dinheiro') {
    el.grupoDescontoPercentual.classList.remove('oculto');
    el.grupoParcelas.classList.add('oculto');
    el.labelPercentualAjuste.textContent = 'Desconto Dinheiro (%)';
    el.inputPercentualAjuste.value = String(configAtual.descDinheiro);
  } else if (forma === 'debito') {
    el.grupoDescontoPercentual.classList.remove('oculto');
    el.grupoParcelas.classList.add('oculto');
    el.labelPercentualAjuste.textContent = 'Desconto Débito (%)';
    el.inputPercentualAjuste.value = String(configAtual.descDebito);
  } else if (forma === 'credito') {
    el.grupoDescontoPercentual.classList.remove('oculto');
    el.grupoParcelas.classList.remove('oculto');
    popularOpcoesParcelas();
    atualizarPercentualPadraoParcela();
  }

  atualizarResumoPagamento();
}

function atualizarPercentualPadraoParcela() {
  const p = Number(el.selectParcelas.value) || 1;
  if (p === 1) {
    el.labelPercentualAjuste.textContent = 'Desconto 1x (%)';
    el.inputPercentualAjuste.value = String(configAtual.descCreditoAvista);
  } else if (p <= configAtual.parcelasSemJuros) {
    el.labelPercentualAjuste.textContent = 'Desconto (%)';
    el.inputPercentualAjuste.value = '0';
  } else {
    el.labelPercentualAjuste.textContent = 'Acréscimo (%)';
    el.inputPercentualAjuste.value = String(configAtual.jurosParcelado);
  }
}

function calcularPagamentoAtual(subtotalProdutos) {
  const forma = el.selectFormaPagamento.value || 'padrao';
  const percentual = numSeguro(el.inputPercentualAjuste.value, 0, 0, 100);
  const parcelas = forma === 'credito' ? (Number(el.selectParcelas.value) || 1) : 1;
  const frete = obterFreteAtual();
  const baseComFrete = arredondar(subtotalProdutos + frete);

  let tipoAjuste = 'nenhum';
  let valorAjuste = 0;
  let totalFinal = baseComFrete;

  // Desconto incide sobre os itens; acréscimo de parcelamento incide sobre (itens + frete)
  if (forma === 'credito' && parcelas > configAtual.parcelasSemJuros) {
    if (percentual > 0) {
      tipoAjuste = 'acrescimo';
      valorAjuste = arredondar(baseComFrete * (percentual / 100));
      totalFinal = arredondar(baseComFrete + valorAjuste);
    }
  } else if (forma !== 'padrao' && percentual > 0) {
    tipoAjuste = 'desconto';
    valorAjuste = arredondar(subtotalProdutos * (percentual / 100));
    totalFinal = arredondar(Math.max(0, subtotalProdutos - valorAjuste) + frete);
  }

  const valorParcela = arredondar(totalFinal / parcelas);

  const nomesForma = {
    padrao: 'Preço de Tabela',
    pix: 'PIX',
    dinheiro: 'Dinheiro',
    debito: 'Cartão de Débito',
    credito: 'Cartão de Crédito'
  };

  let descricaoCurta = nomesForma[forma] || 'Preço de Tabela';
  if (forma === 'credito') {
    if (parcelas === 1) {
      descricaoCurta = percentual > 0
        ? `Cartão de Crédito à vista (${percentual}% de desconto)`
        : 'Cartão de Crédito 1x';
    } else {
      const sufixoJuros = tipoAjuste === 'acrescimo'
        ? `c/ acréscimo de ${percentual}%`
        : 'sem juros';
      descricaoCurta = `Cartão de Crédito ${parcelas}x de ${formatarBRL(valorParcela)} (${sufixoJuros})`;
    }
  } else if (tipoAjuste === 'desconto') {
    descricaoCurta = `${nomesForma[forma]} (${percentual}% de desconto)`;
  }

  return {
    forma,
    nomeForma: nomesForma[forma],
    subtotalProdutos: arredondar(subtotalProdutos),
    frete,
    tipoAjuste,
    percentual,
    valorAjuste,
    totalFinal,
    parcelas,
    valorParcela,
    semJuros: tipoAjuste !== 'acrescimo',
    descricaoCurta
  };
}

function atualizarResumoPagamento() {
  if (!orcamentoAtual) return;
  const pag = calcularPagamentoAtual(orcamentoAtual.totalGeral);

  el.valorSubtotalProdutos.textContent = formatarBRL(pag.subtotalProdutos);

  if (pag.frete > 0) {
    el.linhaFrete.classList.remove('oculto');
    el.valorFreteResumo.textContent = `+ ${formatarBRL(pag.frete)}`;
  } else {
    el.linhaFrete.classList.add('oculto');
  }

  if (pag.tipoAjuste === 'desconto') {
    el.linhaAjustePagamento.className = 'adjustment-line desconto';
    el.textoAjustePagamento.textContent = `Desconto ${pag.nomeForma} (${pag.percentual}%)`;
    el.valorAjustePagamento.textContent = `- ${formatarBRL(pag.valorAjuste)}`;
  } else if (pag.tipoAjuste === 'acrescimo') {
    el.linhaAjustePagamento.className = 'adjustment-line acrescimo';
    el.textoAjustePagamento.textContent = `Acréscimo Parcelado (${pag.percentual}%)`;
    el.valorAjustePagamento.textContent = `+ ${formatarBRL(pag.valorAjuste)}`;
  } else {
    el.linhaAjustePagamento.className = 'adjustment-line oculto';
  }

  if (pag.forma === 'credito' && pag.parcelas > 1) {
    el.textoParcelamentoResumo.textContent = `${pag.parcelas}x de ${formatarBRL(pag.valorParcela)} ${pag.semJuros ? 'sem juros' : ''}`.trim();
    el.textoParcelamentoResumo.classList.remove('oculto');
  } else if (pag.forma !== 'padrao') {
    el.textoParcelamentoResumo.textContent = pag.descricaoCurta;
    el.textoParcelamentoResumo.classList.remove('oculto');
  } else {
    el.textoParcelamentoResumo.classList.add('oculto');
  }

  el.valorTotalGeral.textContent = formatarBRL(pag.totalFinal);
}

function recalcularTotaisOrcamento() {
  if (!orcamentoAtual) return;
  const confirmados = orcamentoAtual.itens.filter((i) => i.encontrado && !i.aguardandoEscolha);
  orcamentoAtual.totalGeral = arredondar(confirmados.reduce((acc, i) => acc + i.subtotal, 0));
  orcamentoAtual.resumo.possuiEstoqueInsuficiente = confirmados.some((i) => !i.estoqueSuficiente);
  orcamentoAtual.resumo.totalAguardandoEscolha = orcamentoAtual.itens.filter((i) => i.aguardandoEscolha).length;
}

function prepararItensParaEscolha(dados) {
  for (const item of dados.itens) {
    if (item.encontrado && Array.isArray(item.alternativas) && item.alternativas.length > 1) {
      item.aguardandoEscolha = true;
    } else {
      item.aguardandoEscolha = false;
    }
  }
  orcamentoAtual = dados;
  recalcularTotaisOrcamento();
}

function trocarAlternativaItem(indiceItem, indiceAltStr) {
  if (!orcamentoAtual) return;
  const item = orcamentoAtual.itens[indiceItem];
  if (!item) return;

  if (indiceAltStr === '') {
    item.aguardandoEscolha = true;
    recalcularTotaisOrcamento();
    renderizarOrcamento(orcamentoAtual);
    return;
  }

  const alt = item?.alternativas?.[Number(indiceAltStr)];
  if (!alt) return;

  item.aguardandoEscolha = false;
  item.id = alt.id;
  item.nome = alt.nome;
  item.unidade = alt.unidade;
  item.precoUnitario = alt.precoUnitario;
  item.subtotal = arredondar(alt.precoUnitario * item.quantidadePedida);
  item.estoqueDisponivel = alt.estoqueDisponivel;
  item.estoqueSuficiente = alt.estoqueDisponivel >= item.quantidadePedida;
  item.aviso = item.estoqueSuficiente ? null : `estoque insuficiente: só tem ${alt.estoqueDisponivel}`;

  registrarAprendizadoBalcao(item.termoBuscado, alt);
  mostrarToast(`Preferência salva para "${item.termoBuscado}"!`);

  recalcularTotaisOrcamento();
  renderizarOrcamento(orcamentoAtual);
}

function verificarEscolhasPendentesAntesDeEnviar() {
  if (!orcamentoAtual) return false;
  const pendente = orcamentoAtual.itens.findIndex((i) => i.aguardandoEscolha);
  if (pendente === -1) return true;

  mostrarErro('Há itens com mais de uma opção encontrada (ex: marcas ou tipos). Escolha qual produto deseja antes de enviar ao cliente.');
  const seletor = el.tabelaItens.querySelector(`select[data-item-idx="${pendente}"]`);
  if (seletor) {
    seletor.focus();
    seletor.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  return false;
}

function criarCelulaTexto(texto, className = '') {
  const td = document.createElement('td');
  if (className) td.className = className;
  td.textContent = texto;
  return td;
}

function renderizarOrcamento(dados) {
  orcamentoAtual = dados;
  el.secaoResultado.classList.remove('oculto');
  el.textoEmissao.textContent = `Emitido em ${dados.dataEmissao}`;

  if (dados.modo === 'demo-offline') {
    el.badgeModo.textContent = 'Demo Offline';
  } else if (dados.modo === 'mock') {
    el.badgeModo.textContent = 'Servidor Mock';
  } else {
    el.badgeModo.textContent = 'SaaS Real';
  }

  const avisosResumo = [];
  if (dados.resumo?.totalAguardandoEscolha > 0) {
    avisosResumo.push(`${dados.resumo.totalAguardandoEscolha} item(ns) com várias opções — escolha qual produto antes de enviar`);
  }
  if (dados.resumo?.totalNaoEncontrados > 0) {
    avisosResumo.push(`${dados.resumo.totalNaoEncontrados} produto(s) não encontrado(s)`);
  }
  if (dados.resumo?.possuiEstoqueInsuficiente) {
    avisosResumo.push('há item(ns) com estoque insuficiente');
  }

  if (avisosResumo.length > 0) {
    el.alertaGeral.textContent = `Atenção: ${avisosResumo.join(' | ')}.`;
    el.alertaGeral.classList.remove('oculto');
  } else {
    el.alertaGeral.classList.add('oculto');
  }

  el.tabelaItens.innerHTML = '';

  dados.itens.forEach((item, idx) => {
    const tr = document.createElement('tr');
    if (!item.encontrado) tr.classList.add('row-not-found');
    else if (item.aguardandoEscolha) tr.classList.add('row-needs-choice');
    else if (!item.estoqueSuficiente) tr.classList.add('row-low-stock');

    const tdProd = document.createElement('td');
    if (item.encontrado) {
      if (item.aguardandoEscolha) {
        const spanPed = document.createElement('span');
        spanPed.className = 'choice-badge';
        spanPed.textContent = `"${item.termoBuscado}" (${item.alternativas.length} opções encontradas)`;
        tdProd.appendChild(spanPed);
      } else {
        const spanNome = document.createElement('span');
        spanNome.className = 'prod-nome';
        spanNome.textContent = item.nome;
        if (item.aprendidoDaLoja) {
          const badgeApr = document.createElement('span');
          badgeApr.className = 'learned-badge';
          badgeApr.textContent = '★ Preferido';
          spanNome.appendChild(badgeApr);
        }
        tdProd.appendChild(spanNome);
      }

      if (item.avisoUnidade) {
        const warnUn = document.createElement('span');
        warnUn.className = 'unit-warn-badge';
        warnUn.textContent = item.avisoUnidade;
        tdProd.appendChild(warnUn);
      }

      if (Array.isArray(item.alternativas) && item.alternativas.length > 1) {
        const selectAlt = document.createElement('select');
        selectAlt.className = item.aguardandoEscolha ? 'swap-select swap-select-pending' : 'swap-select';
        selectAlt.dataset.itemIdx = String(idx);
        selectAlt.title = 'Escolher produto/marca';

        if (item.aguardandoEscolha) {
          const optPlaceholder = document.createElement('option');
          optPlaceholder.value = '';
          optPlaceholder.textContent = `Escolha qual opção (${item.alternativas.length})...`;
          optPlaceholder.selected = true;
          selectAlt.appendChild(optPlaceholder);
        }

        item.alternativas.forEach((alt, altIdx) => {
          const opt = document.createElement('option');
          opt.value = String(altIdx);
          opt.textContent = `${alt.nome} — ${formatarBRL(alt.precoUnitario)} (Est: ${alt.estoqueDisponivel})`;
          if (!item.aguardandoEscolha && alt.nome === item.nome) opt.selected = true;
          selectAlt.appendChild(opt);
        });
        selectAlt.addEventListener('change', (e) => {
          mostrarErro('');
          trocarAlternativaItem(idx, e.target.value);
        });
        tdProd.appendChild(selectAlt);
      }
    } else {
      const spanMsg = document.createElement('span');
      spanMsg.className = 'badge-nao-encontrado';
      spanMsg.textContent = 'produto não encontrado, revise';
      const spanTermo = document.createElement('span');
      spanTermo.className = 'prod-sub';
      spanTermo.textContent = `Pedido: "${item.textoOriginal}"`;
      tdProd.appendChild(spanMsg);
      tdProd.appendChild(spanTermo);
    }
    tr.appendChild(tdProd);

    const tdQtd = document.createElement('td');
    tdQtd.className = 'num';
    if (item.encontrado && !item.aguardandoEscolha) {
      const inpQtd = document.createElement('input');
      inpQtd.type = 'number';
      inpQtd.min = '0.01';
      inpQtd.step = 'any';
      inpQtd.className = 'inline-edit-input';
      inpQtd.value = String(item.quantidadePedida);
      inpQtd.title = 'Editar quantidade';
      tdQtd.appendChild(inpQtd);
      if (item.unidade) {
        const spanUn = document.createElement('span');
        spanUn.className = 'inline-unit-tag';
        spanUn.textContent = item.unidade;
        tdQtd.appendChild(spanUn);
      }

      const tdUnit = document.createElement('td');
      tdUnit.className = 'num';
      const inpUnit = document.createElement('input');
      inpUnit.type = 'number';
      inpUnit.min = '0';
      inpUnit.step = '0.01';
      inpUnit.className = 'inline-edit-input';
      inpUnit.value = Number(item.precoUnitario).toFixed(2);
      inpUnit.title = 'Editar preço unitário (R$)';
      tdUnit.appendChild(inpUnit);

      const tdSub = criarCelulaTexto(formatarBRL(item.subtotal), 'num');
      const tdEstoque = document.createElement('td');

      const atualizarEstoqueCelula = () => {
        tdEstoque.innerHTML = '';
        tr.classList.remove('row-low-stock');
        if (!item.estoqueSuficiente) {
          tr.classList.add('row-low-stock');
          const spanErro = document.createElement('span');
          spanErro.className = 'badge-erro-estoque';
          spanErro.textContent = item.aviso;
          tdEstoque.appendChild(spanErro);
        } else {
          const spanOk = document.createElement('span');
          spanOk.className = 'badge-ok';
          spanOk.textContent = `${item.estoqueDisponivel} ${item.unidade || 'un'}`.trim();
          tdEstoque.appendChild(spanOk);
        }
      };

      const aplicarEdicaoLinha = () => {
        const novaQtd = Number(inpQtd.value);
        const novoPreco = Number(inpUnit.value);
        if (Number.isFinite(novaQtd) && novaQtd > 0) item.quantidadePedida = novaQtd;
        if (Number.isFinite(novoPreco) && novoPreco >= 0) item.precoUnitario = arredondar(novoPreco);
        item.subtotal = arredondar(item.precoUnitario * item.quantidadePedida);
        item.estoqueSuficiente = item.estoqueDisponivel >= item.quantidadePedida;
        item.aviso = item.estoqueSuficiente ? null : `estoque insuficiente: só tem ${item.estoqueDisponivel}`;

        tdSub.textContent = formatarBRL(item.subtotal);
        atualizarEstoqueCelula();
        recalcularTotaisOrcamento();
        if (el.selectFormaPagamento.value === 'credito') popularOpcoesParcelas();
        atualizarResumoPagamento();
      };

      inpQtd.addEventListener('input', aplicarEdicaoLinha);
      inpUnit.addEventListener('input', aplicarEdicaoLinha);
      inpQtd.addEventListener('change', salvarNoHistorico);
      inpUnit.addEventListener('change', salvarNoHistorico);

      atualizarEstoqueCelula();
      tr.appendChild(tdQtd);
      tr.appendChild(tdUnit);
      tr.appendChild(tdSub);
      tr.appendChild(tdEstoque);
    } else {
      tdQtd.textContent = item.encontrado
        ? `${item.quantidadePedida} ${item.unidade || ''}`.trim()
        : String(item.quantidadePedida);
      tr.appendChild(tdQtd);
      tr.appendChild(criarCelulaTexto(item.encontrado ? 'Escolha' : '—', 'num'));
      tr.appendChild(criarCelulaTexto('—', 'num'));

      const tdEstoque = document.createElement('td');
      const span = document.createElement('span');
      span.className = 'badge-nao-encontrado';
      span.textContent = '—';
      tdEstoque.appendChild(span);
      tr.appendChild(tdEstoque);
    }

    el.tabelaItens.appendChild(tr);
  });

  if (el.selectFormaPagamento.value === 'credito') {
    popularOpcoesParcelas();
  }
  renderizarSugestoesComplementares(dados.sugestoesComplementares || []);
  atualizarResumoPagamento();
  salvarNoHistorico();
}

function renderizarSugestoesComplementares(sugestoes) {
  if (!Array.isArray(sugestoes) || sugestoes.length === 0) {
    el.boxSugestoes.classList.add('oculto');
    el.listaSugestoes.innerHTML = '';
    return;
  }

  el.listaSugestoes.innerHTML = '';
  for (const sug of sugestoes) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'upsell-chip';
    btn.title = sug.motivo || 'Adicionar ao orçamento';
    btn.textContent = `+ ${sug.rotulo}`;
    btn.addEventListener('click', () => {
      const atual = el.textoPedido.value.trim();
      el.textoPedido.value = atual ? `${atual}, 1 ${sug.termoBusca}` : `1 ${sug.termoBusca}`;
      gerarOrcamento();
    });
    el.listaSugestoes.appendChild(btn);
  }
  el.boxSugestoes.classList.remove('oculto');
}

async function gerarOrcamento() {
  const texto = el.textoPedido.value.trim();
  mostrarErro('');

  if (!texto) {
    mostrarErro('Cole o pedido do cliente antes de gerar o orçamento.');
    el.textoPedido.focus();
    return;
  }

  el.btnGerar.disabled = true;
  el.btnGerar.textContent = 'Analisando...';

  try {
    if (configAtual.modoOperacao === 'offline') {
      orcamentoIdAtual = `orc-${Date.now()}`;
      const data = window.gerarOrcamentoOffline(texto, apelidosBalcao);
      prepararItensParaEscolha(data);
      renderizarOrcamento(data);
      return;
    }

    try {
      const timeoutMs = configAtual.modoOperacao === 'servidor' ? 30000 : 15000;
      const resp = await fetch(`${configAtual.backendUrl}/gerar-orcamento`, {
        method: 'POST',
        headers: obterHeadersBackend(),
        body: JSON.stringify({ texto }),
        signal: AbortSignal.timeout(timeoutMs)
      });

      const data = await lerJsonSeguro(resp);
      if (resp.status === 401 || resp.status === 403) {
        throw new Error(data.erro || 'Licença inválida ou suspensa.');
      }
      if (!resp.ok) {
        throw new Error(data.erro || 'Não foi possível gerar o orçamento.');
      }

      orcamentoIdAtual = `orc-${Date.now()}`;
      prepararItensParaEscolha(data);
      renderizarOrcamento(data);
      verificarServidor();
    } catch (erroRede) {
      const falhaConexao = erroRede.name === 'TypeError'
        || erroRede.name === 'TimeoutError'
        || erroRede.message.includes('Failed to fetch');

      if (falhaConexao && configAtual.modoOperacao === 'auto' && typeof window.gerarOrcamentoOffline === 'function') {
        orcamentoIdAtual = `orc-${Date.now()}`;
        const dataOffline = window.gerarOrcamentoOffline(texto, apelidosBalcao);
        prepararItensParaEscolha(dataOffline);
        renderizarOrcamento(dataOffline);
        verificarServidor();
        return;
      }

      if (falhaConexao) {
        throw new Error(`Sem conexão com o servidor em ${configAtual.backendUrl}. Verifique a URL ou mude para Modo Demo Offline.`);
      }
      throw erroRede;
    }
  } catch (erro) {
    mostrarErro(erro.message);
  } finally {
    el.btnGerar.disabled = false;
    el.btnGerar.innerHTML = btnHtmlOriginal.gerar;
  }
}

function obterOrcamentoCompleto() {
  if (!orcamentoAtual) return null;
  const pagamento = calcularPagamentoAtual(orcamentoAtual.totalGeral);
  return {
    ...orcamentoAtual,
    nomeCliente: el.inputNomeCliente.value.trim(),
    tipoEntrega: el.selectTipoEntrega.value,
    observacao: el.inputObservacao.value.trim(),
    pagamento
  };
}

function formatarMensagemWhatsApp(orcamento) {
  const pag = orcamento.pagamento;
  const linhas = [
    `*ORÇAMENTO - ${configAtual.nomeLoja}*`,
    `Data: ${orcamento.dataEmissao}`
  ];

  if (orcamento.nomeCliente) {
    linhas.push(`Cliente: *${orcamento.nomeCliente}*`);
  }
  if (orcamento.tipoEntrega) {
    linhas.push(`Entrega: ${orcamento.tipoEntrega}`);
  }
  linhas.push('');

  for (const item of orcamento.itens) {
    if (!item.encontrado) {
      linhas.push(`• ${item.quantidadePedida}x ${item.termoBuscado}: _produto não encontrado, revise_`);
      continue;
    }

    const alerta = item.estoqueSuficiente ? '' : ` _(${item.aviso})_`;
    linhas.push(
      `• *${item.nome}* — ${item.quantidadePedida} ${item.unidade || 'un'} x ${formatarBRL(item.precoUnitario)} = *${formatarBRL(item.subtotal)}*${alerta}`
    );
  }

  linhas.push('');
  if (pag && (pag.tipoAjuste !== 'nenhum' || pag.frete > 0)) {
    linhas.push(`Subtotal dos itens: ${formatarBRL(pag.subtotalProdutos)}`);
    if (pag.frete > 0) {
      linhas.push(`Frete / Entrega: ${formatarBRL(pag.frete)}`);
    }
    if (pag.tipoAjuste === 'desconto') {
      linhas.push(`Desconto (${pag.nomeForma} ${pag.percentual}%): -${formatarBRL(pag.valorAjuste)}`);
    } else if (pag.tipoAjuste === 'acrescimo') {
      linhas.push(`Acréscimo (${pag.percentual}%): +${formatarBRL(pag.valorAjuste)}`);
    }
  }

  if (pag && pag.forma !== 'padrao') {
    linhas.push(`Pagamento: *${pag.descricaoCurta}*`);
  }
  linhas.push(`*Total Final: ${formatarBRL(pag ? pag.totalFinal : orcamento.totalGeral)}*`);

  if (orcamento.observacao) {
    linhas.push(`_Obs.: ${orcamento.observacao}_`);
  }

  return linhas.join('\n');
}

async function copiarParaWhatsApp() {
  if (!verificarEscolhasPendentesAntesDeEnviar()) return;
  const dados = obterOrcamentoCompleto();
  if (!dados) return;
  const texto = formatarMensagemWhatsApp(dados);
  try {
    await navigator.clipboard.writeText(texto);
    mostrarToast('Orçamento copiado para o WhatsApp!');
  } catch {
    const temp = document.createElement('textarea');
    temp.value = texto;
    document.body.appendChild(temp);
    temp.select();
    document.execCommand('copy');
    document.body.removeChild(temp);
    mostrarToast('Orçamento copiado para o WhatsApp!');
  }
}

function obterOpcoesImpressao() {
  return {
    formato: el.selectFormatoPapel.value || 'A4',
    pretoEBranco: el.selectModoCor.value === 'bw'
  };
}

function baixarPdf() {
  if (!verificarEscolhasPendentesAntesDeEnviar()) return;
  const dados = obterOrcamentoCompleto();
  if (!dados || typeof window.gerarPdfOrcamento !== 'function') return;

  const opcoes = obterOpcoesImpressao();
  const blob = window.gerarPdfOrcamento(dados, configAtual.nomeLoja, opcoes);
  const url = URL.createObjectURL(blob);
  const dataIso = new Date().toISOString().slice(0, 10);
  const sufixoCor = opcoes.pretoEBranco ? '-PB' : '';

  const link = document.createElement('a');
  link.href = url;
  link.download = `orcamento-${opcoes.formato}${sufixoCor}-${dataIso}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  mostrarToast(`PDF ${opcoes.formato}${opcoes.pretoEBranco ? ' (P&B)' : ''} baixado!`);
}

async function abrirImpressora() {
  if (!verificarEscolhasPendentesAntesDeEnviar()) return;
  const dados = obterOrcamentoCompleto();
  if (!dados) return;
  const opcoes = obterOpcoesImpressao();

  const job = {
    orcamento: dados,
    nomeLoja: configAtual.nomeLoja,
    formato: opcoes.formato,
    pretoEBranco: opcoes.pretoEBranco
  };

  if (chrome?.storage?.local) {
    await new Promise((resolve) => chrome.storage.local.set({ ultimoPrintJob: job }, resolve));
  }

  const printUrl = chrome?.runtime?.getURL
    ? chrome.runtime.getURL('sidepanel/print.html')
    : 'print.html';

  if (chrome?.tabs?.create) {
    chrome.tabs.create({ url: printUrl });
  } else {
    window.open(printUrl, '_blank');
  }
}

function lerArquivoComoBase64(arquivo) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo selecionado.'));
    reader.readAsDataURL(arquivo);
  });
}

async function processarArquivoMidia(arquivo) {
  if (!arquivo) return;
  mostrarErro('');

  if (configAtual.modoOperacao === 'offline') {
    mostrarErro('Leitura de foto e áudio exige o servidor backend conectado com AI_API_KEY (OpenAI ou Gemini).');
    return;
  }

  if (arquivo.size > 9 * 1024 * 1024) {
    mostrarErro('Arquivo muito grande (máximo 9 MB).');
    return;
  }

  const ehAudio = arquivo.type.startsWith('audio/') || /\.(ogg|mp3|wav|m4a)$/i.test(arquivo.name);
  const tipo = ehAudio ? 'audio' : 'imagem';
  const mimeType = arquivo.type || (ehAudio ? 'audio/ogg' : 'image/jpeg');

  el.btnEnviarMidia.disabled = true;
  el.btnEnviarMidia.textContent = ehAudio ? 'Transcrevendo...' : 'Lendo foto...';

  try {
    // Verifica se o backend atualizado está acessível e se possui AI_API_KEY antes de enviar arquivo pesado
    try {
      const checkResp = await fetch(`${configAtual.backendUrl}/health`, {
        method: 'GET',
        headers: obterHeadersBackend(),
        signal: AbortSignal.timeout(3000)
      });
      const checkData = await lerJsonSeguro(checkResp);
      if (checkResp.ok && checkData.midiaDisponivel === false) {
        if (!checkData.aiKeyConfigurada) {
          throw new Error('A variável AI_API_KEY está vazia no servidor (Render / backend/.env). Preencha a chave da OpenAI ou Gemini.');
        }
        if (checkData.aiProvider === 'local') {
          throw new Error('AI_PROVIDER está definido como "local" no servidor. Troque para "openai" ou "gemini" no Render e salve.');
        }
        throw new Error('Falta configurar AI_API_KEY e AI_PROVIDER (openai ou gemini) no servidor para ler áudio ou foto.');
      }
    } catch (erroCheck) {
      if (erroCheck.name === 'TypeError' || erroCheck.name === 'TimeoutError' || erroCheck.message.includes('Failed to fetch')) {
        throw new Error(`Servidor offline em ${configAtual.backendUrl}. Para ler áudio/foto, inicie o backend Node.js com AI_API_KEY configurada.`);
      }
      throw erroCheck;
    }

    const base64 = await lerArquivoComoBase64(arquivo);
    const resp = await fetch(`${configAtual.backendUrl}/interpretar-midia`, {
      method: 'POST',
      headers: obterHeadersBackend(),
      body: JSON.stringify({
        tipo,
        mimeType,
        base64,
        nomeArquivo: arquivo.name
      }),
      signal: AbortSignal.timeout(25000)
    });
    const data = await lerJsonSeguro(resp);
    if (!resp.ok) {
      throw new Error(data.erro || 'Não foi possível ler o arquivo.');
    }
    if (!data.textoExtraido) {
      throw new Error('Nenhum item identificado no arquivo.');
    }

    el.textoPedido.value = data.textoExtraido;
    mostrarToast(ehAudio ? 'Áudio transcrito!' : 'Lista extraída da foto!');
    await gerarOrcamento();
  } catch (erro) {
    mostrarErro(erro.message);
  } finally {
    el.btnEnviarMidia.disabled = false;
    el.btnEnviarMidia.innerHTML = btnHtmlOriginal.midia;
    el.inputMidiaArquivo.value = '';
  }
}

function carregarHistorico() {
  return new Promise((resolve) => {
    if (!chrome?.storage?.local) {
      resolve([]);
      return;
    }
    chrome.storage.local.get(['historicoOrcamentos'], (res) => {
      resolve(Array.isArray(res.historicoOrcamentos) ? res.historicoOrcamentos : []);
    });
  });
}

function salvarNoHistorico() {
  if (!orcamentoAtual) return;
  if (!orcamentoIdAtual) orcamentoIdAtual = `orc-${Date.now()}`;

  const completo = obterOrcamentoCompleto();
  const registro = {
    id: orcamentoIdAtual,
    criadoEm: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    textoOriginal: el.textoPedido.value.trim(),
    formaPagamento: el.selectFormaPagamento.value,
    percentualAjuste: el.inputPercentualAjuste.value,
    parcelas: el.selectParcelas.value,
    dados: completo
  };

  historicoOrcamentos = [registro, ...historicoOrcamentos.filter((h) => h.id !== orcamentoIdAtual)].slice(0, 20);
  if (chrome?.storage?.local) {
    chrome.storage.local.set({ historicoOrcamentos });
  }
  renderizarHistorico();
}

function atualizarBadgeHistorico() {
  if (!el.badgeHistoricoCount) return;
  if (historicoOrcamentos.length > 0) {
    el.badgeHistoricoCount.textContent = String(historicoOrcamentos.length);
    el.badgeHistoricoCount.classList.remove('oculto');
  } else {
    el.badgeHistoricoCount.classList.add('oculto');
  }
}

function renderizarHistorico() {
  atualizarBadgeHistorico();
  if (!el.listaHistorico) return;
  el.listaHistorico.innerHTML = '';
  if (historicoOrcamentos.length === 0) {
    const p = document.createElement('p');
    p.className = 'history-empty';
    p.textContent = 'Nenhum orçamento salvo ainda.';
    el.listaHistorico.appendChild(p);
    return;
  }

  for (const reg of historicoOrcamentos) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'history-item';

    const left = document.createElement('div');
    const title = document.createElement('span');
    title.className = 'history-item-title';
    title.textContent = reg.dados?.nomeCliente || reg.textoOriginal.slice(0, 34) || 'Orçamento';
    const sub = document.createElement('span');
    sub.className = 'history-item-sub';
    sub.textContent = `${reg.dados?.dataEmissao || ''} às ${reg.criadoEm} • ${(reg.dados?.itens || []).length} item(ns)`;
    left.appendChild(title);
    left.appendChild(sub);

    const total = document.createElement('span');
    total.className = 'history-item-total';
    total.textContent = formatarBRL(reg.dados?.pagamento?.totalFinal ?? reg.dados?.totalGeral ?? 0);

    btn.appendChild(left);
    btn.appendChild(total);
    btn.addEventListener('click', () => {
      reabrirDoHistorico(reg);
    });
    el.listaHistorico.appendChild(btn);
  }
}

function reabrirDoHistorico(reg) {
  if (!reg?.dados) return;
  orcamentoIdAtual = reg.id;
  el.textoPedido.value = reg.textoOriginal || '';
  el.inputNomeCliente.value = reg.dados.nomeCliente || '';
  el.inputValorFrete.value = String(reg.dados.pagamento?.frete || 0);
  el.selectTipoEntrega.value = reg.dados.tipoEntrega || '';
  el.inputObservacao.value = reg.dados.observacao || '';
  el.selectFormaPagamento.value = reg.formaPagamento || 'padrao';
  aplicarPadraoDaFormaSelecionada();
  if (reg.percentualAjuste !== undefined) el.inputPercentualAjuste.value = reg.percentualAjuste;
  if (reg.parcelas) el.selectParcelas.value = reg.parcelas;

  const clone = JSON.parse(JSON.stringify(reg.dados));
  atualizarTagsResumoAcordeoes();
  renderizarOrcamento(clone);
  el.painelHistorico.classList.add('oculto');
  mostrarToast('Orçamento reaberto do histórico!');
}

async function capturarDoWhatsApp() {
  mostrarErro('');
  if (!chrome?.runtime?.id) {
    mostrarErro('Abra pelo ícone da extensão no Chrome (não abra o arquivo index.html direto).');
    return;
  }

  el.btnCapturarWhatsApp.disabled = true;
  el.btnCapturarWhatsApp.textContent = 'Capturando...';

  try {
    let textoCapturado = '';

    if (chrome?.tabs?.query && chrome?.scripting?.executeScript) {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id || !tab.url || !tab.url.includes('web.whatsapp.com')) {
        throw new Error('Abra uma conversa no WhatsApp Web (web.whatsapp.com) para capturar a mensagem.');
      }

      const resultados = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const selecao = window.getSelection ? window.getSelection().toString().trim() : '';
          if (selecao) return selecao;

          const main = document.querySelector('#main');
          if (!main) return '';

          const recebidas = Array.from(main.querySelectorAll('div.message-in span.selectable-text'));
          const candidatas = recebidas.length > 0
            ? recebidas
            : Array.from(main.querySelectorAll('span.selectable-text'));

          for (let i = candidatas.length - 1; i >= 0; i -= 1) {
            const txt = (candidatas[i].innerText || candidatas[i].textContent || '').trim();
            if (txt) return txt;
          }
          return '';
        }
      });
      textoCapturado = resultados?.[0]?.result || '';
    } else if (chrome?.runtime?.sendMessage) {
      const respBg = await new Promise((resolve) => {
        chrome.runtime.sendMessage({ tipo: 'CAPTURAR_WHATSAPP' }, resolve);
      });
      if (!respBg?.ok) {
        throw new Error(respBg?.erro || 'Clique em Atualizar (↻) em chrome://extensions/ para ativar a captura.');
      }
      textoCapturado = respBg.texto || '';
    } else {
      throw new Error('Clique em Atualizar (↻) na extensão em chrome://extensions/ para ativar a captura do WhatsApp.');
    }

    if (!textoCapturado) {
      throw new Error('Nenhuma mensagem encontrada na conversa aberta. Selecione o texto no WhatsApp e clique novamente.');
    }

    el.textoPedido.value = textoCapturado;
    mostrarToast('Mensagem capturada do WhatsApp!');
    await gerarOrcamento();
  } catch (erro) {
    mostrarErro(erro.message);
  } finally {
    el.btnCapturarWhatsApp.disabled = false;
    el.btnCapturarWhatsApp.innerHTML = btnHtmlOriginal.capturar;
  }
}

function limparTudo() {
  orcamentoAtual = null;
  orcamentoIdAtual = null;
  el.textoPedido.value = '';
  el.inputNomeCliente.value = '';
  el.inputValorFrete.value = '0';
  el.selectTipoEntrega.value = '';
  el.inputObservacao.value = '';
  el.boxSugestoes.classList.add('oculto');
  el.listaSugestoes.innerHTML = '';
  el.secaoResultado.classList.add('oculto');
  el.tabelaItens.innerHTML = '';
  atualizarTagsResumoAcordeoes();
  mostrarErro('');
  el.textoPedido.focus();
}

function salvarPreferenciaImpressao() {
  atualizarTagsResumoAcordeoes();
  if (!chrome?.storage?.local) return;
  chrome.storage.local.set({
    formatoPapel: el.selectFormatoPapel.value,
    modoCor: el.selectModoCor.value
  });
}

function registrarEventos() {
  el.btnToggleHistorico.addEventListener('click', () => {
    el.painelConfig.classList.add('oculto');
    renderizarHistorico();
    el.painelHistorico.classList.toggle('oculto');
  });

  el.btnFecharHistorico.addEventListener('click', () => {
    el.painelHistorico.classList.add('oculto');
  });

  el.btnLimparHistorico.addEventListener('click', () => {
    historicoOrcamentos = [];
    if (chrome?.storage?.local) chrome.storage.local.remove('historicoOrcamentos');
    renderizarHistorico();
    mostrarToast('Histórico limpo!');
  });

  el.btnToggleConfig.addEventListener('click', () => {
    el.painelHistorico.classList.add('oculto');
    el.painelConfig.classList.toggle('oculto');
  });

  el.btnCapturarWhatsApp.addEventListener('click', capturarDoWhatsApp);

  el.btnFecharConfig.addEventListener('click', () => {
    el.painelConfig.classList.add('oculto');
  });

  el.btnSalvarConfig.addEventListener('click', async () => {
    await salvarConfig({
      backendUrl: el.inputBackendUrl.value.trim(),
      tokenLoja: el.inputTokenLoja.value.trim(),
      nomeLoja: el.inputNomeLoja.value.trim(),
      modoOperacao: el.selectModoOperacao.value,
      descPix: el.inputDescPix.value,
      descDinheiro: el.inputDescDinheiro.value,
      descDebito: el.inputDescDebito.value,
      descCreditoAvista: el.inputDescCreditoAvista.value,
      maxParcelas: el.inputMaxParcelas.value,
      parcelasSemJuros: el.inputParcelasSemJuros.value,
      jurosParcelado: el.inputJurosParcelado.value
    });
    preencherInputsConfig();
    aplicarPadraoDaFormaSelecionada();
    el.painelConfig.classList.add('oculto');
    mostrarToast('Configurações da empresa salvas!');
    verificarServidor();
  });

  el.btnLimparMemoria.addEventListener('click', async () => {
    apelidosBalcao = {};
    if (chrome?.storage?.local) {
      chrome.storage.local.remove('apelidosBalcao');
    }
    if (configAtual.modoOperacao !== 'offline') {
      try {
        await fetch(`${configAtual.backendUrl}/memoria-sinonimos`, {
          method: 'DELETE',
          headers: obterHeadersBackend(),
          signal: AbortSignal.timeout(3000)
        });
      } catch {
        // ignora se offline
      }
    }
    mostrarToast('Memória de preferências apagada!');
  });

  el.btnEnviarMidia.addEventListener('click', () => {
    el.inputMidiaArquivo.click();
  });

  el.inputMidiaArquivo.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) processarArquivoMidia(file);
  });

  el.btnPreencherExemplo.addEventListener('click', () => {
    el.textoPedido.value = PEDIDO_EXEMPLO;
    el.textoPedido.focus();
  });

  el.btnGerar.addEventListener('click', gerarOrcamento);

  el.textoPedido.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      gerarOrcamento();
    }
  });

  el.inputNomeCliente.addEventListener('input', atualizarTagsResumoAcordeoes);
  el.inputNomeCliente.addEventListener('change', salvarNoHistorico);
  el.selectTipoEntrega.addEventListener('change', () => {
    atualizarTagsResumoAcordeoes();
    salvarNoHistorico();
  });
  el.inputObservacao.addEventListener('change', salvarNoHistorico);
  el.inputValorFrete.addEventListener('input', () => {
    if (el.selectFormaPagamento.value === 'credito') {
      popularOpcoesParcelas();
    }
    atualizarTagsResumoAcordeoes();
    atualizarResumoPagamento();
  });
  el.inputValorFrete.addEventListener('change', salvarNoHistorico);

  if (el.payPills) {
    el.payPills.addEventListener('click', (e) => {
      const btn = e.target.closest('.pay-pill');
      if (!btn || !btn.dataset.forma) return;
      el.selectFormaPagamento.value = btn.dataset.forma;
      aplicarPadraoDaFormaSelecionada();
    });
  }

  el.selectFormaPagamento.addEventListener('change', aplicarPadraoDaFormaSelecionada);
  el.selectParcelas.addEventListener('change', () => {
    atualizarPercentualPadraoParcela();
    atualizarResumoPagamento();
  });
  el.inputPercentualAjuste.addEventListener('input', atualizarResumoPagamento);

  el.selectFormatoPapel.addEventListener('change', salvarPreferenciaImpressao);
  el.selectModoCor.addEventListener('change', salvarPreferenciaImpressao);

  el.btnCopiarWhatsApp.addEventListener('click', copiarParaWhatsApp);
  el.btnBaixarPdf.addEventListener('click', baixarPdf);
  el.btnImprimir.addEventListener('click', abrirImpressora);
  el.btnLimpar.addEventListener('click', limparTudo);
}

async function iniciar() {
  configAtual = await carregarConfig();
  apelidosBalcao = await carregarApelidosBalcao();
  historicoOrcamentos = await carregarHistorico();
  preencherInputsConfig();
  if (configAtual.formatoPapel) el.selectFormatoPapel.value = configAtual.formatoPapel;
  if (configAtual.modoCor) el.selectModoCor.value = configAtual.modoCor;

  registrarEventos();
  atualizarBadgeHistorico();
  atualizarTagsResumoAcordeoes();
  aplicarPadraoDaFormaSelecionada();
  verificarServidor();
}

document.addEventListener('DOMContentLoaded', iniciar);
