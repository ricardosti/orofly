// Área segura do iPhone: a barra de status (hora, sinal, bateria) em cima, o traço de início
// embaixo e o recorte da câmera nas laterais quando o celular está deitado.
//
// Só faz efeito no app do iPhone, onde o public/index.html liga o viewport-fit=cover. Fora dele
// (Android, navegador, computador) o env(safe-area-inset-*) vale 0 e cada conta abaixo dá o
// mesmo número de antes. No Android quem encaixa o app na área segura é o próprio Capacitor.
//
// O "+" e o "-" dentro do calc() precisam de espaço dos dois lados: "calc(env(...)+14px)" o
// navegador descarta inteiro, e o elemento fica sem padding nenhum. Foi o que aconteceu nos
// cabeçalhos verdes do app do piloto de julho a dezembro de 2026. Por isso as contas moram aqui.
const env = lado => `env(safe-area-inset-${lado}, 0px)`

export const topo = (px = 0) => `calc(${env('top')} + ${px}px)`
export const base = (px = 0) => `calc(${env('bottom')} + ${px}px)`
export const esquerda = (px = 0) => `calc(${env('left')} + ${px}px)`
export const direita = (px = 0) => `calc(${env('right')} + ${px}px)`

// Padding do fundo escuro de um modal (position:fixed, inset:0): a mesma folga dos quatro lados,
// somada à área segura, pra o cartão centralizado nunca encostar na hora nem no traço de início.
export const bordas = px => `${topo(px)} ${direita(px)} ${base(px)} ${esquerda(px)}`

// Altura máxima de um cartão em vh, descontada a área segura de cima e de baixo.
export const alturaMax = vh => `calc(${vh}vh - ${env('top')} - ${env('bottom')})`

// true só no app do iPhone (o public/index.html marca o <html>).
export const ehAppIphone = () => typeof document !== 'undefined' && document.documentElement.hasAttribute('data-app-iphone')

// A cor é escura o bastante pra pedir texto claro na barra de status? Aceita #rgb e #rrggbb.
// Luminância abaixo de 0,4: o verde da marca (#00A86B, 0,29) fica com texto branco, como o
// logo e os botões do cabeçalho verde.
export function corEscura(cor) {
  const h = String(cor || '').trim().replace(/^#/, '')
  const hex = h.length === 3 ? h.split('').map(c => c + c).join('') : h
  if (!/^[0-9a-f]{6}$/i.test(hex)) return false
  const canal = i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * canal(0) + 0.7152 * canal(2) + 0.0722 * canal(4) < 0.4
}
