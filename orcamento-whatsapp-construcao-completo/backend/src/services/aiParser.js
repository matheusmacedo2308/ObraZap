/**
 * Serviço de interpretação inteligente de pedidos de material de construção.
 *
 * Recursos:
 * 1. Modo Híbrido Econômico (AI_MODE=hybrid): resolve pedidos limpos localmente em <1ms
 *    e aciona OpenAI/Gemini apenas em frases longas, ambíguas ou com erros pesados.
 * 2. Quantidades por extenso e coletivos de obra: "meio milheiro" (500), "1 milheiro" (1000),
 *    "meia dúzia" (6), "1 dúzia" (12), "1 cento" (100), "dois sacos e meio" (2.5).
 * 3. Múltiplas variações técnicas de busca por item (ex: "1/2" <-> "20mm", "joelho" <-> "cotovelo").
 * 4. Detecção de unidade pedida pelo cliente (ex: m², cx, un) para alertar conversão na loja.
 */

const PREFIXOS_COMANDO = [
  /^ol[aá][,!.\s]*/i,
  /^oi[,!.\s]*/i,
  /^bom dia[,!.\s]*/i,
  /^boa tarde[,!.\s]*/i,
  /^boa noite[,!.\s]*/i,
  /^tudo bem[?!,.\s]*/i,
  /^(?:amigo|parceiro|mo[cç]o|vendedor)[,!.\s]*/i,
  /^(?:eu\s+)?(?:preciso|queria|quero|gostaria|faz(?:\s+um)?\s+or[cç]amento(?:\s+de)?|cotar)\s+(?:de\s+)?/i,
  /^(?:me\s+)?(?:manda|envia|separa|passa|v[eê]|veja)\s+(?:pra\s+mim\s+)?(?:de\s+)?/i,
  /^(?:por\s+favor|pfv|pf|obrigado|obg|valeu)[,!.\s]*/i
];

const UNIDADES_EMBALAGEM = new Set([
  'saco', 'sacos', 'sc', 'sck',
  'barra', 'barras', 'br',
  'lata', 'latas', 'lt',
  'galao', 'galoes', 'galão', 'galões', 'gl',
  'rolo', 'rolos', 'rl',
  'caixa', 'caixas', 'cx', 'cxs',
  'pacote', 'pacotes', 'pct',
  'unidade', 'unidades', 'un', 'und', 'unid',
  'peca', 'pecas', 'peça', 'peças', 'pc', 'pç', 'pçs', 'pcs',
  'metro', 'metros', 'm', 'mt', 'mts', 'm2', 'm²', 'm3', 'm³',
  'kg', 'quilo', 'quilos', 'kilo', 'kilos',
  'litro', 'litros', 'l',
  'tubo', 'tubos', 'vara', 'varas',
  'milheiro', 'milheiros', 'cento', 'centos', 'duzia', 'duzias', 'dúzia', 'dúzias'
]);

const NUMEROS_EXTENSO = {
  um: 1, uma: 1,
  dois: 2, duas: 2,
  tres: 3, três: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
  oito: 8,
  nove: 9,
  dez: 10,
  onze: 11,
  doze: 12,
  quinze: 15,
  vinte: 20,
  trinta: 30,
  quarenta: 40,
  cinquenta: 50,
  sessenta: 60,
  setenta: 70,
  oitenta: 80,
  noventa: 90,
  cem: 100,
  duzentos: 200,
  trezentos: 300,
  quatrocentos: 400,
  quinhentos: 500
};

const CORRECOES_TERMOS = [
  [/\bc\/\s*/gi, 'com '],
  [/\bs\/\s*/gi, 'sem '],
  [/\b([sc])iment[ou]s?\b/gi, 'cimento'],
  [/\b(?:joelio|juelho|joelhoo|joelos|juelhos)\b/gi, 'joelho'],
  [/\brosk[ao]s?\b/gi, 'rosca'],
  [/\b(?:argamaca|argamasa|argamassa)\b/gi, 'argamassa'],
  [/\b(?:tijollo|tijollos|tigolo|tigolos)\b/gi, 'tijolo'],
  [/\b(?:broco|brocos|bloko|blokos)\b/gi, 'bloco'],
  [/\b(?:fiu|fios|fiio)\b/gi, 'fio'],
  [/\b(?:fero|feros)\b/gi, 'ferro'],
  [/\b(?:dijuntor|disjunto|disjuntores)\b/gi, 'disjuntor'],
  [/\b(?:conduiti|conduite|condute|canduite)\b/gi, 'conduite'],
  [/\b(?:britta|britas)\b/gi, 'brita'],
  [/\b(?:telia|telias|telhas)\b/gi, 'telha'],
  [/\b(?:rejunti|regunte)\b/gi, 'rejunte'],
  [/\b(?:registo|registru|rejustro)\b/gi, 'registro'],
  [/\b(?:cotovelo|cutuvelo|cotuvelo)\b/gi, 'joelho'],
  [/\b(?:tampao|tanpao)\b/gi, 'cap'],
  [/\b(?:porselanato|porcelanatto)\b/gi, 'porcelanato'],
  [/\bmeia\s+polegada\b/gi, '1/2'],
  [/\btres\s+quartos\b/gi, '3/4'],
  [/\b(\d+)\s*mm\b/gi, '$1mm'],
  [/\b(\d+)[.,](\d+)\s*mm\b/gi, '$1,$2mm']
];

