/**
 * Serviço responsável por interpretar o texto livre colado do WhatsApp
 * e extrair lista estruturada de { termo, termoAlternativo, quantidade, textoOriginal }.
 *
 * Especializado na escrita real de clientes e pedreiros em lojas de material de construção:
 * abreviações (sc, cx, c/, s/, mt, lr), medidas em polegadas/mm (1/2, 3/4, 10mm, 2,5mm),
 * gírias e erros de digitação comuns (simento, joelio, roska, argamaca, dijuntor, etc.).
 */

const PREFIXOS_COMANDO = [
  /^ol[aá][,!.\s]*/i,
  /^oi[,!.\s]*/i,
  /^bom dia[,!.\s]*/i,
  /^boa tarde[,!.\s]*/i,
  /^boa noite[,!.\s]*/i,
  /^tudo bem[?!,.\s]*/i,
  /^(?:amigo|parceiro|mo[cç]o|vendedor)[,!.\s]*/i,
  /^(?:eu\s+)?(?:preciso|queria|quero|gostaria|manda|envia|separa|faz(?:\s+um)?\s+or[cç]amento|cotar|veja\s+pra\s+mim)\s+(?:de\s+)?/i,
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
  'tubo', 'tubos', 'vara', 'varas'
]);

/**
 * Dicionário de correção ortográfica, fonética e abreviações de balcão de construção.
 */
