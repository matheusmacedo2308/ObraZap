const express = require('express');
const { extrairItensDoPedido } = require('../services/aiParser');
const { buscarProdutoComAlternativas } = require('../services/saasClient');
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

/**
 * POST /gerar-orcamento
 * Protegido pelo middleware autenticarLoja (X-Loja-Token quando AUTH_REQUIRED=true).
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

    const { itens: itensExtraidos, motorParser } = await extrairItensDoPedido(texto);

    if (itensExtraidos.length === 0) {
      return res.status(422).json({
        erro: 'Não foi possível identificar nenhum produto ou quantidade no texto informado.'
      });
    }

    const loja = req.loja;

    const resultados = await Promise.all(
      itensExtraidos.map(async (item) => {
        const { principal: produto, alternativas } = await buscarProdutoComAlternativas(
          item.termo,
          item.termoAlternativo,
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
          aviso: estoqueSuficiente ? null : `estoque insuficiente: só tem ${produto.estoque}`,
          alternativas: alternativas.map((alt) => ({
            id: alt.id,
            nome: alt.nome,
            unidade: alt.unidade,
            precoUnitario: arredondarMoeda(alt.preco),
            estoqueDisponivel: alt.estoque
          }))
        };
      })
    );

    const produtosEncontrados = resultados.filter((r) => r.encontrado);
    const totalGeral = arredondarMoeda(
      produtosEncontrados.reduce((acc, item) => acc + item.subtotal, 0)
    );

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

module.exports = router;
