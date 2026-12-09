const fs = require('fs');
const path = require('path');

const MOCK_PATH = path.join(__dirname, '..', 'data', 'produtos-exemplo.json');

function normalizarTexto(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/["'°]/g, '')
    .replace(/[^a-z0-9.,/\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function singularizarBasico(palavra) {
  if (palavra.length <= 3) return palavra;
  if (palavra.endsWith('oes')) return `${palavra.slice(0, -3)}ao`;
  if (palavra.endsWith('aes')) return `${palavra.slice(0, -3)}ao`;
  if (palavra.endsWith('is') && palavra.length > 4) return `${palavra.slice(0, -2)}l`;
  if (palavra.endsWith('res') || palavra.endsWith('zes')) return palavra.slice(0, -2);
  if (palavra.endsWith('s') && !palavra.endsWith('ss')) return palavra.slice(0, -1);
  return palavra;
}

const STOPWORDS_BUSCA = new Set(['de', 'da', 'do', 'com', 'para', 'em', 'e']);

function tokenizar(texto) {
  return normalizarTexto(texto)
    .split(' ')
    .map(singularizarBasico)
    .filter((t) => !STOPWORDS_BUSCA.has(t) && (t.length >= 2 || /\d/.test(t)));
}

function distanciaLevenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const matriz = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i += 1) matriz[i][0] = i;
  for (let j = 0; j <= b.length; j += 1) matriz[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;
      matriz[i][j] = Math.min(
        matriz[i - 1][j] + 1,
        matriz[i][j - 1] + 1,
        matriz[i - 1][j - 1] + custo
      );
    }
  }
  return matriz[a.length][b.length];
}

function tokenCompativel(tokenBusca, tokensCatalogoSet, textoCatalogo) {
  if (tokensCatalogoSet.has(tokenBusca) || textoCatalogo.includes(tokenBusca)) {
    return true;
  }
  if (/\d/.test(tokenBusca) || tokenBusca.length < 4) {
    return false;
  }
  for (const tokenCat of tokensCatalogoSet) {
    if (/\d/.test(tokenCat)) continue;
    const maxDist = tokenBusca.length >= 7 ? 2 : 1;
    if (distanciaLevenshtein(tokenBusca, tokenCat) <= maxDist) {
      return true;
    }
  }
  return false;
}

function carregarMockProdutos() {
  const raw = fs.readFileSync(MOCK_PATH, 'utf-8');
  return JSON.parse(raw);
}

/**
 * Busca até 5 produtos compatíveis no mock, ordenados por relevância.
 */
function buscarMultiplosNoMock(termoBusca, limite = 10) {
  const produtos = carregarMockProdutos();
  const buscaNorm = normalizarTexto(termoBusca);
  const tokensBusca = tokenizar(termoBusca);

  if (!buscaNorm || tokensBusca.length === 0) return [];

  const exatos = [];
  const parciais = [];

  for (const produto of produtos) {
    const nomeNorm = normalizarTexto(produto.nome);
    const sinonimosNorm = (produto.sinonimos || []).map(normalizarTexto);
    let pontuacao = 0;

    if (sinonimosNorm.some((s) => s === buscaNorm || singularizarBasico(s) === singularizarBasico(buscaNorm))) {
      pontuacao += 100;
    }
    if (nomeNorm.includes(buscaNorm)) {
      pontuacao += 60;
    }

    const textoCatalogo = [nomeNorm, ...sinonimosNorm].join(' ');
    const tokensCatalogo = new Set(tokenizar(textoCatalogo));

    let tokensEncontrados = 0;
    const tokensFaltantes = [];
    for (const token of tokensBusca) {
      if (tokenCompativel(token, tokensCatalogo, textoCatalogo)) {
        tokensEncontrados += 1;
      } else {
        tokensFaltantes.push(token);
      }
    }

    const faltouNumero = tokensFaltantes.some((t) => /\d/.test(t));
    const itemNormalizado = {
      id: produto.id,
      nome: produto.nome,
      unidade: produto.unidade || 'un',
      preco: Number(produto.preco),
      estoque: Number(produto.estoque)
    };

    if (tokensEncontrados === tokensBusca.length) {
      pontuacao += 45 + tokensEncontrados * 12;
      exatos.push({ pontuacao, produto: itemNormalizado });
    } else if (!faltouNumero && tokensBusca.length >= 2 && tokensEncontrados >= tokensBusca.length - 1 && pontuacao >= 30) {
      pontuacao += tokensEncontrados * 10;
      parciais.push({ pontuacao, produto: itemNormalizado });
    }
  }

  // Se houver produtos que casam com TODOS os termos pedidos (ex: "cimento branco"),
  // não mistura parciais (ex: "cimento votoran")
  const lista = exatos.length > 0 ? exatos : parciais;
  lista.sort((a, b) => b.pontuacao - a.pontuacao);
  return lista.slice(0, limite).map((c) => c.produto);
}

function normalizarItemSaas(item, saasTipo) {
  if (!item) return null;

  if (saasTipo === 'bling') {
    const nome = item.nome || item.descricao;
    const preco = Number(item.preco ?? item.precoVenda ?? 0);
    const estoque = Number(item.estoque?.saldoVirtualTotal ?? item.estoque?.saldoFisicoTotal ?? item.estoque ?? 0);
    if (!nome || !Number.isFinite(preco)) return null;
    return {
      id: item.id ?? item.codigo ?? null,
      nome: String(nome),
      unidade: String(item.unidade || 'un'),
      preco,
      estoque: Number.isFinite(estoque) ? estoque : 0
    };
  }

  if (saasTipo === 'tiny') {
    const p = item.produto || item;
    const nome = p.nome || p.descricao;
    const preco = Number(p.preco ?? p.preco_promocional ?? 0);
    const estoque = Number(p.saldo ?? p.estoque ?? 0);
    if (!nome || !Number.isFinite(preco)) return null;
    return {
      id: p.id ?? p.codigo ?? null,
      nome: String(nome),
      unidade: String(p.unidade || 'un'),
      preco,
      estoque: Number.isFinite(estoque) ? estoque : 0
    };
  }

  const nome = item.nome || item.descricao || item.name;
  const preco = Number(item.preco ?? item.preco_venda ?? item.valor ?? item.price);
  const estoque = Number(item.estoque ?? item.quantidade_estoque ?? item.saldo ?? item.stock ?? 0);
  if (!nome || !Number.isFinite(preco)) return null;

  return {
    id: item.id ?? item.codigo ?? null,
    nome: String(nome),
    unidade: String(item.unidade || item.un || 'un'),
    preco,
    estoque: Number.isFinite(estoque) ? estoque : 0
  };
}

/**
 * Consulta SOMENTE LEITURA na API do SaaS da loja configurada.
 * Suporta adaptadores: generico | bling | tiny.
 */
async function buscarMultiplosNoSaasReal(termoBusca, lojaConfig, limite = 5) {
  const saasTipo = (lojaConfig?.saasTipo || process.env.SAAS_TIPO || 'generico').toLowerCase();
  const baseUrl = (lojaConfig?.saasApiUrl || process.env.SAAS_API_URL || '').replace(/\/$/, '');
  const apiKey = (lojaConfig?.saasApiKey || process.env.SAAS_API_KEY || '').trim();

  if (!baseUrl) {
    throw new Error('SAAS_API_URL não configurada no backend.');
  }
  if (!apiKey) {
    throw new Error('SAAS_API_KEY não configurada no backend.');
  }

  let url = `${baseUrl}/produtos?busca=${encodeURIComponent(termoBusca)}`;
  const authHeader = lojaConfig?.saasAuthHeader || process.env.SAAS_AUTH_HEADER || 'Authorization';
  const authPrefix = lojaConfig?.saasAuthPrefix !== undefined
    ? lojaConfig.saasAuthPrefix
    : (process.env.SAAS_AUTH_PREFIX !== undefined ? process.env.SAAS_AUTH_PREFIX : 'Bearer');
  const authValue = authPrefix ? `${authPrefix} ${apiKey}` : apiKey;
  const headers = { Accept: 'application/json' };

  if (saasTipo === 'bling') {
    url = `${baseUrl}/produtos?pagina=1&limite=${limite}&criterio=1&nome=${encodeURIComponent(termoBusca)}`;
    headers[authHeader] = authValue;
  } else if (saasTipo === 'tiny') {
    url = `${baseUrl}/produtos.pesquisa.php?token=${encodeURIComponent(apiKey)}&formato=JSON&pesquisa=${encodeURIComponent(termoBusca)}`;
  } else {
    headers[authHeader] = authValue;
  }

  const response = await fetch(url, {
    method: 'GET',
    headers,
    signal: AbortSignal.timeout(8000)
  });

  if (!response.ok) {
    throw new Error(`Erro ao consultar SaaS (${response.status} ${response.statusText})`);
  }

  const payload = await response.json();
  const listaBruta = saasTipo === 'tiny'
    ? (payload?.retorno?.produtos || [])
    : (Array.isArray(payload)
      ? payload
      : payload?.produtos || payload?.data || payload?.items || payload?.results || []);

  if (!Array.isArray(listaBruta) || listaBruta.length === 0) {
    return [];
  }

  return listaBruta
    .map((item) => normalizarItemSaas(item, saasTipo))
    .filter(Boolean)
    .slice(0, limite);
}

/**
 * Busca o produto principal e até 4 alternativas parecidas.
 */
async function buscarProdutoComAlternativas(termoBusca, termoAlternativo = null, lojaConfig = null) {
  const useMock = lojaConfig?.useMock !== undefined
    ? Boolean(lojaConfig.useMock)
    : String(process.env.USE_MOCK || 'true').toLowerCase() === 'true';

  const buscador = useMock
    ? (t) => buscarMultiplosNoMock(t, 10)
    : (t) => buscarMultiplosNoSaasReal(t, lojaConfig, 10);

  let candidatos = await buscador(termoBusca);
  if (candidatos.length === 0 && termoAlternativo && termoAlternativo !== termoBusca) {
    candidatos = await buscador(termoAlternativo);
  }

  if (candidatos.length === 0) {
    return { principal: null, alternativas: [] };
  }

  return {
    principal: candidatos[0],
    alternativas: candidatos
  };
}

module.exports = {
  buscarProdutoComAlternativas,
  buscarMultiplosNoMock
};
