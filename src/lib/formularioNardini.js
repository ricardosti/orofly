// Formulário da Usina Nardini — "Formulário de Aplicação Aérea — Via de Campo".
//
// É o papel que o piloto preenchia à mão no campo (Pastor, 15/10/2026: "igualzinho, escrito
// nardini acima"). Aqui ele sai preenchido com os dados do voo, no mesmo layout: identificação,
// talhões aplicados, resumo de área, produtos, condições e assinatura.
//
// Duas partes de propósito: `dadosFormularioNardini` só faz conta (dá pra conferir no Node com
// um voo real, como foi feito com o de 11/10 — 12,92 programados, 12,52 aplicados, VANTACOR
// 0,438 L) e `gerarFormularioNardini` só desenha.

import jsPDF from 'jspdf'
import { rateioPorTalhao, calcularGastoProdutos, areaLiquida, LOGO_B64, empresaAtual } from './pdf'
import { formatarDose, formatarTotalProduto, totalProduto } from './calda'

export function ehClienteNardini(cliente) {
  return /nardini/i.test(cliente || '')
}

const num = (v, casas) => (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
const ha = v => num(v, 2)

// "Área não aplicada em 001 (0,20 ha): Obstáculo / Fiação" é o texto que o Passo 5 grava na
// Observação quando o motivo não é bordadura (com vários talhões leva o "em <talhão>"; com um só,
// não). Versões antigas gravavam "0.2" com ponto.
const RE_NAO_APLICADA = /^Área não aplicada(?: em (.+?))? \(([\d.,]+) ha\): (.+)$/

function motivosDaObservacao(texto) {
  const motivos = []
  const resto = []
  String(texto || '').split('\n').forEach(linha => {
    const m = linha.trim().match(RE_NAO_APLICADA)
    if (m) motivos.push({ talhao: m[1] ? m[1].trim() : null, qtd: parseFloat(m[2].replace(',', '.')) || 0, motivo: m[3].trim() })
    else if (linha.trim()) resto.push(linha.trim())
  })
  return { motivos, resto }
}

function dataLocal(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
}

// "16/12 a 17/12/2026"; com ano diferente, as duas datas inteiras.
const intervaloDatas = (a, b) => a.slice(6) === b.slice(6) ? `${a.slice(0, 5)} a ${b}` : `${a} a ${b}`

// Mesma mistura = mesmos produtos com as mesmas doses, em qualquer ordem.
const chaveMistura = r => JSON.stringify((Array.isArray(r?.produtos) ? r.produtos : []).filter(Boolean)
  .map(p => (typeof p === 'string' ? p : JSON.stringify(p)).trim().toLowerCase()).sort())
export const misturasDiferentes = voos => new Set((voos || []).map(chaveMistura)).size > 1

// Uma linha de produto do formulário, a partir do calcularGastoProdutos.
const linhaProduto = (g, total) => ({
  nome: g.nome,
  dose: g.dose != null ? formatarDose(g.dose) : '',
  qtd: total != null ? formatarTotalProduto(total) : '',
  total,
  unidade: (g.unidade || 'L').toUpperCase(),
})

// Voos com misturas diferentes: cada produto sai pela área dos voos em que foi usado. Soma a área
// aplicada desses voos por produto e dose, e faz dose × área uma vez só no fim (somar os totais já
// arredondados de cada voo desviava a 3ª casa). A mesma dose em voos diferentes vira uma linha só.
function produtosVooAVoo(voos, opts) {
  const porChave = new Map()
  voos.forEach(v => {
    const area = dadosFormularioNardini(v, opts).resumo.aplicada
    calcularGastoProdutos(v.produtos || [], area).filter(g => g.nome).forEach(g => {
      const k = [g.nome.trim().toLowerCase(), g.dose, (g.unidade || 'L').toUpperCase()].join('|')
      const x = porChave.get(k) || { g, area: 0 }
      x.area += area
      porChave.set(k, x)
    })
  })
  return [...porChave.values()].map(({ g, area }) => linhaProduto(g, g.dose != null ? totalProduto(g.dose, area) : null))
}

// As linhas de talhão de UM voo, do jeito que o voo foi lançado: com detalhe por talhão, o que o
// piloto pôs em cada um; sem detalhe, o voo rateado pelos tamanhos do cadastro (rateioPorTalhao).
// Cada linha leva a área aplicada, a percorrida, os motivos da área não aplicada (com a área de
// cada um) e se o voo deixou o talhão aberto — é o que a junção de voos soma (juntarLinhas).
function linhasDoVoo(rel, cadastro) {
  const nomes = (rel.localizacao || '').split(',').map(s => s.trim()).filter(Boolean)
  const rateio = rateioPorTalhao(rel, cadastro)
  const obs = motivosDaObservacao(rel.obs1)
  const parcial = rel.status === 'pausado_dia'
  // Voo salvo a partir da v10.9 traz a área não aplicada por motivo num campo próprio (sempre
  // array, mesmo vazio). Aí ele vale, e as linhas "Área não aplicada…" da Observação são só
  // texto. Voo antigo (nulo): o motivo continua vindo do texto, como antes.
  const detalhe = Array.isArray(rel.nao_aplicada_detalhe) ? rel.nao_aplicada_detalhe : null
  const fechados = {}
  ;(rel.area_feita_detalhe || []).forEach(d => { if (typeof d?.fechado === 'boolean') fechados[d.talhao] = d.fechado })

  return nomes.map(nome => {
    const parte = rateio[nome] || { area: 0, bordadura: 0 }
    const bord = +(parte.bordadura || 0).toFixed(2)
    // "Outro" (pedido do Pastor, 19/10/2026): a área sai do aplicado e entra na diferença,
    // como a bordadura, mas a observação do talhão fica em branco. Vale também pras linhas
    // "…: Outro" de voos antigos.
    const outros = (detalhe
      ? detalhe.filter(d => d.talhao === nome || (!d.talhao && nomes.length === 1))
          .map(d => ({ motivo: d.motivo, qtd: parseFloat(d.area) || 0 }))
      : obs.motivos.filter(m => m.talhao === nome || (!m.talhao && nomes.length === 1)))
      .map(m => m.motivo === 'Outro' ? { ...m, motivo: '' } : m)
    // Motivo que não é bordadura (obstáculo, vento…) o app guarda só como texto, e a área
    // continua dentro do aplicado no relatório normal. No formulário ela SAI do aplicado: é
    // a "Diferença" que a Nardini quer ver explicada, como o piloto fazia no papel.
    const qtdOutros = outros.reduce((a, m) => a + m.qtd, 0)
    const aplicada = Math.max(0, +(parte.area - qtdOutros).toFixed(2))
    const motivos = []
    if (bord > 0.005) motivos.push({ motivo: 'Bordadura', qtd: bord })
    outros.forEach(m => motivos.push({ motivo: m.motivo, qtd: m.qtd }))
    return { nome, aplicada, percorrida: +(parte.area + bord).toFixed(2), motivos, aberto: parcial || fechados[nome] === false }
  })
}

// A linha que sai no formulário: área do cadastro (sem cadastro, a percorrida), diferença, o
// "Restante fica para outro voo" quando o talhão ficou aberto, e o texto da observação.
function linhaTalhao({ nome, aplicada, percorrida, motivos, aberto }, cadastro) {
  const areaTalhao = cadastro[nome] > 0 ? cadastro[nome] : percorrida
  const diferenca = Math.max(0, +(areaTalhao - aplicada).toFixed(2))
  const ms = [...motivos]
  const explicado = ms.reduce((a, m) => a + m.qtd, 0)
  const sobra = +(diferenca - explicado).toFixed(2)
  if (sobra > 0.05 && aberto) ms.push({ motivo: 'Restante fica para outro voo', qtd: sobra })
  const comTexto = ms.filter(m => m.motivo)
  const observacao = comTexto.map(m => comTexto.length > 1 || m.qtd > 0 ? `${m.motivo} (${ha(m.qtd)} ha)` : m.motivo).join(' · ')
  return { nome, areaTalhao, aplicada, diferenca, observacao, motivos: comTexto.map(m => m.motivo) }
}

// Vários voos: soma as linhas de cada voo talhão a talhão — a folha juntada é a soma dos
// formulários de cada voo. Na v13.7 ela vinha do juntarDias, que, com UM voo de vários
// talhões sem detalhe, jogava fora o detalhe de todos e rateava o total pelo cadastro: na
// Fazenda Estrela (Rodolfo, 18/12/2026) o 014 saiu com 2,94 ha num talhão de 2,37 e as
// bordaduras viraram fatias iguais em todos os talhões. `aberto`: vale o último voo do talhão.
function juntarLinhas(listas) {
  const por = new Map()
  listas.forEach(lista => lista.forEach(l => {
    const x = por.get(l.nome) || { nome: l.nome, aplicada: 0, percorrida: 0, motivos: [], aberto: false }
    x.aplicada += l.aplicada
    x.percorrida += l.percorrida
    l.motivos.forEach(m => { const y = x.motivos.find(k => k.motivo === m.motivo); if (y) y.qtd += m.qtd; else x.motivos.push({ ...m }) })
    x.aberto = l.aberto
    por.set(l.nome, x)
  }))
  return [...por.values()].map(x => ({ ...x, aplicada: +x.aplicada.toFixed(2), percorrida: +x.percorrida.toFixed(2),
    motivos: x.motivos.map(m => ({ ...m, qtd: +m.qtd.toFixed(2) })) }))
}

// Talhões que, somando os voos, passam da área do cadastro: sinal de voo repetido. Na Fazenda
// Estrela (18/12/2026) um voo de 16/12, finalizado dois dias depois, repetia os talhões 004, 008,
// 009 e 010, que já estavam em outros voos. A janela de juntar voos avisa antes de gerar.
export function talhoesAcimaDaArea(voos, talhoesCatalogo = []) {
  const cadastro = {}
  talhoesCatalogo.forEach(t => { cadastro[t.nome] = parseFloat(t.area_ha) || 0 })
  const listas = (voos || []).map(v => linhasDoVoo(v, cadastro))
  const vezes = {}
  listas.flat().forEach(l => { vezes[l.nome] = (vezes[l.nome] || 0) + 1 })
  return juntarLinhas(listas)
    .filter(l => vezes[l.nome] > 1 && cadastro[l.nome] > 0 && l.aplicada > cadastro[l.nome] * 1.02 + 0.1)
    .map(l => ({ nome: l.nome, aplicada: l.aplicada, area: cadastro[l.nome], voos: vezes[l.nome] }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))
}

// `talhoesCatalogo`: [{ nome, area_ha }] dos talhões da fazenda. `idFazenda`: o código da fazenda
// no cadastro (o "Código da fazenda" do formulário).
//
// `voos`: vários voos numa folha só (Rodolfo, 18/12/2026 — os 6 voos da Fazenda Estrela de 17/12,
// cada um num talhão, saíam em 6 formulários). O `rel` já chega juntado (juntarDias, em
// edicaoRelatorio.js) e `voos` são os relatórios de origem. Com eles:
//  - voos de dias diferentes: a data vira "16/12 a 17/12/2026";
//  - a OS junta as dos voos ("19399 / 19400", como já se escreve no cadastro da fazenda);
//  - as observações vêm de todos os voos (o juntado guarda a 2ª observação só do último);
//  - os talhões são a soma, talhão a talhão, das linhas de cada voo (juntarLinhas), em ordem de nome;
//  - misturas diferentes: os produtos saem voo a voo (produtosVooAVoo). O juntado carrega só os
//    produtos do último voo, e dose × área total daria a conta errada.
export function dadosFormularioNardini(rel, { talhoesCatalogo = [], idFazenda = '', osFazenda = '', voos = null } = {}) {
  const origem = Array.isArray(voos) && voos.length > 1
    ? [...voos].sort((a, b) => new Date(a.dt_inicio || a.created_at) - new Date(b.dt_inicio || b.created_at))
    : null
  const cadastro = {}
  talhoesCatalogo.forEach(t => { cadastro[t.nome] = parseFloat(t.area_ha) || 0 })
  const talhoes = origem
    ? juntarLinhas(origem.map(v => linhasDoVoo(v, cadastro))).map(l => linhaTalhao(l, cadastro))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))
    : linhasDoVoo(rel, cadastro).map(l => linhaTalhao(l, cadastro))

  const soma = k => +talhoes.reduce((a, t) => a + t[k], 0).toFixed(2)
  const areaAplicadaTotal = talhoes.length ? soma('aplicada') : areaLiquida(rel)
  const programada = talhoes.length ? soma('areaTalhao') : (parseFloat(rel.area_ha) || 0)
  // A diferença total é a soma da coluna Diferença (a área não aplicada de cada talhão), e não
  // programada − aplicada: um talhão com mais aplicado que a própria área entrava negativo e comia
  // a diferença dos outros. Na Fazenda Estrela (Rodolfo, 18/12/2026) o 008 estava em dois voos
  // (17,78 ha num talhão de 8,89) e o total saiu 2,81, com a coluna somando 11,70 de bordadura.
  const diferenca = talhoes.length ? soma('diferenca') : Math.max(0, +(programada - areaAplicadaTotal).toFixed(2))
  const motivoResumo = [...new Set(talhoes.flatMap(t => t.motivos))].join(', ')

  const produtos = origem && misturasDiferentes(origem)
    ? produtosVooAVoo(origem, { talhoesCatalogo, idFazenda, osFazenda })
    : calcularGastoProdutos(rel.produtos || [], areaAplicadaTotal).filter(g => g.nome).map(g => linhaProduto(g, g.total))
  const totaisPorUnidade = {}
  produtos.forEach(p => { if (p.total != null) totaisPorUnidade[p.unidade] = (totaisPorUnidade[p.unidade] || 0) + p.total })

  const temp = rel.temperatura_i || rel.temperatura_f
  const vento = rel.vento_i || rel.vento_f
  // Código de prestador da Orofly na Usina, sempre na primeira linha (Rodolfo, 14/11/2026).
  const linhasObs = r => [...motivosDaObservacao(r.obs1).resto, ...String(r.obs2 || '').split('\n').map(s => s.trim()).filter(Boolean)]
  const observacoes = [CODIGO_PRESTADOR_NARDINI, ...(origem ? [...new Set(origem.flatMap(linhasObs))] : linhasObs(rel))].join('\n')
  const datas = origem ? [...new Set(origem.map(v => dataLocal(v.dt_inicio || v.created_at)).filter(Boolean))] : []
  const osDosVoos = origem ? [...new Set(origem.map(v => String(v.os_cliente || '').trim()).filter(Boolean))].join(' / ') : ''

  return {
    data: datas.length > 1 ? intervaloDatas(datas[0], datas[datas.length - 1]) : dataLocal(rel.dt_inicio || rel.created_at),
    codigoFazenda: idFazenda || '',
    fazenda: rel.fazenda || '',
    // "Nº da O.S. e Operação" é a OS da usina (ex.: 19399): a que veio da fazenda pro voo
    // (relatorios.os_cliente) ou, em voo antigo, a que a fazenda tem hoje (16/11/2026). Sem OS
    // cadastrada sai em branco, pra eles preencherem (como era desde 20/10/2026). A OS do
    // Orofly continua no rodapé ("Preenchido pelo Orofly… (OS …)").
    os: osDosVoos || String(rel.os_cliente || osFazenda || '').trim(),
    piloto: rel.piloto_nome || '',
    talhoes,
    totalTalhoes: { areaTalhao: programada, aplicada: areaAplicadaTotal, diferenca },
    resumo: { programada, aplicada: areaAplicadaTotal, diferenca, motivo: diferenca > 0.005 ? motivoResumo : '' },
    produtos,
    totaisProdutos: Object.entries(totaisPorUnidade).map(([u, v]) => `${formatarTotalProduto(v)} ${u}`).join(' · '),
    temperatura: temp != null && temp !== '' && !isNaN(parseFloat(temp)) ? num(parseFloat(temp), 1) : '',
    vento: vento != null && vento !== '' && !isNaN(parseFloat(vento)) ? num(parseFloat(vento), 1) : '',
    observacoes,
  }
}

