const express = require('express');
const { extrairItensDoPedido } = require('../services/aiParser');
const { buscarProdutoComAlternativas } = require('../services/saasClient');
const { sugerirItensComplementares } = require('../services/sugestoes');
const {
  registrarPreferenciaLoja,
  listarPreferenciasLoja,
  limparPreferenciasLoja
} = require('../services/memoriaLoja');
const { extrairTextoDeMidia } = require('../services/midiaParser');
const { autenticarLoja } = require('../middleware/authLoja');

const router = express.Router();

function arredondarMoeda(valor) {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

function formatarDataBR(date) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(date);
}

function gerarAvisoUnidade(itemExtraido, produto) {
  const pedida = itemExtraido.unidadePedida;
  const vendida = String(produto.unidade || '').toLowerCase();
  if (!pedida || !vendida) return null;

  if (pedida === 'm2' && (vendida === 'cx' || vendida === 'caixa')) {
    if (produto.m2PorUnidade && produto.m2PorUnidade > 0) {
      const caixasSugeridas = Math.ceil(itemExtraido.quantidade / produto.m2PorUnidade);
      return `Cliente pediu ${itemExtraido.quantidade} m², mas a loja vende por caixa (${produto.m2PorUnidade} m²/cx → ${caixasSugeridas} cx)`;
    }
    return 'Cliente pediu em m², mas o produto é vendido por caixa';
  }
  return null;
}

async function montarItensOrcamento(itensExtraidos, loja) {
  return Promise.all(
    itensExtraidos.map(async (item) => {
      const variacoes = item.variacoesBusca?.length ? item.variacoesBusca : (item.termoAlternativo ? [item.termoAlternativo] : []);
      const { principal: produto, alternativas, aprendidoDaLoja } = await buscarProdutoComAlternativas(
        item.termo,
        variacoes,
        loja
      );

      if (!produto) {
        return {
          encontrado: false,
          termoBuscado: item.termo,
          textoOriginal: item.textoOriginal,
          quantidadePedida: item.quantidade,
          aviso: 'produto não encontrado, revise'
        };
      }

      const subtotal = arredondarMoeda(produto.preco * item.quantidade);
      const estoqueSuficiente = produto.estoque >= item.quantidade;
      const avisoUnidade = gerarAvisoUnidade(item, produto);

      return {
        encontrado: true,
        id: produto.id,
        nome: produto.nome,
        unidade: produto.unidade,
        termoBuscado: item.termo,
        textoOriginal: item.textoOriginal,
        quantidadePedida: item.quantidade,
        precoUnitario: arredondarMoeda(produto.preco),
        subtotal,
        estoqueDisponivel: produto.estoque,
        estoqueSuficiente,
        aprendidoDaLoja,
        avisoUnidade,
        aviso: estoqueSuficiente ? null : `estoque insuficiente: só tem ${produto.estoque}`,
        alternativas: alternativas.map((alt) => ({
          id: alt.id,
          nome: alt.nome,
          unidade: alt.unidade,
          m2PorUnidade: alt.m2PorUnidade || null,
          precoUnitario: arredondarMoeda(alt.preco),
          estoqueDisponivel: alt.estoque
        }))
      };
    })
  );
}

/**
 * POST /gerar-orcamento
 */
