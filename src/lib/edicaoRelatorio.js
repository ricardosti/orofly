// Contas da edição de relatório pelo painel (Rodolfo, 01/12/2026):
//  - o editor talhão por talhão do "Editar" (linhasTalhoes / aplicarLinhasTalhoes);
//  - a soma de dias de um mesmo talhão num relatório só (juntarDias), pro PDF Cliente, o Word e
//    o Formulário Nardini — inclusive dias que NÃO foram ligados pelo "Continuar hoje"
//    (candidatosParaSomar): o piloto abriu um voo novo no dia seguinte pro resto do talhão.
//
// Formato que o app grava (PilotApp → montarPayload), e que aqui se mantém:
//  - area_feita_detalhe [{ talhao, area_feita, fechado }]: o que o voo PERCORREU no talhão
//    (aplicada + bordadura + não aplicada); `fechado` = talhão concluído. A marca `fechado` é o
//    que faz o rateio usar o número digitado (rateioPorTalhao, pdf.js) em vez de dividir a área
//    pelo tamanho dos talhões — por isso ela não pode se perder.
//  - bordadura_detalhe [{ talhao, bordadura }]
//  - nao_aplicada_detalhe [{ talhao, area, motivo }]: motivo que não é bordadura (obstáculo,
//    vento, "Outro"…); sempre array.
//  - com UM talhão só, o app grava o total em area_feita/bordadura e deixa os detalhes nulos.

import { rateioPorTalhao, areaLiquida } from './pdf'

export const MOTIVOS_NAO_APLICADA = ['Obstáculo / Fiação', 'Vento / Condição Climática', 'Fim do Insumo / Calda', 'Problema Técnico / Bateria', 'Outro']

const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isNaN(n) ? 0 : n }
const r2 = v => +Number(v || 0).toFixed(2)
const norm = s => (s || '').trim().toLowerCase().replace(/\s+/g, ' ')
export const talhoesDe = rel => String(rel?.localizacao || '').split(',').map(s => s.trim()).filter(Boolean)

// ── Editor talhão por talhão ─────────────────────────────────────────────────────────────────
// Uma linha por talhão: { nome, feito, bordadura, naoAplicada: [{ area, motivo }], fechado }.
// Números como texto (o que está no campo); a conta usa num().
// `cadastro` = { nome do talhão: área cadastrada }. Só é usado em registro antigo de vários
// talhões SEM detalhe: aí as linhas abrem com a mesma divisão por tamanho que o formulário já
// faz (rateioPorTalhao) — abrir com zero e salvar apagaria a área do voo.
export function linhasTalhoes(rel, { cadastro = {} } = {}) {
  const nomes = talhoesDe(rel)
  const unico = nomes.length === 1
  const det = Array.isArray(rel.area_feita_detalhe) ? rel.area_feita_detalhe : []
  const bordDet = Array.isArray(rel.bordadura_detalhe) ? rel.bordadura_detalhe : []
  const naDet = Array.isArray(rel.nao_aplicada_detalhe) ? rel.nao_aplicada_detalhe : []
  const finalizado = rel.status === 'finalizado'
  const semDetalhe = !unico && nomes.length > 1 && !det.length && (num(rel.area_feita) > 0 || num(rel.area_ha) > 0)
  const rateio = semDetalhe ? rateioPorTalhao(rel, cadastro) : {}
  return nomes.map(nome => {
    const d = det.find(x => x?.talhao === nome)
    const b = bordDet.find(x => x?.talhao === nome)
    const parte = rateio[nome]
    const feito = d ? d.area_feita : unico ? (rel.area_feita ?? rel.area_ha) : parte ? r2(parte.area + parte.bordadura) : ''
    const bord = b ? b.bordadura : (unico && !bordDet.length ? rel.bordadura : parte && !bordDet.length ? r2(parte.bordadura) : '')
    const nas = naDet.filter(x => x && (x.talhao === nome || (!x.talhao && unico)))
      .map(x => ({ area: String(x.area ?? ''), motivo: x.motivo || 'Outro' }))
    return {
      nome,
      feito: feito == null ? '' : String(feito),
      bordadura: bord == null || num(bord) === 0 ? '' : String(bord),
      naoAplicada: nas,
      fechado: d && typeof d.fechado === 'boolean' ? d.fechado : finalizado,
    }
  })
}