function aplicarCorrecoesConstrucao(texto) {
  let resultado = String(texto || '');
  for (const [regex, substituto] of CORRECOES_TERMOS) {
    resultado = resultado.replace(regex, substituto);
  }
  return resultado.replace(/\s+/g, ' ').trim();
}

function normalizarNumero(valorStr) {
  if (!valorStr) return NaN;
  const limpo = String(valorStr).trim().replace(',', '.');
  const num = Number(limpo);
  return Number.isFinite(num) && num > 0 ? num : NaN;
}

/**
 * Converte expressões como "meio milheiro de", "1 dúzia de", "dois sacos e meio de"
 * em { quantidade, restante, unidadePedida }.
 */
function extrairQuantidadeEUnidade(segmento) {
  let seg = segmento.trim();

  // Coletivos: meio milheiro / 1 milheiro / meia dúzia / 1 cento
  const matchColetivo = seg.match(
    /^(meio|meia|\d+(?:[.,]\d+)?|um|uma|dois|duas|tr[eê]s|quatro|cinco)?\s*(milheiros?|centos?|d[uú]zias?)\s+(?:de\s+)?(.+)$/i
  );
  if (matchColetivo) {
    const multRaw = (matchColetivo[1] || '1').toLowerCase();
    const coletivo = matchColetivo[2].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const fatorBase = coletivo.startsWith('milheiro') ? 1000 : (coletivo.startsWith('cento') ? 100 : 12);
    let mult = 1;
    if (multRaw === 'meio' || multRaw === 'meia') mult = 0.5;
    else if (NUMEROS_EXTENSO[multRaw]) mult = NUMEROS_EXTENSO[multRaw];
    else {
      const n = normalizarNumero(multRaw);
      if (Number.isFinite(n)) mult = n;
    }
    return {
      quantidade: Math.round(mult * fatorBase * 100) / 100,
      restante: matchColetivo[3].trim(),
      unidadePedida: 'un'
    };
  }

  // Número por extenso no início: "dois sacos e meio de cimento", "dez blocos"
  const palavras = seg.split(/\s+/);
  const primeiraNorm = (palavras[0] || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (NUMEROS_EXTENSO[palavras[0]?.toLowerCase()] || NUMEROS_EXTENSO[primeiraNorm]) {
    let qtd = NUMEROS_EXTENSO[palavras[0].toLowerCase()] || NUMEROS_EXTENSO[primeiraNorm];
    let resto = palavras.slice(1).join(' ');
    if (/\be\s+mei[oa]\b/i.test(resto)) {
      qtd += 0.5;
      resto = resto.replace(/\be\s+mei[oa]\b/i, '').trim();
    }
    return { quantidade: qtd, restante: resto, unidadePedida: detectarUnidadeNoTexto(resto) };
  }

  // Número decimal/inteiro no início (sem capturar fração como "1/2")
  const matchInicio = seg.match(/^(\d+(?:[.,]\d+)?)(?!\s*\/)\s*(?:x\s*)?(.+)$/i);
  if (matchInicio) {
    let qtd = normalizarNumero(matchInicio[1]);
    let resto = matchInicio[2].trim();
    if (/\be\s+mei[oa]\b/i.test(resto)) {
      qtd += 0.5;
      resto = resto.replace(/\be\s+mei[oa]\b/i, '').trim();
    }
    if (Number.isFinite(qtd)) {
      return { quantidade: qtd, restante: resto, unidadePedida: detectarUnidadeNoTexto(resto) };
    }
  }

  return null;
}

function detectarUnidadeNoTexto(texto) {
  const m = String(texto || '').match(/^(m2|m²|metros?\s+quadrados?|m3|m³|cx|cxs|caixas?|sc|sacos?|barras?|latas?|rolos?|metros?|mts?|m|un|und|unid)\b/i);
  if (!m) return null;
  const u = m[1].toLowerCase();
  if (u.startsWith('m2') || u.startsWith('m²') || u.includes('quadrado')) return 'm2';
  if (u.startsWith('m3') || u.startsWith('m³')) return 'm3';
  if (u.startsWith('cx') || u.startsWith('caixa')) return 'cx';
  if (u.startsWith('sc') || u.startsWith('saco')) return 'saco';
  if (u.startsWith('barra')) return 'barra';
  if (u.startsWith('lata')) return 'lata';
  if (u.startsWith('rolo')) return 'rolo';
  if (u === 'm' || u.startsWith('mt') || u.startsWith('metro')) return 'm';
  return 'un';
}

function limparTermoProduto(termoBruto) {
  let termo = termoBruto
    .replace(/^[-*•\d+.)\s]+(?=[a-zA-ZÀ-ÿ])/, '')
    .trim();

  termo = termo.replace(/^(?:de|e|mais|tamb[eé]m)\s+/i, '').trim();
  termo = termo.replace(/^metros?\s+quadrados?\s+de\s+/i, '').trim();

  const matchEmbalagem = termo.match(/^([a-zA-ZÀ-ÿ0-9²³]+)\s+de\s+(.+)$/i);
  if (matchEmbalagem) {
    const possivelUnidade = matchEmbalagem[1]
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (UNIDADES_EMBALAGEM.has(possivelUnidade)) {
      termo = matchEmbalagem[2].trim();
    }
  } else {
    const matchSiglaSemDe = termo.match(/^([a-zA-ZÀ-ÿ²³]{1,5})\s+(.+)$/i);
    if (matchSiglaSemDe) {
      const possivelSigla = matchSiglaSemDe[1]
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      if (UNIDADES_EMBALAGEM.has(possivelSigla)) {
        termo = matchSiglaSemDe[2].trim();
      }
    }
  }

  termo = termo.replace(/[.,;!?]+$/, '').trim();
  return aplicarCorrecoesConstrucao(termo);
}