const CORRECOES_TERMOS = [
  [/\bc\/\s*/gi, 'com '],
  [/\bs\/\s*/gi, 'sem '],
  [/\b([sc])iment[ou]s?\b/gi, 'cimento'],
  [/\b(?:joelio|juelho|joelhoo|joelos|juelhos)\b/gi, 'joelho'],
  [/\brosk[ao]s?\b/gi, 'rosca'],
  [/\bcom\s+rosk[ao]\b/gi, 'com rosca'],
  [/\b(?:argamaca|argamasa|argamassa)\b/gi, 'argamassa'],
  [/\b(?:tijollo|tijollos|tigolo|tigolos)\b/gi, 'tijolo'],
  [/\b(?:broco|brocos|bloko|blokos)\b/gi, 'bloco'],
  [/\b(?:fiu|fios|fiio)\b/gi, 'fio'],
  [/\b(?:fero|feros|vergalao|vergalhoes)\b/gi, (m) => (m.toLowerCase().startsWith('verg') ? 'vergalhao' : 'ferro')],
  [/\b(?:dijuntor|disjunto|disjuntores)\b/gi, 'disjuntor'],
  [/\b(?:conduiti|conduite|condute|canduite)\b/gi, 'conduite'],
  [/\b(?:britta|britas)\b/gi, 'brita'],
  [/\b(?:areiaa|areia\s+lavada|area)\b/gi, (m) => (m.toLowerCase() === 'area' ? 'areia' : m)],
  [/\b(?:telia|telias|telhas)\b/gi, 'telha'],
  [/\b(?:rejunti|regunte)\b/gi, 'rejunte'],
  [/\b(?:registo|registru|rejustro)\b/gi, 'registro'],
  [/\b(?:cotovelo|cutuvelo|cotuvelo)\b/gi, 'joelho'],
  [/\b(?:tampao|tanpao)\b/gi, 'cap'],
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

function limparTermoProduto(termoBruto) {
  let termo = termoBruto
    .replace(/^[-*•\d+.)\s]+(?=[a-zA-ZÀ-ÿ])/, '')
    .trim();

  termo = termo.replace(/^(?:de|e|mais|tamb[eé]m)\s+/i, '').trim();

  // Remove embalagem explícita seguida de "de", ex: "sacos de cimento" -> "cimento"
  // e "barras de ferro 10mm" -> "ferro 10mm"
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
    // Trata "sc cimento" ou "cx piso" sem "de"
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
 * Gera termo alternativo trocando equivalências comuns de loja (ex: 1/2 <-> 20mm, 3/4 <-> 25mm).
 */
function gerarTermoAlternativo(termo) {
  const norm = termo.toLowerCase();
  if (norm.includes('1/2')) return norm.replace(/1\/2["']?/g, '20mm');
  if (norm.includes('20mm')) return norm.replace(/20mm/g, '1/2');
  if (norm.includes('3/4')) return norm.replace(/3\/4["']?/g, '25mm');
  if (norm.includes('25mm')) return norm.replace(/25mm/g, '3/4');
  if (norm.includes('3/8')) return norm.replace(/3\/8["']?/g, '10mm');
  if (norm.includes('10mm') && norm.includes('ferro')) return norm.replace(/10mm/g, '3/8');
  return null;
}

/**
 * Parser determinístico local especializado em pedidos de material de construção.
 */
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

  // Separa itens por quebra de linha, ";", "+", vírgula (não decimal), ou " e " antes de número que não seja fração (ex: 1/2)
  const segmentos = textoLimpo
    .split(/\r?\n|;|\+|,(?!\d)|\s+e\s+(?=\d+(?:[.,]\d+)?(?:\s+[a-zA-ZÀ-ÿ]))/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const itens = [];

  for (const segmento of segmentos) {
    let seg = segmento.replace(/^[-*•]+\s*/, '').trim();
    for (const regex of PREFIXOS_COMANDO) {
      seg = seg.replace(regex, '').trim();
    }
    if (!seg) continue;

    // Caso 1: começa com quantidade (não confunde fração inicial rara como "1/2 saco" -> ignora barra)
    const matchInicio = seg.match(/^(\d+(?:[.,]\d+)?)(?!\s*\/)\s*(?:x\s*)?(.+)$/i);
    if (matchInicio) {
      const quantidade = normalizarNumero(matchInicio[1]);
      const termo = limparTermoProduto(matchInicio[2]);
      if (Number.isFinite(quantidade) && termo.length >= 2) {
        itens.push({
          termo,
          termoAlternativo: gerarTermoAlternativo(termo),
          quantidade,
          textoOriginal: segmento
        });
        continue;
      }
    }

    // Caso 2: quantidade explícita no final (ex: "cimento 20 sacos", "joelho 1/2 com rosca x 4")
    // Cuidado para não capturar "10mm", "18L", "50kg", "1/2", "3/4", "2,5mm" como quantidade!
    const matchFim = seg.match(/^(.+?)\s+(?:x\s*)?(\d+(?:[.,]\d+)?)(?:\s+(?:un|und|unid|sacos?|sc|barras?|latas?|caixas?|cx|rolos?|metros?|mts?|p[cç]s?|pe[cç]as?))?$/i);
    if (matchFim && !/\d\s*(?:mm|cm|m|kg|k|l|w|a|v|")$/i.test(seg) && !/(?:1\/2|3\/4|3\/8|1\/4)$/.test(seg)) {
      const termo = limparTermoProduto(matchFim[1]);
      const quantidade = normalizarNumero(matchFim[2]);
      if (Number.isFinite(quantidade) && termo.length >= 2) {
        itens.push({
          termo,
          termoAlternativo: gerarTermoAlternativo(termo),
          quantidade,
          textoOriginal: segmento
        });
        continue;
      }
    }

    // Caso 3: item sem quantidade explícita (ex: "joelho 1/2 com rosca") -> assume 1
    const termoSemQtd = limparTermoProduto(seg);
    if (termoSemQtd.length >= 2) {
      itens.push({
        termo: termoSemQtd,
        termoAlternativo: gerarTermoAlternativo(termoSemQtd),
        quantidade: 1,
        textoOriginal: segmento
      });
    }
  }

  return itens;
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
      return {
        termo: termoLimpo,
        termoAlternativo: item.termoAlternativo
          ? String(item.termoAlternativo).trim()
          : gerarTermoAlternativo(termoLimpo),
        quantidade: Number(item.quantidade) > 0 ? Number(item.quantidade) : 1,
        textoOriginal: String(item.textoOriginal || `${item.quantidade || 1} ${termoLimpo}`).trim()
      };
    })
    .filter((item) => item.termo.length > 0);
}

const PROMPT_ESPECIALISTA_CONSTRUCAO = [
  'Você é um especialista sênior de balcão de loja de material de construção no Brasil.',
  'Sua tarefa é interpretar pedidos enviados por clientes, pedreiros e pessoas de todas as idades no WhatsApp — mesmo com erros ortográficos, fonéticos, abreviações e gírias.',
  'Regras de interpretação:',
  '1. Corrija erros comuns de escrita e abreviações mantendo o sentido técnico: "simento" -> "cimento", "joelio/cotovelo" -> "joelho", "c/ roska" -> "com rosca", "sc" -> "saco", "cx" -> "caixa", "argamaca" -> "argamassa", "dijuntor" -> "disjuntor", "tijollo" -> "tijolo", "fiu" -> "fio", "conduiti" -> "conduite".',
  '2. PRESERVE especificações técnicas e frações: "1/2", "3/4", "3/8", "10mm", "20mm", "25mm", "2,5mm", "18L", "50kg", "AC2", "com rosca", "soldavel", "4x2". Nunca confunda "1/2" ou "10mm" com a quantidade pedida!',
  '3. Se o cliente escrever "joelho 1/2 com rosca" sem número antes, quantidade é 1. Se escrever "3 joelho 1/2 c/ rosca", quantidade é 3.',
  '4. Em "termoAlternativo", sugira a equivalência comercial quando aplicável (ex: "1/2" <-> "20mm", "3/4" <-> "25mm", "ferro 3/8" <-> "ferro 10mm", ou null).',
  '5. Retorne APENAS JSON válido no formato: {"itens":[{"termo":"...","termoAlternativo":null,"quantidade":1,"textoOriginal":"..."}]}.'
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

  if (!response.ok) {
    throw new Error(`Erro na API OpenAI (${response.status})`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  return extrairJsonDaResposta(content);
}

async function parseComGemini(texto, apiKey) {
  const model = process.env.AI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const prompt = `${PROMPT_ESPECIALISTA_CONSTRUCAO}\n\nPedido do cliente: "${texto}"`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!response.ok) {
    throw new Error(`Erro na API Gemini (${response.status})`);
  }

  const data = await response.json();
  const content = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  return extrairJsonDaResposta(content);
}

/**
 * Extrai itens do texto do pedido usando IA configurada ou fallback local especialista.
 */
async function extrairItensDoPedido(texto) {
  const provider = (process.env.AI_PROVIDER || 'local').toLowerCase();
  const apiKey = (process.env.AI_API_KEY || '').trim();

  if (apiKey && provider !== 'local') {
    try {
      if (provider === 'gemini') {
        const itens = await parseComGemini(texto, apiKey);
        if (itens.length > 0) return { itens, motorParser: 'gemini' };
      } else {
        const itens = await parseComOpenAI(texto, apiKey);
        if (itens.length > 0) return { itens, motorParser: 'openai' };
      }
    } catch (erro) {
      console.warn('[aiParser] Falha na IA externa, usando extrator local:', erro.message);
    }
  }

  const itens = parsePedidoLocal(texto);
  return { itens, motorParser: 'local' };
}

module.exports = {
  extrairItensDoPedido,
  parsePedidoLocal,
  aplicarCorrecoesConstrucao
};