// Aplicada de uma linha = percorrido − bordadura − não aplicada (nunca negativa).
export const aplicadaDaLinha = l => Math.max(0, r2(num(l.feito) - num(l.bordadura) - (l.naoAplicada || []).reduce((a, x) => a + num(x.area), 0)))

// Área aplicada do relatório, talhão a talhão quando há detalhe (o campo "área feita" pode estar
// diferente dele); registro antigo de vários talhões sem detalhe: a área líquida de sempre.
export function areaAplicadaDoRel(rel) {
  const nomes = talhoesDe(rel)
  const temDetalhe = Array.isArray(rel.area_feita_detalhe) && rel.area_feita_detalhe.length
  if (nomes.length > 1 && !temDetalhe) return r2(areaLiquida(rel))
  return r2(linhasTalhoes(rel).reduce((a, l) => a + aplicadaDaLinha(l), 0))
}

// As linhas viram os campos do relatório, no formato do app. Totais recalculados: era o que
// desandava — "Área FEITA" de 17,22 com o detalhe somando 13,16 (Sítio São Francisco, 29/11).
export function aplicarLinhasTalhoes(linhas) {
  const ls = (linhas || []).filter(l => String(l.nome || '').trim())
  const varios = ls.length > 1
  const feitoTotal = r2(ls.reduce((a, l) => a + num(l.feito), 0))
  const bordTotal = r2(ls.reduce((a, l) => a + num(l.bordadura), 0))
  const naoAplicada = ls.flatMap(l => (l.naoAplicada || [])
    .filter(x => num(x.area) > 0 && x.motivo && x.motivo !== 'Bordadura')
    .map(x => ({ talhao: l.nome.trim(), area: r2(num(x.area)), motivo: x.motivo })))
  // Lista vazia vira null, como o app grava.
  const ouNulo = arr => (arr.length ? arr : null)
  return {
    localizacao: ls.map(l => l.nome.trim()).join(', '),
    area_feita: ls.length ? feitoTotal : null,
    bordadura: bordTotal > 0 ? String(bordTotal) : null,
    area_feita_detalhe: varios
      ? ouNulo(ls.filter(l => num(l.feito) > 0).map(l => ({ talhao: l.nome.trim(), area_feita: r2(num(l.feito)), fechado: !!l.fechado })))
      : null,
    bordadura_detalhe: varios ? ouNulo(ls.filter(l => num(l.bordadura) > 0).map(l => ({ talhao: l.nome.trim(), bordadura: r2(num(l.bordadura)) }))) : null,
    nao_aplicada_detalhe: naoAplicada,
  }
}

// ── Soma de dias ─────────────────────────────────────────────────────────────────────────────
// Detalhe por talhão de UM dia, no formato do app. Relatório de um talhão só (sem detalhe)
// vira uma linha com o total; vários talhões sem detalhe (registro antigo) não dá pra separar.
function detalheDoDia(r) {
  const nomes = talhoesDe(r)
  const det = Array.isArray(r.area_feita_detalhe) ? r.area_feita_detalhe.filter(d => d?.talhao) : []
  if (det.length) return det.map(d => ({ talhao: d.talhao, area_feita: num(d.area_feita), fechado: d.fechado === true }))
  if (nomes.length === 1) {
    const feito = num(r.area_feita) > 0 ? num(r.area_feita) : num(r.area_ha)
    return [{ talhao: nomes[0], area_feita: feito, fechado: r.status === 'finalizado' }]
  }
  return null
}
function bordaduraDoDia(r) {
  const det = Array.isArray(r.bordadura_detalhe) ? r.bordadura_detalhe.filter(d => d?.talhao) : []
  if (det.length) return det.map(d => ({ talhao: d.talhao, bordadura: num(d.bordadura) }))
  const nomes = talhoesDe(r)
  return nomes.length === 1 && num(r.bordadura) > 0 ? [{ talhao: nomes[0], bordadura: num(r.bordadura) }] : []
}

