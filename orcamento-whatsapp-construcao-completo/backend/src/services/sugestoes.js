/**
 * Engine de venda casada / itens complementares de obra.
 * Usa correspondência por palavra inteira para evitar falsos positivos (ex: "te" dentro de "interna").
 */

const REGRAS_COMPLEMENTARES = [
  {
    gatilho: ['joelho', 'cotovelo', 'te', 'registro', 'cano', 'tubo', 'luva'],
    sugestoes: [
      { termoBusca: 'fita veda rosca', rotulo: 'Fita Veda-Rosca', motivo: 'Complementa conexões hidráulicas' },
      { termoBusca: 'cola pvc', rotulo: 'Cola / Adesivo PVC', motivo: 'Necessário para tubos e conexões soldáveis' }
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
      { termoBusca: 'areia', rotulo: 'Areia Média (m³)', motivo: 'Base para massa de assentamento/reboco' },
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

function textoNormalizado(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function contemPalavra(textoNorm, palavraNorm) {
  const rx = new RegExp(`(?:^|\\s)${palavraNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|\\s)`);
  return rx.test(textoNorm);
}

function sugerirItensComplementares(itens) {
  if (!Array.isArray(itens) || itens.length === 0) return [];

  const textosNoPedido = itens
    .map((i) => textoNormalizado(`${i.nome || ''} ${i.termoBuscado || ''}`))
    .join(' | ');

  const jaAdicionadas = new Set();
  const resultado = [];

  for (const regra of REGRAS_COMPLEMENTARES) {
    const ativou = regra.gatilho.some((palavra) => contemPalavra(textosNoPedido, textoNormalizado(palavra)));
    if (!ativou) continue;

    for (const sug of regra.sugestoes) {
      const buscaNorm = textoNormalizado(sug.termoBusca);
      const jaTemNoPedido = contemPalavra(textosNoPedido, buscaNorm)
        || buscaNorm.split(' ').every((p) => p.length > 3 && contemPalavra(textosNoPedido, p));

      if (!jaTemNoPedido && !jaAdicionadas.has(sug.termoBusca)) {
        jaAdicionadas.add(sug.termoBusca);
        resultado.push(sug);
      }
    }
  }

  return resultado.slice(0, 4);
}

module.exports = {
  sugerirItensComplementares
};
