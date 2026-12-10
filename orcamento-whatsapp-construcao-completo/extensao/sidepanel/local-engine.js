/**
 * Motor local integrado na extensão (sem necessidade de Node.js para demonstração offline).
 * Inclui coletivos/números por extenso, variações técnicas, conversão de m²/caixa,
 * sugestões complementares e suporte a apelidos aprendidos no balcão.
 */
(function (globalScope) {
  const CATALOGO_DEMO = [
    {
      id: 'MAT-001',
      nome: 'Cimento CP II-E 50kg Votoran',
      unidade: 'saco',
      preco: 36.90,
      estoque: 120,
      sinonimos: ['cimento', 'cimento 50kg', 'saco de cimento', 'sacos de cimento', 'cimento cp2', 'cimento cp ii']
    },
    {
      id: 'MAT-001B',
      nome: 'Cimento CP III-40 50kg Cauê',
      unidade: 'saco',
      preco: 35.40,
      estoque: 85,
      sinonimos: ['cimento', 'cimento caue', 'cimento cp3', 'saco de cimento', 'cimento 50kg']
    },
    {
      id: 'MAT-001C',
      nome: 'Cimento Mauá CP II-F 50kg',
      unidade: 'saco',
      preco: 35.90,
      estoque: 60,
      sinonimos: ['cimento', 'cimento maua', 'maua', 'saco de cimento', 'cimento 50kg']
    },
    {
      id: 'MAT-001D',
      nome: 'Cimento Branco Estrutural 5kg',
      unidade: 'saco',
      preco: 28.90,
      estoque: 30,
      sinonimos: ['cimento', 'cimento branco', 'cimento estrutural branco']
    },
    {
      id: 'MAT-002',
      nome: 'Bloco Cerâmico 9x19x19cm (8 Furos)',
      unidade: 'un',
      preco: 1.65,
      estoque: 1000,
      sinonimos: ['bloco', 'blocos', 'bloco ceramico', 'bloco baiano', 'lajota', 'bloco 8 furos']
    },
    {
      id: 'MAT-003',
      nome: 'Barra de Ferro 10mm (3/8) CA-50 12m',
      unidade: 'barra',
      preco: 58.50,
      estoque: 3,
      sinonimos: ['barra de ferro 10mm', 'barras de ferro 10mm', 'ferro 10mm', 'vergalhao 10mm', 'aco 10mm', 'ferro 3/8', 'vergalhao 3/8']
    },
    {
      id: 'MAT-004',
      nome: 'Areia Média Lavada (m³)',
      unidade: 'm³',
      preco: 135.00,
      estoque: 25,
      sinonimos: ['areia', 'areia media', 'areia lavada', 'metro de areia']
    },
    {
      id: 'MAT-005',
      nome: 'Brita 1 Pedra Britada (m³)',
      unidade: 'm³',
      preco: 148.00,
      estoque: 18,
      sinonimos: ['brita', 'brita 1', 'pedra brita', 'pedra britada']
    },
    {
      id: 'MAT-006',
      nome: 'Tijolo Maciço Comum Barro',
      unidade: 'un',
      preco: 0.95,
      estoque: 2500,
      sinonimos: ['tijolo', 'tijolos', 'tijolo macico', 'tijolinho']
    },
    {
      id: 'MAT-007',
      nome: 'Telha Cerâmica Romana',
      unidade: 'un',
      preco: 3.40,
      estoque: 800,
      sinonimos: ['telha', 'telhas', 'telha romana', 'telha ceramica']
    },
    {
      id: 'MAT-008',
      nome: 'Argamassa AC-II Interna/Externa 20kg',
      unidade: 'saco',
      preco: 24.50,
      estoque: 65,
      sinonimos: ['argamassa', 'argamassa ac2', 'argamassa acii', 'cola piso']
    },
    {
      id: 'MAT-009',
      nome: 'Tinta Acrílica Fosca Branca 18L Suvinil',
      unidade: 'lata',
      preco: 289.90,
      estoque: 14,
      sinonimos: ['tinta branca', 'tinta branca 18l', 'tinta 18l', 'tinta acrilica branca', 'tinta']
    },
    {
      id: 'MAT-009B',
      nome: 'Tinta Acrílica Semibrilho Branca 18L Coral',
      unidade: 'lata',
      preco: 319.00,
      estoque: 9,
      sinonimos: ['tinta branca', 'tinta branca 18l', 'tinta coral', 'tinta acrilica branca', 'tinta']
    },
    {
      id: 'MAT-010',
      nome: 'Fio Cabo Flexível 2,5mm Rolo 100m',
      unidade: 'rolo',
      preco: 169.00,
      estoque: 22,
      sinonimos: ['fio 2,5mm', 'fio 2.5mm', 'cabo 2,5mm', 'cabo 2.5mm', 'fio eletrico 2,5']
    },
    {
      id: 'MAT-011',
      nome: 'Joelho 90° Soldável com Rosca 1/2" (20mm) PVC',
      unidade: 'un',
      preco: 4.90,
      estoque: 85,
      sinonimos: ['joelho 1/2 com rosca', 'joelho 1/2 rosca', 'joelho 20mm com rosca', 'cotovelo 1/2 com rosca', 'joelho lr 20mm', 'joelho 90 1/2 com rosca']
    },
    {
      id: 'MAT-011B',
      nome: 'Joelho 90° Soldável 1/2" (20mm) Sem Rosca PVC',
      unidade: 'un',
      preco: 1.45,
      estoque: 210,
      sinonimos: ['joelho 1/2', 'joelho 20mm', 'joelho soldavel 20mm', 'cotovelo 20mm']
    },
    {
      id: 'MAT-012',
      nome: 'Tê Soldável PVC Marrom 25mm (3/4")',
      unidade: 'un',
      preco: 3.80,
      estoque: 140,
      sinonimos: ['te 25mm', 'te 3/4', 'te soldavel 25mm', 'te pvc 3/4', 't 25mm']
    },
    {
      id: 'MAT-013',
      nome: 'Registro de Gaveta Bruto 3/4" (25mm) Latão',
      unidade: 'un',
      preco: 42.90,
      estoque: 16,
      sinonimos: ['registro 3/4', 'registro gaveta 3/4', 'registro de gaveta 25mm', 'registro geral 3/4']
    },
    {
      id: 'MAT-014',
      nome: 'Disjuntor Bipolar 32A Curva C DIN',
      unidade: 'un',
      preco: 34.50,
      estoque: 12,
      sinonimos: ['disjuntor 32a', 'disjuntor bipolar 32a', 'disjuntor 32', 'chave disjuntora 32a']
    },
    {
      id: 'MAT-015',
      nome: 'Piso Porcelanato Acetinado 60x60cm (Caixa 2,20m²)',
      unidade: 'cx',
      m2PorUnidade: 2.2,
      preco: 119.90,
      estoque: 40,
      sinonimos: ['piso', 'porcelanato', 'piso 60x60', 'porcelanato 60x60', 'caixa de piso']
    },
    {
      id: 'MAT-016',
      nome: 'Fita Veda-Rosca 18mm x 25m',
      unidade: 'un',
      preco: 7.50,
      estoque: 95,
      sinonimos: ['fita veda rosca', 'veda rosca', 'teflon']
    },
    {
      id: 'MAT-017',
      nome: 'Adesivo Plástico Cola PVC 75g',
      unidade: 'un',
      preco: 9.90,
      estoque: 50,
      sinonimos: ['cola pvc', 'adesivo pvc', 'cola de cano']
    },
    {
      id: 'MAT-018',
      nome: 'Rejunte Flexível 1kg Cinza',
      unidade: 'pct',
      preco: 12.90,
      estoque: 75,
      sinonimos: ['rejunte', 'rejunte 1kg', 'rejunte flexivel']
    },
    {
      id: 'MAT-019',
      nome: 'Fita Isolante 19mm x 20m Antichama',
      unidade: 'un',
      preco: 8.90,
      estoque: 80,
      sinonimos: ['fita isolante', 'isolante']
    }
  ];

  const PREFIXOS = [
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

  const UNIDADES = new Set([
    'saco', 'sacos', 'sc', 'sck', 'barra', 'barras', 'br', 'lata', 'latas', 'lt',
    'galao', 'galoes', 'galão', 'galões', 'gl', 'rolo', 'rolos', 'rl',
    'caixa', 'caixas', 'cx', 'cxs', 'pacote', 'pacotes', 'pct',
    'unidade', 'unidades', 'un', 'und', 'unid', 'peca', 'pecas', 'peça', 'peças', 'pc', 'pç', 'pçs', 'pcs',
    'metro', 'metros', 'm', 'mt', 'mts', 'm2', 'm²', 'm3', 'm³',
    'kg', 'quilo', 'quilos', 'kilo', 'kilos', 'litro', 'litros', 'l', 'tubo', 'tubos', 'vara', 'varas',
    'milheiro', 'milheiros', 'cento', 'centos', 'duzia', 'duzias', 'dúzia', 'dúzias'
  ]);

  const NUMEROS_EXTENSO = {
    um: 1, uma: 1, dois: 2, duas: 2, tres: 3, três: 3, quatro: 4, cinco: 5,
    seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12,
    quinze: 15, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, cem: 100
  };

  const CORRECOES = [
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
    [/\b(?:porselanato|porcelanatto)\b/gi, 'porcelanato'],
    [/\bmeia\s+polegada\b/gi, '1/2'],
    [/\btres\s+quartos\b/gi, '3/4'],
    [/\b(\d+)\s*mm\b/gi, '$1mm'],
    [/\b(\d+)[.,](\d+)\s*mm\b/gi, '$1,$2mm']
  ];

  const REGRAS_COMPLEMENTARES = [
    {
      gatilho: ['joelho', 'cotovelo', 'te', 'registro', 'cano', 'tubo', 'luva'],
      sugestoes: [
        { termoBusca: 'fita veda rosca', rotulo: 'Fita Veda-Rosca', motivo: 'Complementa conexões hidráulicas' },
        { termoBusca: 'cola pvc', rotulo: 'Cola / Adesivo PVC', motivo: 'Para tubos e conexões soldáveis' }
      ]
    },
    {
      gatilho: ['piso', 'porcelanato', 'azulejo', 'ceramica'],
      sugestoes: [
        { termoBusca: 'argamassa', rotulo: 'Argamassa AC-II', motivo: 'Assentamento do piso/porcelanato' },
        { termoBusca: 'rejunte', rotulo: 'Rejunte Flexível', motivo: 'Acabamento entre peças' }
      ]
    },
    {
      gatilho: ['argamassa'],
      sugestoes: [
        { termoBusca: 'rejunte', rotulo: 'Rejunte Flexível', motivo: 'Acabamento do assentamento' }
      ]
    },
    {
      gatilho: ['cimento', 'bloco', 'tijolo'],
      sugestoes: [
        { termoBusca: 'areia', rotulo: 'Areia Média (m³)', motivo: 'Base para massa de assentamento' },
        { termoBusca: 'brita', rotulo: 'Brita 1 (m³)', motivo: 'Indicado se for fazer concreto' }
      ]
    },
    {
      gatilho: ['areia', 'brita'],
      sugestoes: [
        { termoBusca: 'cimento', rotulo: 'Cimento 50kg', motivo: 'Usado junto com areia/brita para massa e concreto' }
      ]
    },
    {
      gatilho: ['fio', 'cabo', 'disjuntor'],
      sugestoes: [
        { termoBusca: 'fita isolante', rotulo: 'Fita Isolante Antichama', motivo: 'Isolação de emendas elétricas' }
      ]
    }
  ];

  const STOPWORDS = new Set(['de', 'da', 'do', 'com', 'para', 'em', 'e']);

  function corrigirTermo(texto) {
    let res = String(texto || '');
    for (const [rx, rep] of CORRECOES) res = res.replace(rx, rep);
    return res.replace(/\s+/g, ' ').trim();
  }

  function detectarUnidade(texto) {
    const m = String(texto || '').match(/^(m2|m²|metros?\s+quadrados?|m3|m³|cx|cxs|caixas?|sc|sacos?|barras?|latas?|rolos?|metros?|mts?|m|un|und|unid)\b/i);
    if (!m) return null;
    const u = m[1].toLowerCase();
    if (u.startsWith('m2') || u.startsWith('m²') || u.includes('quadrado')) return 'm2';
    if (u.startsWith('m3') || u.startsWith('m³')) return 'm3';
    if (u.startsWith('cx') || u.startsWith('caixa')) return 'cx';
    if (u.startsWith('sc') || u.startsWith('saco')) return 'saco';
    return 'un';
  }

  function extrairQtdInicio(seg) {
    const mCol = seg.match(/^(meio|meia|\d+(?:[.,]\d+)?|um|uma|dois|duas|tr[eê]s|quatro|cinco)?\s*(milheiros?|centos?|d[uú]zias?)\s+(?:de\s+)?(.+)$/i);
    if (mCol) {
      const mRaw = (mCol[1] || '1').toLowerCase();
      const col = mCol[2].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const base = col.startsWith('milheiro') ? 1000 : (col.startsWith('cento') ? 100 : 12);
      let mult = 1;
      if (mRaw === 'meio' || mRaw === 'meia') mult = 0.5;
      else if (NUMEROS_EXTENSO[mRaw]) mult = NUMEROS_EXTENSO[mRaw];
      else {
        const n = Number(mRaw.replace(',', '.'));
        if (Number.isFinite(n) && n > 0) mult = n;
      }
      return { quantidade: Math.round(mult * base * 100) / 100, restante: mCol[3].trim(), unidadePedida: 'un' };
    }

    const palavras = seg.split(/\s+/);
    const p0 = (palavras[0] || '').toLowerCase();
    const p0Norm = p0.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (NUMEROS_EXTENSO[p0] || NUMEROS_EXTENSO[p0Norm]) {
      let qtd = NUMEROS_EXTENSO[p0] || NUMEROS_EXTENSO[p0Norm];
      let resto = palavras.slice(1).join(' ');
      if (/\be\s+mei[oa]\b/i.test(resto)) {
        qtd += 0.5;
        resto = resto.replace(/\be\s+mei[oa]\b/i, '').trim();
      }
      return { quantidade: qtd, restante: resto, unidadePedida: detectarUnidade(resto) };
    }

    const mIni = seg.match(/^(\d+(?:[.,]\d+)?)(?!\s*\/)\s*(?:x\s*)?(.+)$/i);
    if (mIni) {
      let qtd = Number(mIni[1].replace(',', '.'));
      let resto = mIni[2].trim();
      if (/\be\s+mei[oa]\b/i.test(resto)) {
        qtd += 0.5;
        resto = resto.replace(/\be\s+mei[oa]\b/i, '').trim();
      }
      if (Number.isFinite(qtd) && qtd > 0) {
        return { quantidade: qtd, restante: resto, unidadePedida: detectarUnidade(resto) };
      }
    }
    return null;
  }

  function limparTermo(bruto) {
    let termo = bruto.replace(/^[-*•\d+.)\s]+(?=[a-zA-ZÀ-ÿ])/, '').trim();
    termo = termo.replace(/^(?:de|e|mais|tamb[eé]m)\s+/i, '').trim();
    termo = termo.replace(/^metros?\s+quadrados?\s+de\s+/i, '').trim();

    const mDe = termo.match(/^([a-zA-ZÀ-ÿ0-9²³]+)\s+de\s+(.+)$/i);
    if (mDe) {
      const u = mDe[1].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (UNIDADES.has(u)) termo = mDe[2].trim();
    } else {
      const mSigla = termo.match(/^([a-zA-ZÀ-ÿ²³]{1,5})\s+(.+)$/i);
      if (mSigla) {
        const u = mSigla[1].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (UNIDADES.has(u)) termo = mSigla[2].trim();
      }
    }
    return corrigirTermo(termo.replace(/[.,;!?]+$/, '').trim());
  }

  function normalizarBusca(texto) {
    return String(texto || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/["'°]/g, '')
      .replace(/[^a-z0-9.,/\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function singularizar(p) {
    if (p.length <= 3) return p;
    if (p.endsWith('oes')) return `${p.slice(0, -3)}ao`;
    if (p.endsWith('aes')) return `${p.slice(0, -3)}ao`;
    if (p.endsWith('is') && p.length > 4) return `${p.slice(0, -2)}l`;
    if (p.endsWith('res') || p.endsWith('zes')) return p.slice(0, -2);
    if (p.endsWith('s') && !p.endsWith('ss')) return p.slice(0, -1);
    return p;
  }

  function tokenizar(texto) {
    return normalizarBusca(texto)
      .split(' ')
      .map(singularizar)
      .filter((t) => !STOPWORDS.has(t) && (t.length >= 2 || /\d/.test(t)));
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    const m = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
    for (let i = 0; i <= a.length; i += 1) m[i][0] = i;
    for (let j = 0; j <= b.length; j += 1) m[0][j] = j;
    for (let i = 1; i <= a.length; i += 1) {
      for (let j = 1; j <= b.length; j += 1) {
        const c = a[i - 1] === b[j - 1] ? 0 : 1;
        m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + c);
      }
    }
    return m[a.length][b.length];
  }

  function buscarCandidatosNoCatalogo(termo, limite = 10) {
    const buscaNorm = normalizarBusca(termo);
    const tokensBusca = tokenizar(termo);
    if (!buscaNorm || tokensBusca.length === 0) return [];

    const exatos = [];
    const parciais = [];

    for (const prod of CATALOGO_DEMO) {
      const nomeNorm = normalizarBusca(prod.nome);
      const sins = (prod.sinonimos || []).map(normalizarBusca);
      let pts = 0;

      if (sins.some((s) => s === buscaNorm || singularizar(s) === singularizar(buscaNorm))) pts += 100;
      if (nomeNorm.includes(buscaNorm)) pts += 60;

      const textoCat = [nomeNorm, ...sins].join(' ');
      const tokensCat = new Set(tokenizar(textoCat));

      let achados = 0;
      const faltantes = [];
      for (const t of tokensBusca) {
        let ok = tokensCat.has(t) || textoCat.includes(t);
        if (!ok && !/\d/.test(t) && t.length >= 4) {
          for (const tc of tokensCat) {
            if (!/\d/.test(tc) && levenshtein(t, tc) <= (t.length >= 7 ? 2 : 1)) {
              ok = true;
              break;
            }
          }
        }
        if (ok) achados += 1;
        else faltantes.push(t);
      }

      const faltouNum = faltantes.some((t) => /\d/.test(t));
      if (achados === tokensBusca.length) {
        pts += 45 + achados * 12;
        exatos.push({ pts, prod });
      } else if (!faltouNum && tokensBusca.length >= 2 && achados >= tokensBusca.length - 1 && pts >= 30) {
        pts += achados * 10;
        parciais.push({ pts, prod });
      }
    }

    const lista = exatos.length > 0 ? exatos : parciais;
    lista.sort((a, b) => b.pts - a.pts);
    return lista.slice(0, limite).map((c) => c.prod);
  }

  function contemPalavra(textoNorm, palavraNorm) {
    const esc = palavraNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|\\s)${esc}(?:$|\\s)`).test(textoNorm);
  }

  function sugerirComplementares(itens) {
    const textos = itens.map((i) => normalizarBusca(`${i.nome || ''} ${i.termoBuscado || ''}`).replace(/[^a-z0-9\s]/g, ' ')).join(' | ');
    const usados = new Set();
    const out = [];
    for (const r of REGRAS_COMPLEMENTARES) {
      if (!r.gatilho.some((g) => contemPalavra(textos, normalizarBusca(g)))) continue;
      for (const s of r.sugestoes) {
        const norm = normalizarBusca(s.termoBusca);
        const jaTem = contemPalavra(textos, norm) || norm.split(' ').every((p) => p.length > 3 && contemPalavra(textos, p));
        if (!jaTem && !usados.has(s.termoBusca)) {
          usados.add(s.termoBusca);
          out.push(s);
        }
      }
    }
    return out.slice(0, 4);
  }

  function gerarOrcamentoOffline(texto, apelidosBalcao = {}) {
    let limpo = String(texto || '').trim();
    for (let i = 0; i < 4; i += 1) {
      for (const rx of PREFIXOS) limpo = limpo.replace(rx, '').trim();
    }

    const segmentos = limpo
      .split(/\r?\n|;|\+|,(?!\d)|\s+e\s+(?=(?:\d+(?:[.,]\d+)?|um|uma|dois|duas|tr[eê]s|quatro|cinco|dez|(?:meio|meia)(?!\s+de\b))\s+[a-zA-ZÀ-ÿ])/i)
      .map((s) => s.trim())
      .filter(Boolean);

    const extraidos = [];
    for (const segOrig of segmentos) {
      let seg = segOrig.replace(/^[-*•]+\s*/, '').trim();
      for (const rx of PREFIXOS) seg = seg.replace(rx, '').trim();
      if (!seg) continue;

      const extIni = extrairQtdInicio(seg);
      if (extIni) {
        const termo = limparTermo(extIni.restante);
        if (Number.isFinite(extIni.quantidade) && extIni.quantidade > 0 && termo.length >= 2) {
          extraidos.push({ termo, quantidade: extIni.quantidade, unidadePedida: extIni.unidadePedida, textoOriginal: segOrig });
          continue;
        }
      }

      const mFim = seg.match(/^(.+?)\s+(?:x\s*)?(\d+(?:[.,]\d+)?)(?:\s+(?:un|und|unid|sacos?|sc|barras?|latas?|caixas?|cx|rolos?|metros?|mts?|p[cç]s?|pe[cç]as?))?$/i);
      if (mFim && !/\d\s*(?:mm|cm|m|kg|k|l|w|a|v|")$/i.test(seg) && !/(?:1\/2|3\/4|3\/8|1\/4)$/.test(seg)) {
        const qtd = Number(mFim[2].replace(',', '.'));
        const termo = limparTermo(mFim[1]);
        if (Number.isFinite(qtd) && qtd > 0 && termo.length >= 2) {
          extraidos.push({ termo, quantidade: qtd, unidadePedida: detectarUnidade(mFim[0]), textoOriginal: segOrig });
          continue;
        }
      }

      const termo = limparTermo(seg);
      if (termo.length >= 2) {
        extraidos.push({ termo, quantidade: 1, unidadePedida: detectarUnidade(seg), textoOriginal: segOrig });
      }
    }

    if (extraidos.length === 0) {
      throw new Error('Não foi possível identificar nenhum produto ou quantidade no texto informado.');
    }

    const itens = extraidos.map((item) => {
      let candidatos = buscarCandidatosNoCatalogo(item.termo, 10);
      const chaveMem = normalizarBusca(item.termo);
      const pref = apelidosBalcao?.[chaveMem];
      let aprendidoDaLoja = false;

      if (pref) {
        const idx = candidatos.findIndex((c) => c.id === pref.produtoId || normalizarBusca(c.nome) === normalizarBusca(pref.produtoNome));
        if (idx >= 0) {
          const [p] = candidatos.splice(idx, 1);
          candidatos.unshift(p);
          aprendidoDaLoja = true;
        } else {
          const porPref = buscarCandidatosNoCatalogo(pref.produtoNome, 5);
          if (porPref.length > 0) {
            candidatos = porPref;
            aprendidoDaLoja = true;
          }
        }
      }

      const prod = candidatos[0];
      if (!prod) {
        return {
          encontrado: false,
          termoBuscado: item.termo,
          textoOriginal: item.textoOriginal,
          quantidadePedida: item.quantidade,
          aviso: 'produto não encontrado, revise'
        };
      }

      const subtotal = Math.round((prod.preco * item.quantidade + Number.EPSILON) * 100) / 100;
      const estoqueSuficiente = prod.estoque >= item.quantidade;
      let avisoUnidade = null;
      if (item.unidadePedida === 'm2' && prod.unidade === 'cx' && prod.m2PorUnidade) {
        const caixas = Math.ceil(item.quantidade / prod.m2PorUnidade);
        avisoUnidade = `Cliente pediu ${item.quantidade} m², mas a loja vende por caixa (${prod.m2PorUnidade} m²/cx → ${caixas} cx)`;
      }

      return {
        encontrado: true,
        id: prod.id,
        nome: prod.nome,
        unidade: prod.unidade,
        termoBuscado: item.termo,
        textoOriginal: item.textoOriginal,
        quantidadePedida: item.quantidade,
        precoUnitario: prod.preco,
        subtotal,
        estoqueDisponivel: prod.estoque,
        estoqueSuficiente,
        aprendidoDaLoja,
        avisoUnidade,
        aviso: estoqueSuficiente ? null : `estoque insuficiente: só tem ${prod.estoque}`,
        alternativas: candidatos.map((c) => ({
          id: c.id,
          nome: c.nome,
          unidade: c.unidade,
          m2PorUnidade: c.m2PorUnidade || null,
          precoUnitario: c.preco,
          estoqueDisponivel: c.estoque
        }))
      };
    });

    const encontrados = itens.filter((i) => i.encontrado);
    const totalGeral = Math.round((encontrados.reduce((acc, i) => acc + i.subtotal, 0) + Number.EPSILON) * 100) / 100;
    const hoje = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());

    return {
      sucesso: true,
      modo: 'demo-offline',
      motorParser: 'local',
      dataEmissao: hoje,
      totalGeral,
      itens,
      produtosEncontrados: encontrados,
      sugestoesComplementares: sugerirComplementares(itens),
      resumo: {
        totalItensSolicitados: itens.length,
        totalEncontrados: encontrados.length,
        totalNaoEncontrados: itens.length - encontrados.length,
        possuiEstoqueInsuficiente: encontrados.some((i) => !i.estoqueSuficiente)
      }
    };
  }

  globalScope.gerarOrcamentoOffline = gerarOrcamentoOffline;
})(typeof window !== 'undefined' ? window : globalThis);