// Talhão feito em mais de um dia: os dias viram um relatório só — áreas somadas talhão a talhão
// (com a marca de concluído), do início do primeiro ao fim do último, clima de início do
// primeiro e de fim do último. O total feito de cada dia vem do detalhe quando há (o campo
// "área feita" pode ter sido digitado diferente dele).
export function juntarDias(dias) {
  const ord = [...dias].sort((a, b) => new Date(a.dt_inicio || a.created_at) - new Date(b.dt_inicio || b.created_at))
  const pri = ord[0], ult = ord[ord.length - 1]
  const detalhes = ord.map(detalheDoDia)
  const todosComDetalhe = detalhes.every(Boolean)
  const percorridoDoDia = (r, i) => detalhes[i] ? detalhes[i].reduce((a, d) => a + d.area_feita, 0) : (num(r.area_feita) > 0 ? num(r.area_feita) : num(r.area_ha))
  const area = r2(ord.reduce((a, r, i) => a + percorridoDoDia(r, i), 0))
  // Talhão a talhão, na ordem em que aparecem; concluído se algum dia o concluiu.
  const feitoPorTalhao = new Map()
  if (todosComDetalhe) detalhes.flat().forEach(d => {
    const x = feitoPorTalhao.get(d.talhao) || { talhao: d.talhao, area_feita: 0, fechado: false }
    x.area_feita = r2(x.area_feita + d.area_feita)
    x.fechado = x.fechado || d.fechado
    feitoPorTalhao.set(d.talhao, x)
  })
  const bordPorTalhao = new Map()
  ord.flatMap(bordaduraDoDia).forEach(d => bordPorTalhao.set(d.talhao, r2((bordPorTalhao.get(d.talhao) || 0) + d.bordadura)))
  const bord = r2([...bordPorTalhao.values()].reduce((a, v) => a + v, 0)) || r2(ord.reduce((a, r) => a + num(r.bordadura), 0))
  const fim = Object.fromEntries(Object.keys(ult).filter(k => k.endsWith('_f')).map(k => [k, ult[k]]))
  const ini = Object.fromEntries(Object.keys(pri).filter(k => k.endsWith('_i')).map(k => [k, pri[k]]))
  const fotos = r => Array.isArray(r.obs_fotos_urls) ? r.obs_fotos_urls : []
  const nomes = [...new Set(ord.flatMap(talhoesDe))]
  return {
    ...ult, ...ini, ...fim,
    dt_inicio: pri.dt_inicio, dt_fim: ult.dt_fim,
    area_ha: String(area), area_feita: area, area_total_aplicada: null, area_deduzida: area,
    bordadura: bord || null,
    area_feita_detalhe: feitoPorTalhao.size && nomes.length > 1 ? [...feitoPorTalhao.values()] : null,
    bordadura_detalhe: bordPorTalhao.size && nomes.length > 1 ? [...bordPorTalhao.entries()].map(([talhao, bordadura]) => ({ talhao, bordadura })) : null,
    nao_aplicada_detalhe: ord.flatMap(r => r.nao_aplicada_detalhe || []),
    localizacao: nomes.join(', '),
    piloto_nome: [...new Set(ord.map(r => r.piloto_nome).filter(Boolean))].join(' / '),
    pausas: ord.flatMap(r => r.pausas || []),
    obs1: ord.map(r => r.obs1).filter(Boolean).join(' · '),
    obs_fotos_urls: [fotos(ult)[0] || fotos(pri)[0] || null, fotos(pri)[1] || null, fotos(ult)[2] || null],
    compartilhado: false,
    status: ult.status,
  }
}

// Outros relatórios que podem ser do mesmo serviço: mesmo cliente e fazenda, finalizado ou
// parcial, até `dias` de distância. `comum` = tem talhão em comum (é o que indica o mesmo talhão
// terminado em outro voo, como o 003/004 do Sítio São Francisco em 29 e 30/11).
export function candidatosParaSomar(rel, relatorios, { dias = 7 } = {}) {
  if (!norm(rel?.fazenda)) return []
  const t0 = new Date(rel.dt_inicio || rel.created_at).getTime()
  const meus = new Set(talhoesDe(rel))
  return (relatorios || [])
    .filter(r => r && r.id !== rel.id && !r.teste && ['finalizado', 'pausado_dia'].includes(r.status)
      && norm(r.cliente) === norm(rel.cliente) && norm(r.fazenda) === norm(rel.fazenda)
      && Math.abs(new Date(r.dt_inicio || r.created_at).getTime() - t0) <= dias * 86400000)
    .map(r => ({ rel: r, comum: talhoesDe(r).some(t => meus.has(t)) }))
    .sort((a, b) => new Date(a.rel.dt_inicio || a.rel.created_at) - new Date(b.rel.dt_inicio || b.rel.created_at))
}