// ── Desenho (A4 retrato, no layout do papel) ───────────────────────────────────────
const PRETO = [17, 17, 17]
const CINZA_BARRA = [64, 64, 64]
const CINZA_CAB = [228, 228, 228]
const TINTA = [20, 45, 110] // o "preenchido", em azul-escuro, como caneta no papel

export const CODIGO_PRESTADOR_NARDINI = 'Rural - 33'

export function gerarFormularioNardini(rel, opts = {}) {
  const d = dadosFormularioNardini(rel, opts)
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const M = 12, W = 210 - 2 * M
  let y = 12

  // Cabeçalho preto: marca à esquerda, título à direita
  doc.setFillColor(...PRETO); doc.rect(M, y, W, 12, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.text('N', M + 4, y + 8.6)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(13); doc.text('nardini', M + 10.5, y + 8.2)
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5)
  doc.text('FORMULÁRIO DE APLICAÇÃO AÉREA — VIA DE CAMPO', M + W / 2 + 14, y + 7.8, { align: 'center' })
  y += 15

  const barra = (titulo) => {
    doc.setFillColor(...CINZA_BARRA); doc.rect(M, y, W, 6, 'F')
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5)
    doc.text(titulo, M + W / 2, y + 4.2, { align: 'center' })
    y += 6
  }
  const rotulo = (txt, x, yy) => { doc.setTextColor(...PRETO); doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.text(txt, x, yy) }
  const preenchido = (txt, x, yy, maxW, alinhar = 'left') => {
    doc.setTextColor(...TINTA); doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5)
    let t = String(txt || '')
    while (maxW && t.length > 1 && doc.getTextWidth(t) > maxW) t = t.slice(0, -1)
    if (t !== String(txt || '')) t = t.slice(0, -1) + '…'
    doc.text(t, x, yy, { align: alinhar })
  }
  const linhaBase = (x1, x2, yy) => { doc.setDrawColor(...PRETO); doc.setLineWidth(0.2); doc.line(x1, yy, x2, yy) }

  // ── IDENTIFICAÇÃO
  barra('IDENTIFICAÇÃO')
  y += 6
  rotulo('Data da aplicação:', M, y); linhaBase(M + 30, M + 110, y + 1); preenchido(d.data, M + 32, y, 76)
  rotulo('Código da fazenda:', M + 116, y); linhaBase(M + 146, M + W, y + 1); preenchido(d.codigoFazenda, M + 148, y, 40)
  y += 7
  rotulo('Fazenda / Sítio:', M, y); linhaBase(M + 30, M + W, y + 1); preenchido(d.fazenda, M + 32, y, W - 34)
  y += 7
  rotulo('Nº da O.S. e Operação:', M, y); linhaBase(M + 37, M + 110, y + 1); preenchido(d.os, M + 39, y, 69)
  // Piloto em branco, aqui e no quadro PILOTO: quem preenche é o Rodolfo. Com o nome (e a
  // assinatura) impressos, o formulário virava dedo-duro do piloto pra usina (21/10/2026).
  rotulo('Piloto Responsável:', M + 116, y); linhaBase(M + 146, M + W, y + 1)
  y += 5

  // Tabela genérica: colunas [{ titulo, w, alinhar }], linhas de strings
  const tabela = (cols, linhas, { minLinhas = 0, alturaLinha = 6, total = null } = {}) => {
    const xs = []; let x = M
    cols.forEach(c => { xs.push(x); x += c.w })
    doc.setDrawColor(...PRETO); doc.setLineWidth(0.25)
    // cabeçalho
    doc.setFillColor(...CINZA_CAB); doc.rect(M, y, W, 6, 'FD')
    doc.setTextColor(...PRETO); doc.setFont('helvetica', 'bold'); doc.setFontSize(7)
    cols.forEach((c, i) => { doc.text(c.titulo, xs[i] + c.w / 2, y + 4.1, { align: 'center' }); if (i) doc.line(xs[i], y, xs[i], y + 6) })
    y += 6
    const n = Math.max(minLinhas, linhas.length)
    for (let r = 0; r < n; r++) {
      doc.rect(M, y, W, alturaLinha)
      cols.forEach((c, i) => {
        if (i) doc.line(xs[i], y, xs[i], y + alturaLinha)
        const v = linhas[r]?.[i]
        if (v != null && v !== '') {
          const xT = c.alinhar === 'center' ? xs[i] + c.w / 2 : xs[i] + 2
          preenchido(v, xT, y + alturaLinha * 0.7, c.w - 4, c.alinhar === 'center' ? 'center' : 'left')
        }
      })
      y += alturaLinha
    }
    if (total) {
      doc.rect(M, y, W, alturaLinha)
      cols.forEach((c, i) => {
        if (i) doc.line(xs[i], y, xs[i], y + alturaLinha)
        const v = total[i]
        if (i === 0) { doc.setTextColor(...PRETO); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.text('TOTAL', xs[0] + c.w / 2, y + alturaLinha * 0.7, { align: 'center' }) }
        else if (v) preenchido(v, c.alinhar === 'center' ? xs[i] + c.w / 2 : xs[i] + 2, y + alturaLinha * 0.7, c.w - 4, c.alinhar === 'center' ? 'center' : 'left')
      })
      y += alturaLinha
    }
  }

  // ── TALHÕES APLICADOS (8 linhas como no papel; mais talhões, linhas mais baixas)
  y += 3
  const nT = d.talhoes.length
  barra(nT > 12 ? 'TALHÕES APLICADOS — áreas em ha' : 'TALHÕES APLICADOS')
  // Texto centralizado que encolhe (até 5,5 pt) e, se ainda não couber, corta com "…".
  const textoC = (t, x, yy, { cor = TINTA, negrito = false, tam = 8.5, maxW = 0 } = {}) => {
    doc.setTextColor(...cor); doc.setFont('helvetica', negrito ? 'bold' : 'normal'); doc.setFontSize(tam)
    let s = String(t)
    while (maxW && tam > 5.5 && doc.getTextWidth(s) > maxW) { tam -= 0.25; doc.setFontSize(tam) }
    while (maxW && s.length > 1 && doc.getTextWidth(s) > maxW) s = s.slice(0, -1)
    if (s !== String(t)) s = s.slice(0, -1) + '…'
    doc.text(s, x, yy, { align: 'center' })
  }
  // Blocos lado a lado, cada um com Talhão | Área | Aplicada | Diferença, preenchidos de cima
  // pra baixo (coluna 1 inteira, depois a 2…), como se lê uma lista.
  const blocosTalhoes = (lista, nCol, alt) => {
    const porCol = Math.ceil(lista.length / nCol), larg = W / nCol, w = larg / 4
    const tam = alt < 4.6 ? 7.5 : 8.5
    doc.setDrawColor(...PRETO); doc.setLineWidth(0.25)
    doc.setFillColor(...CINZA_CAB); doc.rect(M, y, W, 6, 'FD')
    for (let c = 0; c < nCol; c++) ['Talhão', 'Área', 'Aplicada', 'Diferença'].forEach((t, i) => {
      const x = M + c * larg + i * w
      textoC(t, x + w / 2, y + 4.1, { cor: PRETO, negrito: true, tam: 6.5, maxW: w - 1 })
      if (i || c) doc.line(x, y, x, y + 6)
    })
    y += 6
    for (let r = 0; r < porCol; r++) {
      doc.rect(M, y, W, alt)
      for (let c = 0; c < nCol; c++) {
        const t = lista[c * porCol + r]
        const vals = t ? [t.nome, ha(t.areaTalhao), ha(t.aplicada), t.diferenca > 0.005 ? ha(t.diferenca) : ''] : []
        for (let i = 0; i < 4; i++) {
          const x = M + c * larg + i * w
          if (i || c) { doc.setLineWidth(c && !i ? 0.5 : 0.25); doc.line(x, y, x, y + alt); doc.setLineWidth(0.25) }
          if (vals[i]) textoC(vals[i], x + w / 2, y + alt * 0.72, { tam, maxW: w - 1.5 })
        }
      }
      y += alt
    }
  }
  const linhaTotalTalhoes = () => {
    const tt = d.totalTalhoes
    doc.setDrawColor(...PRETO); doc.setLineWidth(0.25); doc.rect(M, y, W, 6)
    textoC('TOTAL', M + 20, y + 4.2, { cor: PRETO, negrito: true, tam: 7.5 })
    textoC(`Área: ${ha(tt.areaTalhao)} ha   ·   Aplicada: ${ha(tt.aplicada)} ha   ·   Diferença: ${tt.diferenca > 0.005 ? ha(tt.diferenca) : '0,00'} ha   ·   ${nT} talhões`, M + W / 2 + 10, y + 4.2, { tam: 9 })
    y += 6
  }
  let talhoesNaPagina2 = false
  if (nT <= 12) {
    tabela([
      { titulo: 'Talhão', w: 30, alinhar: 'center' },
      { titulo: 'Área do talhão (ha)', w: 24, alinhar: 'center' },
      { titulo: 'Área aplicada (ha)', w: 24, alinhar: 'center' },
      { titulo: 'Diferença (ha)', w: 24, alinhar: 'center' },
      { titulo: 'Observação do talhão', w: W - 102 },
    ], d.talhoes.map(t => [t.nome, ha(t.areaTalhao), ha(t.aplicada), t.diferenca > 0.005 ? ha(t.diferenca) : '', t.observacao]), {
      minLinhas: 8, alturaLinha: nT > 8 ? Math.max(4.2, 48 / nT) : 6,
      total: ['TOTAL', ha(d.totalTalhoes.areaTalhao), ha(d.totalTalhoes.aplicada), d.totalTalhoes.diferenca > 0.005 ? ha(d.totalTalhoes.diferenca) : '', ''],
    })
  } else {
    // Muitos talhões (a Caixa d'Água tem 51; Rodolfo, 14/11/2026): a tabela vira 2, 3 ou 4
    // blocos lado a lado, no que couber com linha de pelo menos 4 mm. O que vem depois da
    // tabela (resumo, produtos, condições, observações e piloto) tem altura conhecida, e a
    // folha termina em 287 mm (o rodapé sai em 290) — a tabela fica com o que sobra.
    // A observação de cada talhão vai pro quadro OBSERVAÇÕES ("Tal. 039: …").
    const resto = 21 + (21 + 6 * Math.max(6, d.produtos.length)) + 20 + 32 + 26
    const espacoLinhas = 287 - resto - y - 12 // 12 = cabeçalho + linha de TOTAL
    let escolha = null
    for (const nCol of [2, 3, 4]) {
      const alt = Math.min(5.5, espacoLinhas / Math.ceil(nT / nCol))
      if (alt >= 4) { escolha = { nCol, alt }; break }
    }
    if (escolha) {
      blocosTalhoes(d.talhoes, escolha.nCol, escolha.alt)
    } else {
      // Nem em 4 blocos cabe (mais de ~52 talhões): a lista inteira vai pra página 2 e aqui
      // fica só o total, pra assinatura não sair da folha.
      doc.setDrawColor(...PRETO); doc.setLineWidth(0.25); doc.rect(M, y, W, 7)
      textoC(`Lista dos ${nT} talhões, com a área de cada um, na página 2.`, M + W / 2, y + 4.7, { tam: 9 })
      y += 7
      talhoesNaPagina2 = true
    }
    linhaTotalTalhoes()
  }

  // ── RESUMO DE ÁREA
  y += 3
  barra('RESUMO DE ÁREA')
  const w4 = W / 4
  tabela([
    { titulo: 'Área total programada (ha)', w: w4, alinhar: 'center' },
    { titulo: 'Área total aplicada (ha)', w: w4, alinhar: 'center' },
    { titulo: 'Diferença de área (ha)', w: w4, alinhar: 'center' },
    { titulo: 'Motivo da diferença', w: w4, alinhar: 'center' },
  ], [[ha(d.resumo.programada), ha(d.resumo.aplicada), d.resumo.diferenca > 0.005 ? ha(d.resumo.diferenca) : '0,00', d.resumo.motivo]])

  // ── PRODUTOS UTILIZADOS
  y += 3
  barra('PRODUTOS UTILIZADOS')
  tabela([
    { titulo: 'Produto', w: 58 },
    { titulo: 'Dose / ha', w: 50, alinhar: 'center' },
    { titulo: 'Qtd. utilizada', w: 52, alinhar: 'center' },
    { titulo: 'Unidade', w: W - 160, alinhar: 'center' },
  ], d.produtos.map(p => [p.nome, p.dose, p.qtd, p.unidade]), {
    minLinhas: 6, total: ['TOTAL', '', d.totaisProdutos, ''],
  })

  // ── CONDIÇÕES OPERACIONAIS
  y += 3
  barra('CONDIÇÕES OPERACIONAIS')
  y += 6
  rotulo('Temperatura (°C):', M, y); linhaBase(M + 50, M + 100, y + 1); preenchido(d.temperatura, M + 75, y, 46, 'center')
  rotulo('Vento (km/h):', M + 116, y); linhaBase(M + 150, M + W, y + 1); preenchido(d.vento, M + 167, y, 30, 'center')
  y += 5

  // ── OBSERVAÇÕES
  y += 2
  barra('OBSERVAÇÕES')
  const altObs = 24
  doc.setDrawColor(...PRETO); doc.setLineWidth(0.25); doc.rect(M, y, W, altObs)
  // Empresa executora já impressa no canto do quadro: logo + nome (pedido do Rodolfo,
  // 20/10/2026). O texto das observações fica à esquerda, sem invadir.
  // Montado de baixo pra cima — CNPJ e telefone, a razão social (a fonte diminui até caber em
  // 2 linhas) e o logo no espaço que sobra. Com a razão social inteira o nome dava 3 linhas,
  // passava por cima do CNPJ e vazava do quadro (21/10/2026).
  const larguraEmpresa = 60
  const emp = empresaAtual() || {}
  const xEmp = M + W - larguraEmpresa, xMeio = xEmp + larguraEmpresa / 2, largTexto = larguraEmpresa - 4
  doc.setDrawColor(210, 210, 210); doc.setLineWidth(0.2); doc.line(xEmp, y + 2, xEmp, y + altObs - 2)
  let yBase = y + altObs - 2
  const cnpj = String(emp.cnpj || '').replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
  const linhaCad = [cnpj ? `CNPJ ${cnpj}` : null, emp.telefone || null].filter(Boolean).join(' · ')
  if (linhaCad) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6.3); doc.setTextColor(90, 90, 90)
    doc.text(doc.splitTextToSize(linhaCad, largTexto)[0], xMeio, yBase, { align: 'center' })
    yBase -= 3.2
  }
  doc.setTextColor(...PRETO); doc.setFont('helvetica', 'bold')
  const nome = String(emp.razao_social || emp.nome || 'Orofly').toUpperCase()
  let corpo = 7, linhasNome
  for (;;) {
    doc.setFontSize(corpo); linhasNome = doc.splitTextToSize(nome, largTexto)
    if (linhasNome.length <= 2 || corpo <= 5.5) break
    corpo -= 0.5
  }
  linhasNome = linhasNome.slice(0, 3)
  const entrelinha = corpo * 0.41 // 1,15× o corpo, em mm
  linhasNome.forEach((l, i) => doc.text(l, xMeio, yBase - (linhasNome.length - 1 - i) * entrelinha, { align: 'center' }))
  // O logo (182×104 px) ocupa o que sobrou em cima, até o tamanho de antes.
  const topoNome = yBase - (linhasNome.length - 1) * entrelinha - corpo * 0.26 // altura das maiúsculas
  const altLogo = Math.min(13.5, topoNome - 1.2 - (y + 1.5))
  if (altLogo > 5) {
    const largLogo = altLogo * 1.75
    try { doc.addImage(LOGO_B64, 'PNG', xMeio - largLogo / 2, y + 1.5, largLogo, altLogo) } catch (e) { /* sem logo: fica só o nome */ }
  }
  // Na tabela em blocos (mais de 12 talhões) não há coluna de observação: a de cada talhão vai pro
  // quadro OBSERVAÇÕES ("Tal. 039: …"). Só bordadura não vai — a área já está na coluna Diferença
  // e o motivo no resumo (Rodolfo, 18/12/2026: "a bordadura saiu lá em observação").
  const obsTalhoes = d.talhoes.length > 12
    ? d.talhoes.filter(t => t.observacao && t.motivos.some(m => m !== 'Bordadura')).map(t => `Tal. ${t.nome}: ${t.observacao}`).join(' · ')
    : ''
  const obsTxt = [d.observacoes, obsTalhoes].filter(Boolean).join('\n')
  if (obsTxt) {
    doc.setTextColor(...TINTA); doc.setFont('helvetica', 'normal'); doc.setFontSize(9)
    const linhas = doc.splitTextToSize(obsTxt, W - larguraEmpresa - 6).slice(0, 5)
    doc.text(linhas, M + 3, y + 5)
  }
  y += altObs

  // ── PILOTO
  barra('PILOTO')
  const altAss = 20
  doc.rect(M, y, W, altAss)
  rotulo('Assinatura:', M + 10, y + 12)
  linhaBase(M + 30, M + 120, y + 12.5)
  y += altAss

  // Rodapé discreto — de onde saiu o formulário. Vários voos: as OS de todos, na ordem dos voos (o
  // juntado só tem a do último), cortadas com "…" se não couberem na linha.
  doc.setTextColor(140, 140, 140); doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5)
  const voosRodape = Array.isArray(opts.voos) && opts.voos.length > 1
    ? [...opts.voos].sort((a, b) => new Date(a.dt_inicio || a.created_at) - new Date(b.dt_inicio || b.created_at)) : null
  const osOrofly = [...new Set((voosRodape || [rel]).map(v => String(v.ordem_servico || '').trim().toUpperCase()).filter(Boolean))]
  let rodape = voosRodape
    ? `Preenchido pelo Orofly a partir de ${voosRodape.length} relatórios de voo${osOrofly.length ? ` (OS ${osOrofly.join(', ')})` : ''}.`
    : `Preenchido pelo Orofly a partir do relatório do voo${osOrofly.length ? ` (OS ${osOrofly[0]})` : ''}.`
  while (doc.getTextWidth(rodape) > W && rodape.length > 20) rodape = rodape.slice(0, -3) + '…'
  doc.text(rodape, M, 290)

  if (talhoesNaPagina2) {
    doc.addPage()
    y = 12
    barra(`TALHÕES APLICADOS — ${d.fazenda || ''} — ${d.data} — áreas em ha`)
    const alt = Math.max(3.4, Math.min(5.5, (285 - y - 12) / Math.ceil(nT / 4)))
    blocosTalhoes(d.talhoes, 4, alt)
    linhaTotalTalhoes()
    doc.setTextColor(140, 140, 140); doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5)
    doc.text('Página 2 — continuação do formulário de aplicação.', M, 290)
  }

  return doc
}

export function nomeArquivoFormularioNardini(rel) {
  const fz = (rel.fazenda || 'fazenda').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase()
  const data = dataLocal(rel.dt_inicio || rel.created_at).replace(/\//g, '-')
  return `formulario-nardini-${fz}-${data}.pdf`
}
