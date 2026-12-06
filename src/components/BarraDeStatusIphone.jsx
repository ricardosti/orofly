import { useEffect, useRef, useState } from 'react'
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { corEscura, ehAppIphone } from '../lib/areaSegura'

// Faixa atrás da barra de status do iPhone (hora, sinal, bateria), sempre por cima de tudo.
// Com o app indo até a borda da tela (ver src/lib/areaSegura.js), o que rola pra cima passaria
// por baixo da hora. A faixa cobre esse pedaço com uma cor lisa, e o texto da barra (branco ou
// preto) é escolhido pra contrastar com ela. Sem isso, num cabeçalho escuro o iPhone deixaria a
// hora preta, invisível. Fora do app do iPhone não desenha nada nem mexe na barra.
//
// Cada tela pede a sua cor com useBarraDeStatus(cor); uma tela cheia aberta por cima (mapa, editor
// de foto, documento) pede a dela e, ao fechar, volta a valer a de baixo. A faixa é uma só,
// desenhada pelo App.jsx. Em fundo com degradê (login, abertura) a faixa fica 'transparent' e o
// texto da barra vem no segundo argumento.

const pedidos = [] // o último manda
const ouvintes = new Set()
let textoClaroAplicado = null

function avisar() {
  const atual = pedidos[pedidos.length - 1] || null
  ouvintes.forEach(f => f(atual ? { ...atual } : null))
  if (!atual || !atual.cor || atual.textoClaro === textoClaroAplicado) return
  textoClaroAplicado = atual.textoClaro
  if (Capacitor.getPlatform() !== 'ios') return
  SystemBars.setStyle({ style: atual.textoClaro ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
}

export function useBarraDeStatus(cor, textoClaro = corEscura(cor)) {
  const pedido = useRef(null)
  useEffect(() => {
    if (!ehAppIphone()) return
    const p = { cor: null, textoClaro: false }
    pedido.current = p
    pedidos.push(p)
    return () => { pedidos.splice(pedidos.indexOf(p), 1); pedido.current = null; avisar() }
  }, [])
  useEffect(() => {
    const p = pedido.current
    if (!p) return
    p.cor = cor
    p.textoClaro = textoClaro
    avisar()
  }, [cor, textoClaro])
}

// Pra um trecho que só aparece às vezes (ex.: o visualizador de documento): <PedidoBarraDeStatus cor=... />
export function PedidoBarraDeStatus({ cor, textoClaro }) {
  useBarraDeStatus(cor, textoClaro ?? corEscura(cor))
  return null
}

export default function BarraDeStatusIphone() {
  const [atual, setAtual] = useState(null)
  useEffect(() => {
    ouvintes.add(setAtual)
    const topoDaPilha = pedidos[pedidos.length - 1]
    setAtual(topoDaPilha ? { ...topoDaPilha } : null)
    return () => { ouvintes.delete(setAtual) }
  }, [])
  if (!ehAppIphone() || !atual || !atual.cor) return null
  return (
    <div aria-hidden="true" data-barra-status={atual.textoClaro ? 'texto-claro' : 'texto-escuro'}
      style={{ position: 'fixed', top: 0, left: 0, right: 0, height: 'env(safe-area-inset-top, 0px)', background: atual.cor, zIndex: 2147483646, pointerEvents: 'none' }} />
  )
}