/**
 * Gera múltiplas variações técnicas para melhorar a taxa de acerto em ERPs com nomes abreviados.
 */
function gerarVariacoesBusca(termo) {
  const variacoes = new Set();
  const base = String(termo || '').trim();
  if (!base) return [];

  const lower = base.toLowerCase();
  if (lower.includes('1/2')) variacoes.add(lower.replace(/1\/2["']?/g, '20mm'));
  if (lower.includes('20mm')) variacoes.add(lower.replace(/20mm/g, '1/2'));
  if (lower.includes('3/4')) variacoes.add(lower.replace(/3\/4["']?/g, '25mm'));
  if (lower.includes('25mm')) variacoes.add(lower.replace(/25mm/g, '3/4'));
  if (lower.includes('3/8')) variacoes.add(lower.replace(/3\/8["']?/g, '10mm'));
  if (lower.includes('10mm') && lower.includes('ferro')) variacoes.add(lower.replace(/10mm/g, '3/8'));
  if (lower.includes('joelho')) variacoes.add(lower.replace(/joelho/g, 'cotovelo'));
  if (lower.includes('conduite')) variacoes.add(lower.replace(/conduite/g, 'eletroduto'));
  if (lower.includes('eletroduto')) variacoes.add(lower.replace(/eletroduto/g, 'conduite'));
  if (lower.includes('com rosca')) variacoes.add(lower.replace(/com rosca/g, 'lr'));
  if (lower.includes('ferro')) variacoes.add(lower.replace(/ferro/g, 'vergalhao'));

  variacoes.delete(lower);
  return Array.from(variacoes).slice(0, 4);
}

function parsePedidoLocal(texto) {
  if (!texto || typeof texto !== 'string') return [];

  let textoLimpo = texto.trim();

  for (let i = 0; i < 4; i += 1) {
    let alterou = false;
    for (const regex of PREFIXOS_COMANDO) {
      const novo = textoLimpo.replace(regex, '').trim();
      if (novo !== textoLimpo) {
        textoLimpo = novo;
        alterou = true;
      }
    }
    if (!alterou) break;
  }

  const segmentos = textoLimpo
    .split(/\r?\n|;|\+|,(?!\d)|\s+e\s+(?=(?:\d+(?:[.,]\d+)?|um|uma|dois|duas|tr[eê]s|quatro|cinco|dez|(?:meio|meia)(?!\s+de\b))\s+[a-zA-ZÀ-ÿ])/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const itens = [];

  for (const segmento of segmentos) {
    let seg = segmento.replace(/^[-*•]+\s*/, '').trim();
    for (const regex of PREFIXOS_COMANDO) {
      seg = seg.replace(regex, '').trim();
    }
    if (!seg) continue;

    const extraidoInicio = extrairQuantidadeEUnidade(seg);
    if (extraidoInicio) {
      const termo = limparTermoProduto(extraidoInicio.restante);
      if (Number.isFinite(extraidoInicio.quantidade) && extraidoInicio.quantidade > 0 && termo.length >= 2) {
        const variacoes = gerarVariacoesBusca(termo);
        itens.push({
          termo,
          termoAlternativo: variacoes[0] || null,
          variacoesBusca: variacoes,
          quantidade: extraidoInicio.quantidade,
          unidadePedida: extraidoInicio.unidadePedida,
          textoOriginal: segmento
        });
        continue;
      }
    }

    const matchFim = seg.match(/^(.+?)\s+(?:x\s*)?(\d+(?:[.,]\d+)?)(?:\s+(?:un|und|unid|sacos?|sc|barras?|latas?|caixas?|cx|rolos?|metros?|mts?|p[cç]s?|pe[cç]as?))?$/i);
    if (matchFim && !/\d\s*(?:mm|cm|m|kg|k|l|w|a|v|")$/i.test(seg) && !/(?:1\/2|3\/4|3\/8|1\/4)$/.test(seg)) {
      const termo = limparTermoProduto(matchFim[1]);
      const quantidade = normalizarNumero(matchFim[2]);
      if (Number.isFinite(quantidade) && termo.length >= 2) {
        const variacoes = gerarVariacoesBusca(termo);
        itens.push({
          termo,
          termoAlternativo: variacoes[0] || null,
          variacoesBusca: variacoes,
          quantidade,
          unidadePedida: detectarUnidadeNoTexto(matchFim[0]),
          textoOriginal: segmento
        });
        continue;
      }
    }

    const termoSemQtd = limparTermoProduto(seg);
    if (termoSemQtd.length >= 2) {
      const variacoes = gerarVariacoesBusca(termoSemQtd);
      itens.push({
        termo: termoSemQtd,
        termoAlternativo: variacoes[0] || null,
        variacoesBusca: variacoes,
        quantidade: 1,
        unidadePedida: detectarUnidadeNoTexto(seg),
        textoOriginal: segmento
      });
    }
  }

  return itens;
}

function textoPareceComplexoParaIa(texto, itensLocais) {
  if (!itensLocais || itensLocais.length === 0) return true;
  if (texto.length > 180) return true;
  // Se houver verbos conversacionais no meio do pedido ou frases longas sem separação clara
  if (/\b(?:precisava|esqueci|coloca|tira|tambem|também|aquele|aquela|tipo|igual|se\s+tiver)\b/i.test(texto)) {
    return true;
  }
  return itensLocais.some((i) => i.termo.split(/\s+/).length > 6);
}

function extrairJsonDaResposta(conteudo) {
  const texto = String(conteudo || '').trim();
  const bloco = texto.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidato = bloco ? bloco[1].trim() : texto;
  const parsed = JSON.parse(candidato);
  const lista = Array.isArray(parsed) ? parsed : parsed.itens;
  if (!Array.isArray(lista)) {
    throw new Error('Resposta da IA não contém array de itens.');
  }

  return lista
    .map((item) => {
      const termoLimpo = aplicarCorrecoesConstrucao(String(item.termo || item.produto || '').trim());
      const variacoesIa = Array.isArray(item.variacoesBusca)
        ? item.variacoesBusca.map((v) => String(v).trim()).filter(Boolean)
        : [];
      if (item.termoAlternativo) variacoesIa.unshift(String(item.termoAlternativo).trim());
      const variacoesCombinadas = Array.from(new Set([...variacoesIa, ...gerarVariacoesBusca(termoLimpo)])).slice(0, 4);

      return {
        termo: termoLimpo,
        termoAlternativo: variacoesCombinadas[0] || null,
        variacoesBusca: variacoesCombinadas,
        quantidade: Number(item.quantidade) > 0 ? Number(item.quantidade) : 1,
        unidadePedida: item.unidadePedida ? String(item.unidadePedida).toLowerCase() : null,
        textoOriginal: String(item.textoOriginal || `${item.quantidade || 1} ${termoLimpo}`).trim()
      };
    })
    .filter((item) => item.termo.length > 0);
}

const PROMPT_ESPECIALISTA_CONSTRUCAO = [
  'Você é um especialista sênior de balcão de loja de material de construção no Brasil.',
  'Sua tarefa é interpretar pedidos enviados por clientes, pedreiros e pessoas de todas as idades no WhatsApp — mesmo com erros ortográficos, fonéticos, abreviações, coletivos e gírias.',
  'Regras:',
  '1. Corrija erros mantendo especificações: "simento"->"cimento", "joelio"->"joelho", "c/ roska"->"com rosca", "sc"->"saco", "cx"->"caixa", "porselanato"->"porcelanato".',
  '2. Converta coletivos e números por extenso: "meio milheiro"->500, "1 milheiro"->1000, "meia dúzia"->6, "1 dúzia"->12, "1 cento"->100, "dois e meio"->2.5.',
  '3. NUNCA confunda medidas/frações ("1/2", "3/4", "10mm", "20mm", "2,5mm", "60x60") com a quantidade pedida!',
  '4. Em "variacoesBusca", gere até 3 variações de nome comuns em ERPs brasileiros (ex: para "joelho 1/2 com rosca", inclua ["cotovelo 20mm bucha latao", "joelho lr 20mm"]).',
  '5. Em "unidadePedida", informe se o cliente pediu explicitamente em "m2", "m3", "cx", "saco", "barra", "m" ou null.',
  '6. Retorne APENAS JSON válido: {"itens":[{"termo":"...","variacoesBusca":["..."],"quantidade":1,"unidadePedida":null,"textoOriginal":"..."}]}.'
].join('\n');

async function parseComOpenAI(texto, apiKey) {
  const baseUrl = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: PROMPT_ESPECIALISTA_CONSTRUCAO },
        { role: 'user', content: texto }
      ]
    })
  });

  if (!response.ok) throw new Error(`Erro na API OpenAI (${response.status})`);
  const data = await response.json();
  return extrairJsonDaResposta(data?.choices?.[0]?.message?.content);
}

async function parseComGemini(texto, apiKey) {
  const model = process.env.AI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `${PROMPT_ESPECIALISTA_CONSTRUCAO}\n\nPedido do cliente: "${texto}"` }] }],
      generationConfig: { temperature: 0, responseMimeType: 'application/json' }
    })
  });

  if (!response.ok) throw new Error(`Erro na API Gemini (${response.status})`);
  const data = await response.json();
  return extrairJsonDaResposta(data?.candidates?.[0]?.content?.parts?.[0]?.text);
}