router.post('/gerar-orcamento', autenticarLoja, async (req, res) => {
  try {
    const { texto } = req.body || {};

    if (!texto || typeof texto !== 'string' || texto.trim().length === 0) {
      return res.status(400).json({
        erro: 'Informe o texto do pedido do cliente para gerar o orçamento.'
      });
    }

    if (texto.length > 5000) {
      return res.status(400).json({
        erro: 'O texto do pedido é muito longo (máximo de 5000 caracteres).'
      });
    }

    let { itens: itensExtraidos, motorParser } = await extrairItensDoPedido(texto);

    if (itensExtraidos.length === 0) {
      return res.status(422).json({
        erro: 'Não foi possível identificar nenhum produto ou quantidade no texto informado.'
      });
    }

    const loja = req.loja;
    let resultados = await montarItensOrcamento(itensExtraidos, loja);

    // Modo Híbrido: se o parser local econômico deixou algum item não encontrado e há AI_API_KEY,
    // reprocessa com IA externa para tentar recuperar variações de nome no ERP
    const teveNaoEncontrado = resultados.some((r) => !r.encontrado);
    if (teveNaoEncontrado && motorParser === 'local-economico') {
      const reprocessado = await extrairItensDoPedido(texto, { forcarIa: true });
      if (reprocessado.itens.length > 0 && reprocessado.motorParser !== 'local-economico') {
        motorParser = reprocessado.motorParser;
        resultados = await montarItensOrcamento(reprocessado.itens, loja);
      }
    }

    const produtosEncontrados = resultados.filter((r) => r.encontrado);
    const totalGeral = arredondarMoeda(
      produtosEncontrados.reduce((acc, item) => acc + item.subtotal, 0)
    );

    const sugestoesComplementares = sugerirItensComplementares(resultados);
    const hoje = new Date();
    const useMock = loja?.useMock !== undefined
      ? Boolean(loja.useMock)
      : String(process.env.USE_MOCK || 'true').toLowerCase() === 'true';

    return res.json({
      sucesso: true,
      modo: useMock ? 'mock' : 'saas',
      lojaNome: loja?.nome || null,
      motorParser,
      dataEmissao: formatarDataBR(hoje),
      totalGeral,
      itens: resultados,
      produtosEncontrados,
      sugestoesComplementares,
      resumo: {
        totalItensSolicitados: resultados.length,
        totalEncontrados: produtosEncontrados.length,
        totalNaoEncontrados: resultados.length - produtosEncontrados.length,
        possuiEstoqueInsuficiente: produtosEncontrados.some((item) => !item.estoqueSuficiente)
      }
    });
  } catch (erro) {
    console.error('[POST /gerar-orcamento] Erro:', erro);
    return res.status(500).json({
      erro: 'Erro interno ao processar o orçamento.',
      detalhe: erro.message
    });
  }
});

/**
 * POST /aprender-sinonimo
 * Salva aprendizado de apelido/preferência de produto para aquela loja.
 */
router.post('/aprender-sinonimo', autenticarLoja, (req, res) => {
  const { termoBuscado, produtoId, produtoNome } = req.body || {};
  if (!termoBuscado || !produtoNome) {
    return res.status(400).json({ erro: 'Informe termoBuscado e produtoNome.' });
  }
  const salvo = registrarPreferenciaLoja(req.loja?.id, termoBuscado, { id: produtoId, nome: produtoNome });
  return res.json({ sucesso: true, preferencia: salvo });
});

router.get('/memoria-sinonimos', autenticarLoja, (req, res) => {
  return res.json({
    sucesso: true,
    lojaId: req.loja?.id || 'loja-padrao',
    preferencias: listarPreferenciasLoja(req.loja?.id)
  });
});

router.delete('/memoria-sinonimos', autenticarLoja, (req, res) => {
  limparPreferenciasLoja(req.loja?.id);
  return res.json({ sucesso: true });
});

/**
 * POST /interpretar-midia
 * Transcreve áudio do WhatsApp ou lê foto de lista manuscrita.
 */
router.post('/interpretar-midia', autenticarLoja, async (req, res) => {
  try {
    const { tipo, mimeType, base64, nomeArquivo } = req.body || {};
    if (!tipo || !mimeType || !base64) {
      return res.status(400).json({ erro: 'Envie tipo (imagem ou audio), mimeType e base64.' });
    }
    const resultado = await extrairTextoDeMidia({ tipo, mimeType, base64, nomeArquivo });
    return res.json({ sucesso: true, ...resultado });
  } catch (erro) {
    const status = erro.statusCode || 500;
    return res.status(status).json({
      erro: erro.message || 'Erro ao interpretar mídia.'
    });
  }
});

module.exports = router;