async function chamarIaExterna(texto) {
  const provider = (process.env.AI_PROVIDER || 'local').toLowerCase();
  const apiKey = (process.env.AI_API_KEY || '').trim();
  if (!apiKey || provider === 'local') return null;

  if (provider === 'gemini') {
    const itens = await parseComGemini(texto, apiKey);
    return { itens, motorParser: 'gemini' };
  }
  const itens = await parseComOpenAI(texto, apiKey);
  return { itens, motorParser: 'openai' };
}

/**
 * Extração em modo híbrido econômico:
 * - AI_MODE=hybrid (padrão): usa parser local rápido em textos simples; aciona IA externa quando complexo.
 * - AI_MODE=always: sempre chama IA externa quando configurada.
 */
async function extrairItensDoPedido(texto, opcoes = {}) {
  const aiMode = (process.env.AI_MODE || 'hybrid').toLowerCase();
  const provider = (process.env.AI_PROVIDER || 'local').toLowerCase();
  const apiKey = (process.env.AI_API_KEY || '').trim();

  const itensLocais = parsePedidoLocal(texto);
  const deveUsarIa = Boolean(apiKey) && provider !== 'local' && (
    opcoes.forcarIa
    || aiMode === 'always'
    || textoPareceComplexoParaIa(texto, itensLocais)
  );

  if (deveUsarIa) {
    try {
      const resIa = await chamarIaExterna(texto);
      if (resIa && resIa.itens.length > 0) return resIa;
    } catch (erro) {
      console.warn('[aiParser] Falha na IA externa, usando extrator local:', erro.message);
    }
  }

  return {
    itens: itensLocais,
    motorParser: apiKey && provider !== 'local' ? 'local-economico' : 'local'
  };
}

module.exports = {
  extrairItensDoPedido,
  chamarIaExterna,
  parsePedidoLocal,
  aplicarCorrecoesConstrucao,
  gerarVariacoesBusca
};
