import { useState, useEffect, useRef } from 'react'
import { Capacitor } from '@capacitor/core'
import { Geolocation } from '@capacitor/geolocation'
import { renderPdfPageToCanvas, renderImagemParaCanvas, ehImagem, latLngParaPixel, pixelParaLatLng, distanciaKm, lerMapaCache, salvarMapaCache, apagarMapaCache, extrairGeoPdf } from '../lib/geopdf'
import { compartilharNativo } from '../lib/nativeShare'
import { comprimentoMetros, areaHectares, perimetroMetros } from '../lib/medicao'
import { hslParaHex, matizDaCor, CORES_ATALHO, GRADIENTE_MATIZ } from '../lib/cores'
import { salvarMapaAvulso, lerMapaAvulso, lerMetaMapaAvulso, salvarMetaMapaAvulso } from '../lib/mapasAvulsos'
import { detectarCantosPorOcr } from '../lib/ocrCoordenadas'
import { topo, base, esquerda, direita } from '../lib/areaSegura'
import { useBarraDeStatus } from './BarraDeStatusIphone'

// Resolução de renderização do PDF — alta o bastante pra ficar nítido até no zoom máximo
// (6x) num celular comum, sem precisar re-renderizar a cada nível de zoom (o PDF é vetorial,
// então renderiza uma vez nessa largura e o CSS cuida do resto).
// Resolução (LADO MAIOR, em pixel) em que o PDF/imagem do mapa é rasterizado. O mapa fica
// guardado no aparelho e é lido offline, então resolução aqui não custa banda nenhuma —
// custa memória: o canvas ocupa largura × altura × 4 bytes.
//
// O teto de 4000 não é sobre memória, é sobre o limite de dimensão do canvas: muito Android
// recusa acima de 4096 px em qualquer lado e devolve um canvas em BRANCO, sem erro. A 4000,
// uma folha A3 dá ~4000×2830 = 45 MB, que passa folgado e já permite o "super zoom" que o
// Pastor pediu pra ler o número do talhão. Era 2200 fixo, e o zoom esbarrava antes disso.
// Se mesmo assim o aparelho não der conta, cai pro degrau seguinte sozinho (renderComFallback).
const RENDER_DEGRAUS = [4000, 3200, 2200, 1400]


// Mapa georreferenciado (estilo Avenza) — renderiza um PDF e sobrepõe a posição de GPS ao
// vivo do usuário, convertida via os 4 cantos (lat/lng) cadastrados/detectados. Funciona em
// 2 modos: `fazenda` (mapa vinculado a uma fazenda cadastrada, persiste no Supabase) ou
// `avulso` (PDF solto do celular, sem vínculo — persiste só localmente, se o usuário marcou
// "salvar offline"). Um dos dois deve ser passado; nunca os dois.
export default function MapaFazendaViewer({ supabase, fazenda, avulso, onClose }) {
  useBarraDeStatus('#0b1210')
  const modoAvulso = !fazenda && !!avulso
  const canvasRef = useRef(null)
  const fileInputRef = useRef(null)
  const mapBoxRef = useRef(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [tamCanvas, setTamCanvas] = useState({ width: 0, height: 0 })
  const [pos, setPos] = useState(null) // { lat, lng, accuracy }
  const [gpsErro, setGpsErro] = useState(null) // null = ainda buscando ou já achou; string = última falha
  const [enviando, setEnviando] = useState(false)
  // Depois que o piloto envia um PDF novo, a fazenda que veio por props ainda não reflete
  // isso (o admin que carregou a lista não sabe do upload) — guarda local pra já mostrar
  // o mapa sem precisar fechar/reabrir a tela.
  const [pathOverride, setPathOverride] = useState(null)
  // Mesma ideia do pathOverride, mas pros 4 cantos — depois de calibrar, mostra a posição
  // na hora sem esperar reabrir a tela.
  // Medição: null = desligada; 'linha' mede distância; 'area' mede hectares.
  // Os pontos guardam lat/lng (e não pixel) pra continuarem certos depois de
  // girar, dar zoom ou recalibrar o mapa.
  const [medindo, setMedindo] = useState(null)
  const [pontosMedida, setPontosMedida] = useState([])
  const [boundsOverride, setBoundsOverride] = useState(null)
  // Mesma ideia, mas pra área útil do mapa dentro da folha renderizada (viewport) — nos
  // GeoPDFs reais dos clientes, o mapa ocupa só ~72% da largura da página (o resto é a
  // tabela técnica ao lado), então a posição do GPS precisa considerar só essa fração.
  const [viewportOverride, setViewportOverride] = useState(null)
  // Desenho à mão livre por cima do mapa (estilo Avenza). Cada traço guarda os pontos em
  // PIXEL DO CANVAS, não em lat/lng como a medição: o piloto risca em cima da folha
  // (contorna um obstáculo, marca onde parou) e o risco tem que ficar colado ali mesmo que
  // o mapa não esteja calibrado — mapa sem GPS também precisa aceitar marcação.
  const [desenhoAtivo, setDesenhoAtivo] = useState(false)
  const [tracos, setTracos] = useState([])        // [{ pts:[{x,y}], cor, larg }]
  const [tracoAtual, setTracoAtual] = useState(null)
  const [corTraco, setCorTraco] = useState('#e5484d')
  // Espessura em PIXEL DE TELA. Na hora de gravar o traço ela é dividida pela escala, pra
  // sair com a grossura que o piloto está vendo e depois acompanhar o zoom do mapa.
  const [espessuraTela, setEspessuraTela] = useState(5)
  // No celular, dois dedos movem o mapa enquanto um dedo risca. No PC não existe "dois
  // dedos": sem este alternador, ligar o desenho tirava o arraste do mapa por completo.
  const [ferramentaMao, setFerramentaMao] = useState(false)
  // Log visível na própria tela — pra diagnosticar em campo sem precisar de cabo USB/
  // debug remoto. Cada linha tem hora + mensagem; fica num painel copiável no rodapé.
  const [logs, setLogs] = useState([])
  const log = (msg) => setLogs(l => [...l, `${new Date().toLocaleTimeString('pt-BR')}  ${msg}`])

  // Estado só do modo avulso: os bytes do PDF em memória (vindo do picker ou carregados do
  // armazenamento offline) e o id salvo offline (se já foi salvo, pra poder persistir a
  // calibração ao lado do PDF — se nunca foi salvo, a calibração vale só pra essa sessão).
  const [avulsoBlob, setAvulsoBlob] = useState(null)
  const [avulsoId, setAvulsoId] = useState(avulso?.id || null)
  // Se o usuário trocar o arquivo pelo menu ("Trocar mapa") dentro da própria tela, o nome
  // não vem mais do prop `avulso` (que não muda) — guarda local, igual ao pathOverride do
  // modo fazenda, pra header/compartilhamento refletirem o arquivo atual na hora.
  const [nomeAvulsoOverride, setNomeAvulsoOverride] = useState(null)
  const nomeArquivoAvulso = nomeAvulsoOverride || avulso?.nome || 'mapa'
  const modoImagem = modoAvulso && ehImagem(nomeArquivoAvulso)

  // Os traços ficam no aparelho, junto do mapa. É marcação de campo do piloto ("desviei
  // aqui", "parei nesta linha"), não dado da operação: não vai pro Supabase, não aparece
  // pra mais ninguém e não gasta banda — que já foi problema aqui. Mapa avulso que nunca
  // foi salvo offline não tem id, então ali o desenho vale só pela sessão.
  const chaveTracos = fazenda?.id ? `mapa-tracos-fz-${fazenda.id}`
    : avulsoId ? `mapa-tracos-av-${avulsoId}` : null
  useEffect(() => {
    if (!chaveTracos) return
    try {
      const bruto = localStorage.getItem(chaveTracos)
      setTracos(bruto ? JSON.parse(bruto) : [])
    } catch { setTracos([]) }
  }, [chaveTracos])
  // Grava junto com o setState em vez de num useEffect separado: com effect, o primeiro
  // render salvava a lista vazia por cima da guardada e apagava o desenho de quem só abriu
  // o mapa pra olhar.
  function aplicarTracos(mudanca) {
    setTracos(ts => {
      const novos = typeof mudanca === 'function' ? mudanca(ts) : mudanca
      if (chaveTracos) { try { localStorage.setItem(chaveTracos, JSON.stringify(novos)) } catch { /* cota cheia: o desenho vale pela sessão */ } }
      return novos
    })
  }

  const mapaPdfPath = pathOverride || fazenda?.mapa_pdf_path
  const temMapa = modoAvulso ? !!avulsoBlob : !!mapaPdfPath
  const temBounds = modoAvulso
    ? false // no modo avulso os bounds sempre vêm de boundsOverride (detecção automática ou calibração) — nunca de um "fazenda" pré-cadastrado
    : fazenda?.mapa_lat_min != null && fazenda?.mapa_lat_max != null && fazenda?.mapa_lng_min != null && fazenda?.mapa_lng_max != null

  async function handleEscolherArquivo(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    log(`arquivo selecionado: ${file ? `${file.name} (${(file.size/1024).toFixed(0)}KB, ${file.type||'sem tipo'})` : 'NENHUM (picker cancelado ou não retornou arquivo)'}`)
    if (!file) return
    if (modoAvulso) { await trocarArquivoAvulso(file); return }
    if (!fazenda?.id) return
    setEnviando(true)
    setErro('')
    // Timeout manual — em vez de ficar preso em "Enviando..." pra sempre se a rede cair
    // ou a leitura do arquivo (URI content:// do Android) travar sem erro nem sucesso.
    const comTimeout = (promessa, ms, msg) => Promise.race([
      promessa,
      new Promise((_, reject) => setTimeout(() => reject(new Error(msg)), ms)),
    ])
    try {
      log('lendo bytes do arquivo...')
      // Lê os bytes explicitamente antes de enviar — o objeto File vindo de um picker
      // content:// do Android às vezes trava se passado direto pro fetch/upload.
      const buf = await comTimeout(file.arrayBuffer(), 15000, 'Não consegui ler o arquivo selecionado (tempo esgotado).')
      const blob = new Blob([buf], { type: 'application/pdf' })
      log(`arquivo lido (${(blob.size/1024).toFixed(0)}KB), verificando se é GeoPDF...`)
      // Tenta ler georreferenciamento nativo (GeoPDF de verdade, com /GPTS gravado) antes de
      // subir — se achar, já salva os 4 cantos junto com o path, sem precisar de calibração
      // manual depois. Se não achar (PDF comum), segue o fluxo normal e o botão "Calibrar
      // mapa" continua disponível depois de aberto.
      const geo = await extrairGeoPdf(blob)
      if (geo.encontrado) {
        log(`GeoPDF detectado ✅ (${geo.pontosUsados} pontos GPTS) — lat ${geo.bounds.latMin.toFixed(6)}~${geo.bounds.latMax.toFixed(6)}, lng ${geo.bounds.lngMin.toFixed(6)}~${geo.bounds.lngMax.toFixed(6)}. Área útil do mapa na folha: ${(geo.viewport.w*100).toFixed(0)}% da largura. Calibração automática, não vai precisar calibrar na mão.`)
      } else {
        log(`não é GeoPDF (${geo.motivo}) — depois de abrir, calibre com o botão "Calibrar mapa".`)
      }
      log('enviando pro Storage...')
      const path = `mapas/${fazenda.id}/mapa.pdf`
      const { error: upErr } = await comTimeout(
        supabase.storage.from('relatorios').upload(path, blob, { upsert: true, contentType: 'application/pdf' }),
        20000, 'Envio do arquivo demorou demais (rede lenta ou instável).'
      )
      if (upErr) { log(`ERRO no upload: ${upErr.message||JSON.stringify(upErr)}`); throw upErr }
      log('upload OK, atualizando cadastro da fazenda...')
      // Limpa qualquer bounds/viewport da tela ANTES de aplicar os novos — senão, se o PDF
      // novo não for GeoPDF (geo.encontrado=false), a tela ficava mostrando o pin na
      // posição/calibração do mapa ANTERIOR até o usuário recalibrar (bug real, reportado
      // em campo: trocar o mapa não limpava os metadados do mapa antigo).
      setBoundsOverride(null)
      setViewportOverride(null)
      setTamCanvas({ width: 0, height: 0 })
      // Versão nova a cada envio: é ela que faz o cache do aparelho parar de valer.
      const versaoNova = new Date().toISOString()
      const updateFazenda = { mapa_pdf_path: path, mapa_versao: versaoNova, mapa_lat_min: null, mapa_lat_max: null, mapa_lng_min: null, mapa_lng_max: null, mapa_vp_x: 0, mapa_vp_y: 0, mapa_vp_w: 1, mapa_vp_h: 1 }
      if (geo.encontrado) {
        updateFazenda.mapa_lat_min = geo.bounds.latMin
        updateFazenda.mapa_lat_max = geo.bounds.latMax
        updateFazenda.mapa_lng_min = geo.bounds.lngMin
        updateFazenda.mapa_lng_max = geo.bounds.lngMax
        updateFazenda.mapa_vp_x = geo.viewport.x
        updateFazenda.mapa_vp_y = geo.viewport.y
        updateFazenda.mapa_vp_w = geo.viewport.w
        updateFazenda.mapa_vp_h = geo.viewport.h
      }
      const { error: dbErr } = await comTimeout(
        supabase.from('fazendas').update(updateFazenda).eq('id', fazenda.id),
        10000, 'Salvou o arquivo mas demorou pra atualizar o cadastro da fazenda.'
      )
      if (dbErr) { log(`ERRO ao atualizar fazenda: ${dbErr.message||JSON.stringify(dbErr)}`); throw dbErr }
      if (geo.encontrado) { setBoundsOverride(geo.bounds); setViewportOverride(geo.viewport) }
      log('cadastro atualizado, salvando no cache local...')
      // Não renderiza aqui direto — o <canvas> só existe na tela depois que temMapa vira
      // true (troca de tela do "sem mapa" pro visualizador), então o ref ainda está null
      // nesse instante. Guarda no cache e deixa o useEffect de carregamento (que já roda
      // assim que mapaPdfPath muda) cuidar de renderizar, igual quando abre um mapa existente.
      await salvarMapaCache(fazenda.id, blob, versaoNova)
      setPathOverride(path)
      log('concluído — abrindo o mapa...')
    } catch (e2) {
      log(`FALHOU: ${e2?.message || String(e2)}`)
      setErro('Não consegui enviar o mapa: ' + (e2?.message || 'confira sua conexão e tente de novo.'))
    } finally {
      setEnviando(false)
      setCarregando(false)
    }
  }

  // Troca o PDF avulso (seleção inicial ou "Trocar mapa" no modo avulso) — tudo local, sem
  // Supabase. Limpa qualquer bounds/viewport do arquivo ANTERIOR antes de processar o novo.
  async function trocarArquivoAvulso(file) {
    setEnviando(true)
    setErro('')
    setBoundsOverride(null)
    setViewportOverride(null)
    setTamCanvas({ width: 0, height: 0 })
    setAvulsoId(null)
    setNomeAvulsoOverride(file.name)
    setCarregando(true)
    const trocandoImagem = ehImagem(file.name)
    try {
      const buf = await file.arrayBuffer()
      const blob = new Blob([buf], { type: trocandoImagem ? (file.type || 'image/jpeg') : 'application/pdf' })
      log(`arquivo avulso trocado: ${file.name} (${(blob.size/1024).toFixed(0)}KB)`)
      if (trocandoImagem) {
        log('imagem — informe os 2 cantos (NW/SE) pra calibrar.')
        setCalibrandoImagem(true)
      } else {
        log('verificando se é GeoPDF...')
        const geo = await extrairGeoPdf(blob)
        if (geo.encontrado) {
          setBoundsOverride(geo.bounds)
          setViewportOverride(geo.viewport)
          log(`GeoPDF detectado ✅ — calibração automática.`)
        } else {
          log(`não é GeoPDF (${geo.motivo}) — calibre manualmente pelo menu ⋯.`)
        }
      }
      setAvulsoBlob(blob)
    } catch (e) {
      log(`FALHOU ao trocar arquivo: ${e?.message || e}`)
      setErro('Não consegui abrir esse arquivo: ' + (e?.message || 'tente escolher de novo.'))
    } finally {
      setEnviando(false)
    }
  }

  // Pra onde apontar o "Abrir no Maps": no modo fazenda, usa o ponto cadastrado se tiver,
  // senão o centro do mapa georreferenciado; no modo avulso, só existe o centro do que foi
  // detectado/calibrado (não tem cadastro de fazenda com lat/lng "simples").
  const destino = modoAvulso
    ? (boundsOverride ? { lat: (boundsOverride.latMin + boundsOverride.latMax) / 2, lng: (boundsOverride.lngMin + boundsOverride.lngMax) / 2 } : null)
    : (fazenda?.lat && fazenda?.lng)
      ? { lat: fazenda.lat, lng: fazenda.lng }
      : temBounds
        ? { lat: (Number(fazenda.mapa_lat_min) + Number(fazenda.mapa_lat_max)) / 2, lng: (Number(fazenda.mapa_lng_min) + Number(fazenda.mapa_lng_max)) / 2 }
        : null

  // Modo avulso: carrega o PDF/imagem (do picker ou do armazenamento offline) uma vez ao
  // abrir, detecta GeoPDF (só pra PDF) ou recupera a calibração já salva localmente, e
  // opcionalmente salva offline se o usuário marcou o checkbox antes de abrir. Imagens
  // (foto/print de mapa impresso) nunca têm georreferenciamento embutido — sempre precisam
  // dos 2 cantos digitados manualmente, por isso abrem direto na tela "Calibrar Imagem".
  useEffect(() => {
    if (!modoAvulso) return
    let cancelado = false
    ;(async () => {
      setCarregando(true)
      setErro('')
      try {
        const tipo = modoImagem ? (avulso.blob?.type || 'image/jpeg') : 'application/pdf'
        let blob
        if (avulso.blob) {
          const buf = await avulso.blob.arrayBuffer()
          blob = new Blob([buf], { type: tipo })
        } else if (avulso.id) {
          log(`carregando mapa avulso salvo: ${avulso.id}`)
          const buf = await lerMapaAvulso(avulso.id)
          if (!buf) throw new Error('arquivo salvo não encontrado (pode ter sido apagado)')
          blob = new Blob([buf], { type: tipo })
        } else {
          throw new Error('nenhum arquivo fornecido')
        }
        if (cancelado) return
        let bounds = null, viewport = null
        if (avulso.id) {
          const meta = await lerMetaMapaAvulso(avulso.id)
          if (meta?.bounds) { bounds = meta.bounds; viewport = meta.viewport; log('calibração salva localmente encontrada ✅') }
        }
        if (!bounds && !modoImagem) {
          const geo = await extrairGeoPdf(blob)
          if (geo.encontrado) { bounds = geo.bounds; viewport = geo.viewport; log('GeoPDF detectado ✅ — calibração automática.') }
          else log(`não é GeoPDF (${geo.motivo}) — calibre manualmente pelo menu ⋯.`)
        }
        if (cancelado) return
        setBoundsOverride(bounds)
        setViewportOverride(viewport)
        if (!bounds && modoImagem) { setCalibrandoImagem(true); log('imagem selecionada — informe os 2 cantos (NW/SE) pra calibrar.') }
        let id = avulso.id || null
        if (!id && avulso.salvarOffline) {
          id = await salvarMapaAvulso(avulso.nome, blob)
          if (id) { log(`mapa salvo offline ✅ (${id})`); if (bounds) await salvarMetaMapaAvulso(id, { bounds, viewport }) }
        }
        if (!cancelado) { setAvulsoId(id); setAvulsoBlob(blob) }
      } catch (e) {
        if (!cancelado) { log(`FALHOU ao abrir mapa avulso: ${e?.message||e}`); setErro('Não consegui abrir esse arquivo: ' + (e?.message || 'tente selecionar de novo.')) }
      } finally {
        if (!cancelado) setCarregando(false)
      }
    })()
    return () => { cancelado = true }
  }, [modoAvulso]) // eslint-disable-line

  // Rasteriza na maior resolução que o aparelho aguentar, descendo de degrau quando não dá.
  // Canvas grande demais não falha de um jeito só: uns aparelhos lançam exceção, outros
  // devolvem um canvas em branco de tamanho zero — por isso checa o retorno, não só o catch.
  async function renderComFallback(render, dados, canvas) {
    let ultimoErro = null
    for (const largura of RENDER_DEGRAUS) {
      try {
        const r = await render(dados, canvas, largura)
        if (r?.width > 0 && r?.height > 0) {
          if (largura !== RENDER_DEGRAUS[0]) log(`resolução reduzida pra ${largura}px — o aparelho não deu conta da máxima`)
          return r
        }
        ultimoErro = new Error('o canvas voltou vazio')
      } catch (e) { ultimoErro = e }
    }
    throw ultimoErro || new Error('não consegui renderizar em nenhuma resolução')
  }

  // Renderiza o PDF/imagem avulso no canvas sempre que os bytes mudam (abertura inicial ou
  // troca de arquivo) — separado do fluxo de download/cache do modo fazenda, porque aqui os
  // bytes já estão em memória (não precisa baixar nada).
  useEffect(() => {
    if (!modoAvulso || !avulsoBlob) return
    let cancelado = false
    ;(async () => {
      setCarregando(true)
      try {
        if (!canvasRef.current) throw new Error('canvas ainda não montado (bug de timing — não deveria acontecer)')
        const { width, height } = await renderComFallback(
          modoImagem ? renderImagemParaCanvas : renderPdfPageToCanvas, avulsoBlob, canvasRef.current)
        if (!cancelado) { setTamCanvas({ width, height }); log(`renderizado ✅ (${width}x${height})`) }
      } catch (e) {
        if (!cancelado) { log(`erro ao renderizar: ${e?.message||e}`); setErro('Não consegui renderizar esse arquivo.') }
      } finally {
        if (!cancelado) setCarregando(false)
      }
    })()
    return () => { cancelado = true }
  }, [modoAvulso, avulsoBlob, modoImagem])

  // Abre do cache local primeiro (rápido e funciona sem sinal em campo) e, em paralelo,
  // tenta buscar a versão mais nova do servidor — se conseguir, atualiza o cache pra
  // próxima vez. Só mostra erro se não tinha cache E não conseguiu baixar (sem sinal na
  // primeira vez que abre esse mapa nesse aparelho). Só roda no modo fazenda.
  useEffect(() => {
    if (modoAvulso) return
    if (!temMapa) { setCarregando(false); return }
    setCarregando(true)
    console.log('[MapaFazendaViewer] URI do mapa recebido:', mapaPdfPath)
    log(`abrindo mapa: path=${mapaPdfPath}`)
    let cancelado = false
    ;(async () => {
      let mostrouCache = false
      const cache = await lerMapaCache(fazenda.id, fazenda.mapa_versao)
      log(`cache local: ${cache ? 'encontrado' : 'não tem'}`)
      if (cache && !cancelado) {
        try {
          if (!canvasRef.current) throw new Error('canvas ainda não montado (bug de timing — não deveria acontecer)')
          const { width, height } = await renderComFallback(renderPdfPageToCanvas, cache, canvasRef.current)
          console.log('[MapaFazendaViewer] dimensões renderizadas (cache):', { width, height })
          if (!cancelado) { setTamCanvas({ width, height }); setCarregando(false); mostrouCache = true; log(`renderizado do cache ✅ (${width}x${height})`) }
        } catch (eCache) { log(`falhou renderizar cache: ${eCache?.message||eCache}`) }
      }
      try {
        log('baixando do servidor...')
        const { data, error } = await supabase.storage.from('relatorios').download(mapaPdfPath)
        if (error) throw error
        if (cancelado) return
        log(`baixado (${(data.size/1024).toFixed(0)}KB)`)
        if (!mostrouCache) {
          if (!canvasRef.current) throw new Error('canvas ainda não montado (bug de timing — não deveria acontecer)')
          const { width, height } = await renderComFallback(renderPdfPageToCanvas, data, canvasRef.current)
          console.log('[MapaFazendaViewer] dimensões renderizadas (servidor):', { width, height })
          if (cancelado) return
          setTamCanvas({ width, height })
          log(`renderizado do servidor ✅ (${width}x${height})`)
        }
        salvarMapaCache(fazenda.id, data, fazenda.mapa_versao)
      } catch (e) {
        console.error('[MapaFazendaViewer] erro ao baixar/renderizar:', e)
        log(`erro ao baixar/renderizar: ${e?.message||e}`)
        if (!mostrouCache && !cancelado) setErro('Não consegui abrir o mapa dessa fazenda. Confira sua conexão e tente de novo.')
      } finally {
        if (!cancelado) setCarregando(false)
      }
    })()
    return () => { cancelado = true }
  }, [supabase, fazenda?.id, mapaPdfPath, temMapa, modoAvulso])

  // Segue o GPS sempre que der pra comparar com algum destino — mesmo longe da fazenda,
  // isso já mostra distância e o link do Maps, útil pra quem tá testando ou se deslocando.
  //
  // No app nativo (Android), usa o plugin @capacitor/geolocation em vez de navigator.geolocation
  // direto — o watchPosition do WebView passa pela implementação de geolocalização do Chrome/
  // WebView, que historicamente é instável sem rede (tenta assistir o fix via rede antes do GPS
  // puro, e alguns aparelhos/Android nem sempre voltam pro GPS-only direito). O plugin nativo
  // chama a LocationManager/FusedLocationProvider do Android diretamente — funciona offline
  // contanto que o GPS do aparelho esteja ligado. No navegador comum (dev/preview), cai pro
  // navigator.geolocation normal, que o próprio plugin usaria de qualquer forma.
  //
  // O bug de campo era o watchPosition antigo ter um handler de erro vazio (`() => {}`): se o
  // fix falhasse ou desse timeout uma vez (comum sem sinal), a tela ficava presa pra sempre em
  // "buscando seu GPS..." sem nunca tentar de novo. Agora todo erro é logado no painel de
  // diagnóstico da própria tela e dispara uma nova tentativa em vez de desistir silenciosamente.
  useEffect(() => {
    if (!destino) return
    let cancelado = false
    let watchId = null
    let retryTimer = null
    const opts = { enableHighAccuracy: true, timeout: 30000, maximumAge: 10000 }

    function aoErrar(err) {
      if (cancelado) return
      const msg = err?.message || (err?.code === 1 ? 'permissão negada' : err?.code === 3 ? 'tempo esgotado' : 'sinal indisponível')
      log(`⚠️ GPS falhou: ${msg} — tentando de novo em 8s`)
      setGpsErro(msg)
      retryTimer = setTimeout(iniciar, 8000)
    }

    async function iniciar() {
      if (cancelado) return
      try {
        if (Capacitor.isNativePlatform()) {
          let perm = await Geolocation.checkPermissions()
          if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
            perm = await Geolocation.requestPermissions()
          }
          if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
            log('⚠️ GPS: permissão de localização negada pelo usuário')
            setGpsErro('permissão negada')
            return
          }
          const id = await Geolocation.watchPosition(opts, (p, err) => {
            if (cancelado) return
            if (err) { aoErrar(err); return }
            if (!p) return
            setGpsErro(null)
            setPos({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, altitude: p.coords.altitude })
          })
          watchId = id
        } else if (navigator.geolocation) {
          watchId = navigator.geolocation.watchPosition(
            p => { setGpsErro(null); setPos({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, altitude: p.coords.altitude }) },
            aoErrar,
            opts
          )
        }
      } catch (e) { aoErrar(e) }
    }
    iniciar()

    return () => {
      cancelado = true
      if (retryTimer) clearTimeout(retryTimer)
      if (watchId != null) {
        if (Capacitor.isNativePlatform()) Geolocation.clearWatch({ id: watchId }).catch(() => {})
        else navigator.geolocation.clearWatch(watchId)
      }
    }
  }, [destino?.lat, destino?.lng])

  const bounds = boundsOverride || (temBounds ? { latMin: fazenda.mapa_lat_min, latMax: fazenda.mapa_lat_max, lngMin: fazenda.mapa_lng_min, lngMax: fazenda.mapa_lng_max } : null)
  // Área útil do mapa dentro da imagem renderizada (ver comentário no latLngParaPixel) —
  // default é a imagem inteira (calibração manual e mapas antigos sem essa coluna ainda).
  const viewport = viewportOverride || (fazenda?.mapa_vp_w != null
    ? { x: fazenda.mapa_vp_x ?? 0, y: fazenda.mapa_vp_y ?? 0, w: fazenda.mapa_vp_w, h: fazenda.mapa_vp_h ?? 1 }
    : { x: 0, y: 0, w: 1, h: 1 })
  const pinPx = pos && bounds && tamCanvas.width ? latLngParaPixel(pos.lat, pos.lng, bounds, tamCanvas.width, tamCanvas.height, viewport) : null
  const distKm = pos && destino ? distanciaKm(pos.lat, pos.lng, destino.lat, destino.lng) : null
  const longe = distKm != null && distKm > 5 // mais de 5km: nem faz sentido falar de "dentro/fora do talhão", é caso de navegação mesmo
  // Raio (em % do canvas) do círculo de precisão do GPS ao redor do pin — cresce/encolhe
  // corretamente com o zoom porque fica dentro da mesma camada transformada que o mapa.
  let precisaoPctX = null, precisaoPctY = null
  if (pos?.accuracy && bounds && tamCanvas.width && tamCanvas.height) {
    const latMed = (bounds.latMax + bounds.latMin) / 2
    const totalMLng = (bounds.lngMax - bounds.lngMin) * 111320 * Math.cos(latMed * Math.PI / 180)
    const totalMLat = (bounds.latMax - bounds.latMin) * 111320
    if (totalMLng > 0 && totalMLat > 0) {
      const pxPorMx = (tamCanvas.width * viewport.w) / totalMLng
      const pxPorMy = (tamCanvas.height * viewport.h) / totalMLat
      precisaoPctX = ((pos.accuracy * pxPorMx * 2) / tamCanvas.width) * 100
      precisaoPctY = ((pos.accuracy * pxPorMy * 2) / tamCanvas.height) * 100
    }
  }

  // Pinch-to-zoom + arrastar no mapa (estilo Avenza) — zoom entre 1x e 6x, arrastar livre
  // dentro desse zoom, e duplo toque/clique reseta pra visão inteira.
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const gestoRef = useRef({ modo: null, x0: 0, y0: 0, panX0: 0, panY0: 0, dist0: 0, zoom0: 1, ang0: 0, rot0: 0 })
  const ZOOM_MIN = 0.5, ZOOM_MAX = 6

  // Rotação do mapa (estilo Avenza) — gira com gesto de 2 dedos, ou automaticamente
  // seguindo a bússola/magnetômetro do celular quando "seguindoBussola" está ativo.
  const [rotacao, setRotacao] = useState(0) // graus
  const [seguindoBussola, setSeguindoBussola] = useState(false)
  const [transicaoSuave, setTransicaoSuave] = useState(false)

  // Tela cheia agora (sem popup): a imagem é "contida" dentro da tela toda (como object-fit:
  // contain), centralizada — essa é a escala de ajuste antes de aplicar o zoom do usuário.
  function escalaBase() {
    const box = mapBoxRef.current
    if (!box || !tamCanvas.width || !tamCanvas.height) return 1
    const r = box.getBoundingClientRect()
    if (!r.width || !r.height) return 1
    return Math.min(r.width / tamCanvas.width, r.height / tamCanvas.height)
  }
  // Arraste livre (estilo Avenza) — sem trava de bordas: o piloto pode levar a mira até
  // qualquer canto do mapa, da tabela técnica ou do fundo neutro, em qualquer zoom.
  function limitarPan(z, p) { return p }
  function resetZoom() { setZoom(1); setPan({ x: 0, y: 0 }) }
  function distEntreToques(touches) {
    const [a, b] = touches
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
  }
  function anguloEntreToques(touches) {
    const [a, b] = touches
    return Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX) * 180 / Math.PI
  }
  function onMapaTouchStart(e) {
    if (calibrando) return
    if (e.touches.length === 2) {
      // Dois dedos continuam navegando mesmo desenhando (é o que o Avenza faz): se o
      // segundo dedo encostou no meio de um traço, aborta o traço em vez de deixar um
      // risco torto atravessando o mapa.
      if (tracoAtual) setTracoAtual(null)
      gestoRef.current = { modo: 'pinch', dist0: distEntreToques(e.touches), ang0: anguloEntreToques(e.touches), zoom0: zoom, rot0: rotacao, panX0: pan.x, panY0: pan.y }
    } else if (e.touches.length === 1) {
      if (desenhoAtivo && !ferramentaMao) {
        gestoRef.current = { modo: 'desenho' }
        comecarTraco(e.touches[0].clientX, e.touches[0].clientY)
        return
      }
      gestoRef.current = { modo: 'pan', x0: e.touches[0].clientX, y0: e.touches[0].clientY, panX0: pan.x, panY0: pan.y }
    }
  }
  function onMapaTouchMove(e) {
    if (calibrando) return
    const g = gestoRef.current
    if (g.modo === 'desenho' && e.touches.length === 1) {
      e.preventDefault()
      seguirTraco(e.touches[0].clientX, e.touches[0].clientY)
      return
    }
    if (g.modo === 'pinch' && e.touches.length === 2) {
      e.preventDefault()
      const novoZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, g.zoom0 * (distEntreToques(e.touches) / g.dist0)))
      let deltaAng = anguloEntreToques(e.touches) - g.ang0
      deltaAng = ((deltaAng + 180) % 360 + 360) % 360 - 180 // menor caminho, evita saltar 350° ao cruzar o limite
      setSeguindoBussola(false)
      setSeguindoGps(false)
      setTransicaoSuave(false)
      setRotacao(g.rot0 + deltaAng)
      setZoom(novoZoom)
      setPan(limitarPan(novoZoom, { x: g.panX0, y: g.panY0 }))
    } else if (g.modo === 'pan' && e.touches.length === 1) {
      e.preventDefault()
      setSeguindoGps(false)
      const dx = e.touches[0].clientX - g.x0, dy = e.touches[0].clientY - g.y0
      setPan(limitarPan(zoom, { x: g.panX0 + dx, y: g.panY0 + dy }))
    }
  }
  function onMapaTouchEnd() {
    if (gestoRef.current.modo === 'desenho') fecharTraco()
    gestoRef.current = { modo: null }
  }

  // Arrastar com o mouse (desktop/PC) — antes só existia pan por toque, então no navegador
  // dava pra dar zoom com a roda mas não pra mover o mapa e ver o resto das coordenadas.
  function onMapaMouseDown(e) {
    if (calibrando) return
    if (desenhoAtivo && !ferramentaMao) {
      gestoRef.current = { modo: 'desenho' }
      comecarTraco(e.clientX, e.clientY)
      return
    }
    gestoRef.current = { modo: 'pan', x0: e.clientX, y0: e.clientY, panX0: pan.x, panY0: pan.y }
  }
  function onMapaMouseMove(e) {
    if (calibrando) return
    const g = gestoRef.current
    if (g.modo === 'desenho') {
      if (e.buttons !== 1) { fecharTraco(); gestoRef.current = { modo: null }; return }
      seguirTraco(e.clientX, e.clientY)
      return
    }
    if (g.modo !== 'pan') return
    if (e.buttons !== 1) { gestoRef.current = { modo: null }; return } // botão soltou fora do elemento
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0
    setSeguindoGps(false)
    setPan(limitarPan(zoom, { x: g.panX0 + dx, y: g.panY0 + dy }))
  }
  function onMapaMouseUp() {
    if (gestoRef.current.modo === 'desenho') fecharTraco()
    gestoRef.current = { modo: null }
  }

  // FAB "minha localização" — centraliza a câmera no pin do GPS e trava ali (segue
  // automaticamente conforme a posição atualiza), até o usuário arrastar/pinçar manualmente.
  const [seguindoGps, setSeguindoGps] = useState(false)
  useEffect(() => {
    if (!seguindoGps || !pinPx || !tamCanvas.width) return
    const base = escalaBase()
    const rad = rotacao * Math.PI / 180
    // o vetor até o centro da imagem está no espaço "local" (não rotacionado) do mapa — como
    // o pan é aplicado depois da rotação no transform, precisa girar esse vetor também.
    const localDx = (tamCanvas.width / 2 - pinPx.x) * base * zoom
    const localDy = (tamCanvas.height / 2 - pinPx.y) * base * zoom
    const dx = localDx * Math.cos(rad) - localDy * Math.sin(rad)
    const dy = localDx * Math.sin(rad) + localDy * Math.cos(rad)
    setPan({ x: dx, y: dy })
  }, [seguindoGps, pos?.lat, pos?.lng, rotacao, zoom]) // eslint-disable-line
  function alternarSeguirGps() {
    if (!pinPx) return
    setTransicaoSuave(!seguindoGps)
    setSeguindoGps(v => !v)
    setTimeout(() => setTransicaoSuave(false), 350)
  }

  // Rotação automática seguindo o heading do celular (magnetômetro), quando ativada pelo
  // botão da bússola. iOS entrega o heading pronto (webkitCompassHeading); Android entrega
  // "alpha" cru, que precisa inverter pra virar heading (cresce ao contrário do relógio).
  useEffect(() => {
    if (!seguindoBussola) return
    const normalizar = a => ((a % 360) + 360) % 360
    function onOrientacao(e) {
      let heading = null
      if (typeof e.webkitCompassHeading === 'number') heading = e.webkitCompassHeading
      else if (e.alpha != null) heading = normalizar(360 - e.alpha)
      if (heading == null) return
      const alvo = normalizar(-heading) // mapa gira ao contrário do heading, pra apontar "pra onde o celular tá virado" pra cima
      setRotacao(atual => {
        const delta = normalizar(alvo - normalizar(atual) + 180) - 180 // menor caminho entre -180 e 180
        return atual + delta * 0.25 // suaviza, evita tremedeira do sensor
      })
    }
    const evento = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation'
    window.addEventListener(evento, onOrientacao)
    return () => window.removeEventListener(evento, onOrientacao)
  }, [seguindoBussola])

  // Toque na bússola: se já tava seguindo o heading, desativa e volta suavemente pro norte
  // (0°) — se tava parada, ativa a rotação automática (pedindo permissão do sensor no iOS,
  // que só funciona dentro do clique do usuário).
  async function alternarBussola() {
    if (seguindoBussola) {
      setSeguindoBussola(false)
      setTransicaoSuave(true)
      setRotacao(0)
      setTimeout(() => setTransicaoSuave(false), 350)
      log('bússola desativada — norte pra cima')
      return
    }
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const resp = await DeviceOrientationEvent.requestPermission()
        if (resp !== 'granted') { log('permissão de bússola negada'); return }
      } catch (e) { log('erro ao pedir permissão de bússola: ' + (e?.message || e)); return }
    }
    setSeguindoBussola(true)
    log('bússola ativada — mapa gira seguindo pra onde o celular aponta')
  }
  // Zoom com a roda do mouse (desktop). Precisa ser um listener nativo com {passive:false} —
  // o onWheel do React é passivo por padrão, então e.preventDefault() dentro dele só gera o
  // aviso "Unable to preventDefault inside passive event listener invocation" no console e
  // não impede o scroll da página por baixo.
  const onMapaWheelRef = useRef(null)
  onMapaWheelRef.current = function onMapaWheel(e) {
    if (calibrando) return
    e.preventDefault()
    const novoZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoom * (e.deltaY < 0 ? 1.15 : 0.87)))
    setZoom(novoZoom)
    setPan(p => limitarPan(novoZoom, p))
  }
  useEffect(() => {
    const box = mapBoxRef.current
    if (!box) return
    const handler = e => onMapaWheelRef.current(e)
    box.addEventListener('wheel', handler, { passive: false })
    return () => box.removeEventListener('wheel', handler)
  }, [carregando, temMapa, erro]) // a div só monta depois que o PDF termina de carregar

  // HUD da tela cheia — menu de opções (⋯) e o drawer de log, escondido por padrão.
  const [menuAberto, setMenuAberto] = useState(false)
  const [mostrarLog, setMostrarLog] = useState(false)

  // Calibração por 2 pontos — toca em 2 lugares reconhecíveis no mapa, informa a
  // coordenada real de cada um (digitando ou usando o GPS de quem está lá), e o app
  // calcula os 4 cantos sozinho. Substitui ter que descobrir/digitar os 4 números
  // de cabeça (o que só eu conseguia fazer via SQL até agora).
  const [calibrando, setCalibrando] = useState(false)
  const [pontosCalib, setPontosCalib] = useState([]) // [{px,py,lat,lng}]
  const [pendente, setPendente] = useState(null) // {px,py} tocado, esperando a coordenada
  const [calibLat, setCalibLat] = useState('')
  const [calibLng, setCalibLng] = useState('')
  const [calibSalvando, setCalibSalvando] = useState(false)

  // Calibração de imagem (foto/print de mapa impresso) — em vez de tocar em 2 pontos, digita
  // as coordenadas dos 2 cantos (NW/SE) lidas direto na borda da foto. Mais rápido que a
  // calibração por toque nesse caso porque o piloto normalmente não está fisicamente nos
  // pontos marcados (são coordenadas impressas no papel, não posições reais pra usar o GPS).
  const [calibrandoImagem, setCalibrandoImagem] = useState(false)
  const [imgNwLat, setImgNwLat] = useState('')
  const [imgNwLng, setImgNwLng] = useState('')
  const [imgSeLat, setImgSeLat] = useState('')
  const [imgSeLng, setImgSeLng] = useState('')
  const [imgCalibSalvando, setImgCalibSalvando] = useState(false)
  // Leitura automática (OCR) das coordenadas impressas na borda da foto — roda sozinha assim
  // que a tela de calibração de imagem abre; se achar, pré-preenche os 4 campos (ainda
  // editáveis) e avisa pra conferir. Se não achar (grid em UTM, imagem tremida, sem sinal pra
  // baixar o modelo de OCR na primeira vez etc), simplesmente não preenche nada — cai pro
  // preenchimento manual normal, sem travar nem mostrar erro.
  const [ocrRodando, setOcrRodando] = useState(false)
  const [ocrEncontrou, setOcrEncontrou] = useState(false)
  useEffect(() => {
    if (!calibrandoImagem || !avulsoBlob) return
    let cancelado = false
    setOcrRodando(true)
    setOcrEncontrou(false)
    log('lendo coordenadas da foto automaticamente (OCR)...')
    detectarCantosPorOcr(avulsoBlob)
      .then(res => {
        if (cancelado) return
        if (!res) { log('OCR não achou coordenadas suficientes na borda — preencha manualmente.'); return }
        setImgNwLat(String(res.nwLat)); setImgNwLng(String(res.nwLng))
        setImgSeLat(String(res.seLat)); setImgSeLng(String(res.seLng))
        setOcrEncontrou(true)
        log(`OCR detectou os 2 cantos ✅ — NW ${res.nwLat}, ${res.nwLng} · SE ${res.seLat}, ${res.seLng} (confira antes de calibrar)`)
      })
      .catch(e => { if (!cancelado) log(`OCR falhou (${e?.message||e}) — preencha manualmente.`) })
      .finally(() => { if (!cancelado) setOcrRodando(false) })
    return () => { cancelado = true }
  }, [calibrandoImagem, avulsoBlob]) // eslint-disable-line
  async function salvarCalibracaoImagem() {
    const nwLat = parseFloat(imgNwLat), nwLng = parseFloat(imgNwLng)
    const seLat = parseFloat(imgSeLat), seLng = parseFloat(imgSeLng)
    if ([nwLat, nwLng, seLat, seLng].some(isNaN)) return
    const novoBounds = { latMin: Math.min(nwLat, seLat), latMax: Math.max(nwLat, seLat), lngMin: Math.min(nwLng, seLng), lngMax: Math.max(nwLng, seLng) }
    const viewportCheio = { x: 0, y: 0, w: 1, h: 1 }
    setImgCalibSalvando(true)
    log(`calibração da imagem: lat ${novoBounds.latMin.toFixed(6)}~${novoBounds.latMax.toFixed(6)}, lng ${novoBounds.lngMin.toFixed(6)}~${novoBounds.lngMax.toFixed(6)}`)
    try {
      if (avulsoId) {
        await salvarMetaMapaAvulso(avulsoId, { bounds: novoBounds, viewport: viewportCheio })
        log('calibração salva no dispositivo ✅')
      } else {
        log('calibração aplicada só nesta sessão — essa imagem não foi salva offline.')
      }
      setBoundsOverride(novoBounds)
      setViewportOverride(viewportCheio)
    } finally {
      setImgCalibSalvando(false)
      setCalibrandoImagem(false)
    }
  }

  function iniciarCalibracao() {
    setCalibrando(true)
    setPontosCalib([])
    setPendente(null)
    setCalibLat(''); setCalibLng('')
    setSeguindoGps(false)
    resetZoom()
    log('calibração iniciada')
  }
  function cancelarCalibracao() {
    setCalibrando(false)
    setPontosCalib([])
    setPendente(null)
  }
  function onMapaClickCalibrar(e) {
    if (!calibrando || pendente || pontosCalib.length >= 2) return
    const box = mapBoxRef.current
    if (!box || !tamCanvas.width) return
    const r = box.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * tamCanvas.width
    const py = ((e.clientY - r.top) / r.height) * tamCanvas.height
    setPendente({ px, py })
  }
  function usarGpsAtual() {
    if (!pos) return
    setCalibLat(String(pos.lat.toFixed(6)))
    setCalibLng(String(pos.lng.toFixed(6)))
  }
  function confirmarPonto() {
    const lat = parseFloat(calibLat), lng = parseFloat(calibLng)
    if (!pendente || isNaN(lat) || isNaN(lng)) return
    setPontosCalib(ps => [...ps, { ...pendente, lat, lng }])
    setPendente(null); setCalibLat(''); setCalibLng('')
  }
  async function salvarCalibracao(novoBounds) {
    setCalibSalvando(true)
    log(`calibração calculada: lat ${novoBounds.latMin.toFixed(6)}~${novoBounds.latMax.toFixed(6)}, lng ${novoBounds.lngMin.toFixed(6)}~${novoBounds.lngMax.toFixed(6)}`)
    try {
      // Calibração manual é feita direto sobre a imagem inteira renderizada (o usuário toca
      // no que vê na tela), então zera qualquer viewport de GeoPDF detectado antes — senão a
      // posição ficaria deslocada, aplicando duas correções sobrepostas.
      const viewportCheio = { x: 0, y: 0, w: 1, h: 1 }
      if (modoAvulso) {
        if (avulsoId) {
          await salvarMetaMapaAvulso(avulsoId, { bounds: novoBounds, viewport: viewportCheio })
          log('calibração salva no dispositivo ✅')
        } else {
          log('calibração aplicada só nesta sessão — esse PDF não foi salvo offline, então ela não fica guardada pra próxima vez que você abrir esse arquivo.')
        }
      } else {
        const { error } = await supabase.from('fazendas').update({
          mapa_lat_min: novoBounds.latMin, mapa_lat_max: novoBounds.latMax,
          mapa_lng_min: novoBounds.lngMin, mapa_lng_max: novoBounds.lngMax,
          mapa_vp_x: viewportCheio.x, mapa_vp_y: viewportCheio.y, mapa_vp_w: viewportCheio.w, mapa_vp_h: viewportCheio.h,
        }).eq('id', fazenda.id)
        if (error) throw error
        log('calibração salva ✅')
      }
      setBoundsOverride(novoBounds)
      setViewportOverride(viewportCheio)
    } catch (e) {
      log(`ERRO ao salvar calibração: ${e?.message || e}`)
      setErro('Não consegui salvar a calibração: ' + (e?.message || 'confira sua conexão.'))
    } finally {
      setCalibSalvando(false)
      setCalibrando(false)
      setPontosCalib([])
    }
  }
  useEffect(() => {
    if (pontosCalib.length !== 2 || !tamCanvas.width) return
    const [A, B] = pontosCalib
    if (A.px === B.px || A.py === B.py) {
      log('calibração inválida: os 2 pontos precisam estar em posições bem diferentes (diagonais), tente de novo')
      setPontosCalib([])
      return
    }
    const dLng = (A.lng - B.lng) / ((A.px - B.px) / tamCanvas.width)
    const lngMin = A.lng - (A.px / tamCanvas.width) * dLng
    const lngMax = lngMin + dLng
    const vA = 1 - A.py / tamCanvas.height, vB = 1 - B.py / tamCanvas.height
    const dLat = (A.lat - B.lat) / (vA - vB)
    const latMin = A.lat - vA * dLat
    const latMax = latMin + dLat
    salvarCalibracao({
      latMin: Math.min(latMin, latMax), latMax: Math.max(latMin, latMax),
      lngMin: Math.min(lngMin, lngMax), lngMax: Math.max(lngMin, lngMax),
    })
  }, [pontosCalib]) // eslint-disable-line

  // Régua de escala + coordenadas — estilo Avenza. Escolhe o "degrau" redondo (5m, 10m,
  // 20m, 50m...) que fica com uma largura legível na tela, considerando o zoom atual.
  const ESCALA_DEGRAUS = [5,10,20,50,100,200,500,1000,2000,5000,10000,20000]
  function calcularEscala() {
    const box = mapBoxRef.current
    if (!bounds || !tamCanvas.width || !box) return null
    const r = box.getBoundingClientRect()
    if (!r.width) return null
    const latMed = (bounds.latMax + bounds.latMin) / 2
    const metrosPorGrauLng = 111320 * Math.cos(latMed * Math.PI / 180)
    const totalMetros = (bounds.lngMax - bounds.lngMin) * metrosPorGrauLng
    const metrosPorPixelTela = totalMetros / (r.width * viewport.w * zoom)
    if (!isFinite(metrosPorPixelTela) || metrosPorPixelTela <= 0) return null
    let escolhido = ESCALA_DEGRAUS[0]
    for (const deg of ESCALA_DEGRAUS) { if (deg / metrosPorPixelTela <= 140) escolhido = deg; else break }
    const larguraPx = escolhido / metrosPorPixelTela
    const label = escolhido >= 1000 ? `${escolhido/1000} km` : `${escolhido} m`
    return { larguraPx, label }
  }
  function formatarCoord(lat, lng) {
    const ns = lat >= 0 ? 'N' : 'S', ew = lng >= 0 ? 'L' : 'O'
    return `${Math.abs(lat).toFixed(6)}° ${ns}, ${Math.abs(lng).toFixed(6)}° ${ew}`
  }
  const escala = temMapa && !carregando ? calcularEscala() : null

  // Ponto da mira central — qual pixel do canvas está parado embaixo do crosshair fixo no
  // meio da tela, considerando o pan/zoom/rotação atuais (é o inverso da transform aplicada
  // no mapa). Atualiza a cada render, então acompanha o arrastar em tempo real.
  function pontoSobMira() {
    if (!tamCanvas.width || !tamCanvas.height) return null
    const s = escalaBase() * zoom
    if (!s) return null
    const rad = rotacao * Math.PI / 180
    const vx = -pan.x, vy = -pan.y
    const dx = (vx * Math.cos(rad) + vy * Math.sin(rad)) / s
    const dy = (-vx * Math.sin(rad) + vy * Math.cos(rad)) / s
    return { x: tamCanvas.width / 2 + dx, y: tamCanvas.height / 2 + dy }
  }
  // Generalização do pontoSobMira pra um ponto QUALQUER da tela — é a mesma inversa da
  // transform do container, só que partindo do dedo em vez do centro da tela. É o que
  // permite desenhar já rotacionado ou com o mapa arrastado e o traço cair no lugar certo.
  function telaParaCanvas(clientX, clientY) {
    const box = mapBoxRef.current
    if (!box || !tamCanvas.width || !tamCanvas.height) return null
    const s = escalaBase() * zoom
    if (!s) return null
    const r = box.getBoundingClientRect()
    const rad = rotacao * Math.PI / 180
    const vx = (clientX - r.left) - r.width / 2 - pan.x
    const vy = (clientY - r.top) - r.height / 2 - pan.y
    const dx = (vx * Math.cos(rad) + vy * Math.sin(rad)) / s
    const dy = (-vx * Math.sin(rad) + vy * Math.cos(rad)) / s
    return { x: tamCanvas.width / 2 + dx, y: tamCanvas.height / 2 + dy }
  }
  function comecarTraco(clientX, clientY) {
    const p = telaParaCanvas(clientX, clientY)
    if (!p) return
    // A grossura vira unidade de canvas aqui, uma vez só: assim o traço nasce com a
    // espessura que ele vê e depois cresce/encolhe junto com o mapa, como tinta na folha.
    const larg = espessuraTela / (escalaBase() * zoom)
    setTracoAtual({ pts: [p], cor: corTraco, larg })
  }
  function seguirTraco(clientX, clientY) {
    const p = telaParaCanvas(clientX, clientY)
    if (!p) return
    setTracoAtual(t => {
      if (!t) return t
      // Descarta micro-movimento: sem isso um toque parado vira centenas de pontos
      // iguais e o SVG fica pesado à toa.
      const ult = t.pts[t.pts.length - 1]
      const minimo = 1.5 / (escalaBase() * zoom)
      if (Math.hypot(p.x - ult.x, p.y - ult.y) < minimo) return t
      return { ...t, pts: [...t.pts, p] }
    })
  }
  function fecharTraco() {
    setTracoAtual(t => {
      // Um toque sem arrastar vira um ponto só: duplica pra virar um pingo visível,
      // senão o polyline de 1 ponto não desenha nada e o piloto acha que falhou.
      if (t && t.pts.length === 1) aplicarTracos(ts => [...ts, { ...t, pts: [t.pts[0], { x: t.pts[0].x + 0.01, y: t.pts[0].y }] }])
      else if (t && t.pts.length > 1) aplicarTracos(ts => [...ts, t])
      return null
    })
  }
  const pontoMira = temMapa && !carregando && !calibrando ? pontoSobMira() : null
  const coordMira = pontoMira && bounds ? pixelParaLatLng(pontoMira.x, pontoMira.y, bounds, tamCanvas.width, tamCanvas.height, viewport) : null
  const distMiraGps = coordMira && pos ? distanciaKm(coordMira.lat, coordMira.lng, pos.lat, pos.lng) : null

  // Pontos da medição convertidos pra pixel do canvas — refeito a cada render porque
  // depende do bounds/viewport vigentes.
  const pixelsMedida = medindo && bounds && tamCanvas.width
    ? pontosMedida.map(p => latLngParaPixel(p.lat, p.lng, bounds, tamCanvas.width, tamCanvas.height, viewport)).filter(Boolean)
    : []
  const medidaDistancia = medindo === 'linha' ? comprimentoMetros(pontosMedida) : 0
  const medidaArea = medindo === 'area' ? areaHectares(pontosMedida) : 0
  const medidaPerimetro = medindo === 'area' ? perimetroMetros(pontosMedida) : 0

  function addPontoMedida() {
    if (!coordMira) return
    setPontosMedida(v => [...v, { lat: coordMira.lat, lng: coordMira.lng }])
  }
  function desfazerPontoMedida() { setPontosMedida(v => v.slice(0, -1)) }
  function sairDaMedicao() { setMedindo(null); setPontosMedida([]) }
  const fmtDist = m => m >= 1000 ? (m/1000).toFixed(2) + ' km' : Math.round(m) + ' m'


  async function compartilharPontoMira() {
    if (!coordMira) return
    const lat = coordMira.lat.toFixed(6), lng = coordMira.lng.toFixed(6)
    const texto = modoAvulso
      ? `📍 Ponto de Interesse — ${nomeArquivoAvulso}\nCoordenadas: ${lat}, ${lng}\nGoogle Maps: https://maps.google.com/?q=${lat},${lng}\n\nMapeado via Orofly Agro 🚀`
      : `📍 Ponto de Interesse - Fazenda ${fazenda?.nome || ''}\nCoordenadas: ${lat}, ${lng}\nGoogle Maps: https://maps.google.com/?q=${lat},${lng}\n\nMapeado via Orofly Agro 🚀`
    // No desktop (sem Web Share API), o fallback abre uma aba nova pro wa.me — precisa
    // reservar essa janela AQUI, síncrono dentro do clique, antes de qualquer `await`
    // (o clipboard abaixo já quebraria isso), senão o navegador bloqueia o pop-up.
    const janela = !Capacitor.isNativePlatform() && !navigator.share ? window.open('', '_blank') : null
    // Copia pra área de transferência de brinde (funciona em qualquer navegador/webview,
    // sem depender do menu nativo abrir) — o compartilhamento continua sendo a ação principal.
    try { await navigator.clipboard?.writeText(texto) } catch { /* sem permissão de clipboard, sem problema */ }
    compartilharNativo({ text: texto, webFallbackUrl: `https://wa.me/?text=${encodeURIComponent(texto)}`, preOpenedWindow: janela })
  }

  // Versões simples — só a coordenada crua, sem nome/link/marca, pra quando o piloto só
  // quer colar o número em outro lugar rapidinho (planilha, mensagem, etc).
  const [coordCopiada, setCoordCopiada] = useState(false)
  async function copiarCoordenadaMira() {
    if (!coordMira) return
    const texto = `${coordMira.lat.toFixed(6)}, ${coordMira.lng.toFixed(6)}`
    try {
      await navigator.clipboard.writeText(texto)
      setCoordCopiada(true)
      setTimeout(() => setCoordCopiada(false), 1500)
      log(`coordenada copiada: ${texto}`)
    } catch (e) { log(`não consegui copiar: ${e?.message || e}`) }
  }
  function compartilharCoordenadaSimples() {
    if (!coordMira) return
    const lat = coordMira.lat.toFixed(6), lng = coordMira.lng.toFixed(6)
    const link = `https://maps.google.com/?q=${lat},${lng}`
    compartilharNativo({ text: link, webFallbackUrl: `https://wa.me/?text=${encodeURIComponent(link)}` })
  }

  const itemMenuStyle = { display:'block', width:'100%', textAlign:'left', background:'none', border:'none', borderBottom:'1px solid #eef3ee', color:'#26362d', fontSize:13, fontWeight:600, padding:'12px 14px', cursor:'pointer', textDecoration:'none' }

  return (
    <div style={{ position:'fixed', inset:0, zIndex:2000, background:'#1c2321', display:'flex', flexDirection:'column', overflow:'hidden' }}>
      <input ref={fileInputRef} type="file" accept={modoAvulso ? 'application/pdf,.pdf,image/jpeg,image/png,.jpg,.jpeg,.png' : 'application/pdf,.pdf'} style={{ display:'none' }} onChange={handleEscolherArquivo}/>

      {/* HUD topo — voltar / nome da fazenda / opções */}
      <div style={{ position:'absolute', top:0, left:0, right:0, zIndex:20, display:'flex', alignItems:'center', gap:10,
        padding:`${topo(10)} ${direita(12)} 24px ${esquerda(12)}`, background:'linear-gradient(rgba(11,18,16,.8),rgba(11,18,16,0))', pointerEvents:'none' }}>
        <button onClick={onClose} style={{ pointerEvents:'auto', width:36, height:36, borderRadius:'50%', background:'rgba(255,255,255,.14)', border:'none', color:'#fff', fontSize:18, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>←</button>
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ color:'#fff', fontWeight:700, fontSize:14, fontFamily:"'Syne',sans-serif", whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{modoAvulso ? nomeArquivoAvulso : fazenda?.nome}</div>
          <div style={{ color:'rgba(255,255,255,.65)', fontSize:11, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{modoAvulso ? '📄 PDF avulso' : fazenda?.cliente}</div>
        </div>
        {temMapa && !erro && (
          <button onClick={()=>setMenuAberto(v=>!v)} style={{ pointerEvents:'auto', width:36, height:36, borderRadius:'50%', background:'rgba(255,255,255,.14)', border:'none', color:'#fff', fontSize:18, fontWeight:700, cursor:'pointer', flexShrink:0 }}>⋯</button>
        )}
      </div>
      {menuAberto && <div onClick={()=>setMenuAberto(false)} style={{ position:'absolute', inset:0, zIndex:20 }}/>}
      {menuAberto && (
        <div style={{ position:'absolute', top:'calc(env(safe-area-inset-top,0px) + 54px)', right:direita(12), zIndex:21, background:'#fff', borderRadius:14, boxShadow:'0 10px 30px rgba(0,0,0,.4)', overflow:'hidden', minWidth:210 }}>
          {/* Medição só faz sentido com o mapa calibrado — sem bounds não há como
              converter pixel em coordenada, e a conta sairia inventada. */}
          {bounds && (
            <>
              <button onClick={()=>{ setDesenhoAtivo(true); setMedindo(null); setMenuAberto(false) }} style={itemMenuStyle}>✏️ Desenhar no mapa</button>
              <button onClick={()=>{ setMedindo('area'); setPontosMedida([]); setMenuAberto(false) }} style={itemMenuStyle}>📐 Medir área (hectares)</button>
              <button onClick={()=>{ setMedindo('linha'); setPontosMedida([]); setMenuAberto(false) }} style={itemMenuStyle}>📏 Medir distância</button>
            </>
          )}
          <button onClick={()=>{ iniciarCalibracao(); setMenuAberto(false) }} style={itemMenuStyle}>🎯 {bounds ? 'Recalibrar mapa' : 'Calibrar mapa'}</button>
          {/* Libera espaço no celular depois que o serviço acabou. O mapa continua no
              servidor: da próxima vez que abrir, baixa de novo. */}
          {!modoAvulso && fazenda?.id && (
            <button onClick={async()=>{
              setMenuAberto(false)
              if (!window.confirm('Apagar este mapa do aparelho? Ele continua guardado no sistema e será baixado de novo na próxima vez que você abrir — só não fica mais ocupando espaço no celular.')) return
              const n = await apagarMapaCache(fazenda.id)
              log(n ? `mapa apagado do aparelho (${n} arquivo${n>1?'s':''}) ✅` : 'não havia mapa guardado neste aparelho')
            }} style={itemMenuStyle}>🗑️ Apagar mapa do aparelho</button>
          )}
          <button disabled={enviando} onClick={()=>{ fileInputRef.current?.click(); setMenuAberto(false) }} style={itemMenuStyle}>🔄 {enviando ? 'Enviando...' : 'Trocar mapa (PDF)'}</button>
          {destino && (
            <a href={`https://maps.google.com/?q=${destino.lat},${destino.lng}`} target="_blank" rel="noreferrer" onClick={()=>setMenuAberto(false)} style={itemMenuStyle}>🗺️ Abrir no Maps</a>
          )}
          <button onClick={()=>{ setMostrarLog(v=>!v); setMenuAberto(false) }} style={{ ...itemMenuStyle, borderBottom:'none', color:'#7ba38f' }}>🐞 {mostrarLog ? 'Esconder' : 'Mostrar'} log (debug)</button>
        </div>
      )}

      {carregando && !temMapa && !erro ? (
        <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center' }}>
          <div style={{ fontSize:13, color:'#9fc2af' }}>Abrindo PDF...</div>
        </div>
      ) : !temMapa ? (
        <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', padding:24 }}>
          <div style={{ background:'#fff', borderRadius:18, padding:24, textAlign:'center', fontSize:13, color:'#5c7568', maxWidth:340, width:'100%' }}>
            {modoAvulso ? 'Nenhum PDF selecionado.' : 'Essa fazenda ainda não tem mapa cadastrado.'}
            <button disabled={enviando} onClick={()=>fileInputRef.current?.click()}
              style={{ display:'block', width:'100%', marginTop:14, background:'#00A86B', color:'#fff', border:'none', borderRadius:12, padding:'10px', fontSize:13, fontWeight:600, cursor:'pointer', opacity:enviando?.6:1 }}>
              {enviando?'Enviando...':'📤 Enviar mapa (PDF)'}
            </button>
            {destino && !enviando && (
              <a href={`https://maps.google.com/?q=${destino.lat},${destino.lng}`} target="_blank" rel="noreferrer"
                style={{ display:'block', marginTop:12, color:'#00A86B', fontWeight:600, textDecoration:'none' }}>🗺️ Abrir localização no Maps</a>
            )}
          </div>
        </div>
      ) : erro ? (
        <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', padding:24 }}>
          <div style={{ background:'#fdeaea', color:'#e5484d', borderRadius:18, padding:20, fontSize:13, maxWidth:340, width:'100%' }}>
            {erro}
            <button disabled={enviando} onClick={()=>fileInputRef.current?.click()}
              style={{ display:'block', width:'100%', marginTop:12, background:'#fff', color:'#e5484d', border:'1px solid #e5484d', borderRadius:12, padding:'10px', fontSize:13, fontWeight:600, cursor:'pointer', opacity:enviando?.6:1 }}>
              {enviando?'Enviando...':'📤 Enviar mapa de novo (PDF)'}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div ref={mapBoxRef}
            style={{ flex:1, position:'relative', overflow:'hidden',
              backgroundColor:'#1c2321',
              backgroundImage:'linear-gradient(rgba(255,255,255,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.06) 1px,transparent 1px)',
              backgroundSize:'26px 26px', touchAction:'none',
              cursor: (calibrando || desenhoAtivo && !ferramentaMao) ? 'crosshair' : 'grab', userSelect:'none' }}
            onTouchStart={onMapaTouchStart} onTouchMove={onMapaTouchMove} onTouchEnd={onMapaTouchEnd}
            onMouseDown={onMapaMouseDown} onMouseMove={onMapaMouseMove} onMouseUp={onMapaMouseUp} onMouseLeave={onMapaMouseUp}
            onDoubleClick={desenhoAtivo && !ferramentaMao ? undefined : resetZoom} onClick={onMapaClickCalibrar}>
            {carregando && <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', fontSize:13, color:'#9fc2af' }}>Abrindo mapa...</div>}
            {/* O canvas precisa ficar sempre montado (mesmo com tamCanvas ainda 0/0) — é nele
                que o useEffect de carregamento renderiza o PDF via canvasRef.current; se isso
                aqui virar condicional em tamCanvas.width, o canvas nunca chega a existir no DOM
                a tempo (tamCanvas só é preenchido DEPOIS que o render acontece: fica um "ovo e
                galinha" e o mapa nunca aparece). */}
            <div style={{
              position:'absolute', left:'50%', top:'50%', width:tamCanvas.width || '100%', height:tamCanvas.height || '100%',
              transformOrigin:'center center',
              transform:`translate(-50%,-50%) translate(${pan.x}px,${pan.y}px) rotate(${rotacao}deg) scale(${escalaBase()*zoom})`,
              transition: transicaoSuave ? 'transform .35s ease' : 'none',
              display: carregando ? 'none' : 'block' }}>
              <canvas ref={canvasRef} style={{ width:'100%', height:'100%', display:'block', boxShadow:'0 4px 30px rgba(0,0,0,.5)' }} />
              {/* Desenho à mão livre — dentro do container transformado, igual à medição,
                  então acompanha pan/zoom/rotação sem conta nenhuma. Fica logo acima do
                  canvas e abaixo do pin do GPS: o risco não pode tapar onde você está. */}
              {(tracos.length > 0 || tracoAtual) && tamCanvas.width > 0 && (
                <svg viewBox={`0 0 ${tamCanvas.width} ${tamCanvas.height}`} preserveAspectRatio="none"
                  style={{ position:'absolute', inset:0, width:'100%', height:'100%', pointerEvents:'none', overflow:'visible' }}>
                  {[...tracos, ...(tracoAtual ? [tracoAtual] : [])].map((t, i) => (
                    <polyline key={i} points={t.pts.map(p=>`${p.x},${p.y}`).join(' ')}
                      fill="none" stroke={t.cor} strokeWidth={t.larg}
                      strokeLinecap="round" strokeLinejoin="round"/>
                  ))}
                </svg>
              )}
              {pinPx && !calibrando && tamCanvas.width > 0 && (
                <>
                  {precisaoPctX != null && (
                    <div style={{
                      position:'absolute', left:`${(pinPx.x/tamCanvas.width)*100}%`, top:`${(pinPx.y/tamCanvas.height)*100}%`,
                      width:`${precisaoPctX}%`, height:`${precisaoPctY}%`, transform:'translate(-50%,-50%)', borderRadius:'50%',
                      background:'rgba(14,159,110,.15)', border:'1px solid rgba(14,159,110,.55)', pointerEvents:'none',
                    }}/>
                  )}
                  <div style={{
                    position:'absolute', left:`${(pinPx.x/tamCanvas.width)*100}%`, top:`${(pinPx.y/tamCanvas.height)*100}%`,
                    transform:`translate(-50%,-50%) scale(${1/(escalaBase()*zoom)})`, width:20, height:20, borderRadius:'50%',
                    background: pinPx.dentro ? '#00A86B' : '#e5484d', border:'3px solid #fff',
                    boxShadow:'0 0 0 6px ' + (pinPx.dentro ? 'rgba(14,159,110,.25)' : 'rgba(229,72,77,.25)'),
                  }}/>
                </>
              )}
              {/* Medição — desenhada dentro do container transformado, então acompanha
                  pan, zoom e rotação sem conta nenhuma extra. O traço é dividido pela
                  escala pra ficar com a mesma grossura na tela em qualquer zoom. */}
              {medindo && pixelsMedida.length > 0 && tamCanvas.width > 0 && (
                <>
                  <svg viewBox={`0 0 ${tamCanvas.width} ${tamCanvas.height}`} preserveAspectRatio="none"
                    style={{ position:'absolute', inset:0, width:'100%', height:'100%', pointerEvents:'none', overflow:'visible' }}>
                    {medindo === 'area' && pixelsMedida.length >= 3 && (
                      <polygon points={pixelsMedida.map(p=>`${p.x},${p.y}`).join(' ')}
                        fill="rgba(255,176,32,.22)" stroke="none"/>
                    )}
                    <polyline
                      points={[...pixelsMedida, ...(medindo==='area' && pixelsMedida.length>=3 ? [pixelsMedida[0]] : [])].map(p=>`${p.x},${p.y}`).join(' ')}
                      fill="none" stroke="#ffb020" strokeWidth={3/(escalaBase()*zoom)}
                      strokeLinecap="round" strokeLinejoin="round"
                      strokeDasharray={medindo==='area' && pixelsMedida.length<3 ? `${6/(escalaBase()*zoom)} ${5/(escalaBase()*zoom)}` : undefined}/>
                  </svg>
                  {pixelsMedida.map((p,i) => (
                    <div key={i} style={{
                      position:'absolute', left:`${(p.x/tamCanvas.width)*100}%`, top:`${(p.y/tamCanvas.height)*100}%`,
                      transform:`translate(-50%,-50%) scale(${1/(escalaBase()*zoom)})`,
                      width:18, height:18, borderRadius:'50%', background:'#ffb020', border:'2px solid #fff',
                      display:'flex', alignItems:'center', justifyContent:'center', color:'#0b1210', fontSize:10, fontWeight:800,
                      boxShadow:'0 2px 6px rgba(0,0,0,.4)', pointerEvents:'none',
                    }}>{i+1}</div>
                  ))}
                </>
              )}
              {calibrando && tamCanvas.width > 0 && [...pontosCalib, ...(pendente ? [pendente] : [])].map((p,i) => (
                <div key={i} style={{
                  position:'absolute', left:`${(p.px/tamCanvas.width)*100}%`, top:`${(p.py/tamCanvas.height)*100}%`,
                  transform:'translate(-50%,-50%)', width:22, height:22, borderRadius:'50%',
                  background: i < pontosCalib.length ? '#00A86B' : '#ffb020', border:'3px solid #fff',
                  display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontSize:11, fontWeight:700,
                  boxShadow:'0 2px 6px rgba(0,0,0,.35)',
                }}>{i+1}</div>
              ))}
            </div>
            {/* Mira central (estilo Avenza) — fica parada no meio da tela enquanto o mapa se
                move por baixo (fora da camada com pan/zoom/rotação, de propósito). */}
            {!carregando && !calibrando && (
              <div style={{ position:'absolute', left:'50%', top:'50%', transform:'translate(-50%,-50%)', width:34, height:34, pointerEvents:'none' }}>
                <svg width="34" height="34" viewBox="0 0 34 34">
                  <circle cx="17" cy="17" r="9" fill="none" stroke="rgba(255,255,255,.85)" strokeWidth="1.4"/>
                  <circle cx="17" cy="17" r="9" fill="none" stroke="rgba(11,18,16,.5)" strokeWidth="3.4" opacity=".25"/>
                  <line x1="17" y1="0" x2="17" y2="9" stroke="rgba(255,255,255,.85)" strokeWidth="1.4"/>
                  <line x1="17" y1="25" x2="17" y2="34" stroke="rgba(255,255,255,.85)" strokeWidth="1.4"/>
                  <line x1="0" y1="17" x2="9" y2="17" stroke="rgba(255,255,255,.85)" strokeWidth="1.4"/>
                  <line x1="25" y1="17" x2="34" y2="17" stroke="rgba(255,255,255,.85)" strokeWidth="1.4"/>
                </svg>
              </div>
            )}
            {(zoom>1.02||zoom<0.98) && !calibrando && (
              <button onClick={resetZoom} style={{ position:'absolute', right:direita(8), bottom:160, background:'rgba(11,18,16,.75)', color:'#fff', border:'none', borderRadius:20, padding:'6px 12px', fontSize:11, fontWeight:600, cursor:'pointer' }}>
                ⤢ {zoom.toFixed(1)}x — resetar
              </button>
            )}
            {escala && !calibrando && (
              <div style={{ position:'absolute', left:esquerda(12), bottom:160, display:'flex', flexDirection:'column', alignItems:'flex-start', pointerEvents:'none' }}>
                <div style={{ width:escala.larguraPx, height:4, background:'rgba(11,18,16,.75)', borderLeft:'2px solid rgba(11,18,16,.75)', borderRight:'2px solid rgba(11,18,16,.75)' }}/>
                <span style={{ fontSize:10, fontWeight:700, color:'#fff', background:'rgba(11,18,16,.75)', borderRadius:6, padding:'1px 5px', marginTop:2 }}>{escala.label}</span>
              </div>
            )}
            {temMapa && !carregando && !calibrando && (
              <button onClick={alternarBussola} title="Bússola — toque pra girar o mapa seguindo a direção do celular, ou resetar pro norte"
                style={{ position:'absolute', right:direita(8), top:'calc(env(safe-area-inset-top,0px) + 62px)', width:34, height:34, borderRadius:'50%', padding:0,
                  background: seguindoBussola ? '#00A86B' : 'rgba(11,18,16,.75)', border:'none', cursor:'pointer',
                  display:'flex', alignItems:'center', justifyContent:'center' }}>
                <div style={{ position:'relative', width:14, height:14 }}>
                  <div style={{ position:'absolute', inset:0, transform:`rotate(${-rotacao}deg)`, transition: transicaoSuave ? 'transform .35s ease' : 'none' }}>
                    <div style={{ position:'absolute', left:'50%', top:0, transform:'translateX(-50%)', width:0, height:0, borderLeft:'4.5px solid transparent', borderRight:'4.5px solid transparent', borderBottom:'8px solid #ff5c5c' }}/>
                    <div style={{ position:'absolute', left:'50%', bottom:0, transform:'translateX(-50%)', width:0, height:0, borderLeft:'4.5px solid transparent', borderRight:'4.5px solid transparent', borderTop:'8px solid #dfe8e2' }}/>
                  </div>
                </div>
              </button>
            )}
            {calibrando && (
              <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'flex-start', justifyContent:'center', pointerEvents:'none', paddingTop:'calc(env(safe-area-inset-top,0px) + 62px)' }}>
                <div style={{ background:'rgba(11,18,16,.85)', color:'#fff', fontSize:11.5, fontWeight:600, borderRadius:10, padding:'6px 12px', textAlign:'center', pointerEvents:'none' }}>
                  {pendente ? 'Informe a coordenada desse ponto abaixo ⬇️' : `Toque no ${pontosCalib.length===0?'1º':'2º'} ponto que você reconhece no mapa`}
                </div>
              </div>
            )}
          </div>

          {/* Banner flutuante do rodapé — coordenada da MIRA central (não do GPS), atualiza
              em tempo real conforme arrasta o mapa, com a distância até você e um botão de
              compartilhar esse ponto exato. */}
          {/* Barra da MEDIÇÃO — ocupa o lugar da barra de coordenada enquanto mede, pra
              não empilhar dois painéis em cima do mapa num celular. */}
          {medindo && !calibrando && !calibrandoImagem && (
            <div style={{ position:'absolute', left:esquerda(12), right:direita(12), zIndex:16, bottom:'calc(env(safe-area-inset-bottom,0px) + 16px)',
              background:'rgba(11,18,16,.9)', color:'#fff', borderRadius:14, padding:'11px 12px' }}>
              <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:9 }}>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:10.5, color:'#ffb020', fontWeight:700, letterSpacing:.4 }}>
                    {medindo==='area' ? '📐 MEDINDO ÁREA' : '📏 MEDINDO DISTÂNCIA'} · {pontosMedida.length} {pontosMedida.length===1?'ponto':'pontos'}
                  </div>
                  <div style={{ fontSize:17, fontWeight:800, marginTop:2 }}>
                    {medindo==='area'
                      ? (pontosMedida.length>=3 ? `${medidaArea.toFixed(2)} ha` : '—')
                      : (pontosMedida.length>=2 ? fmtDist(medidaDistancia) : '—')}
                  </div>
                  <div style={{ fontSize:10.5, color:'#9fc2af', marginTop:1 }}>
                    {medindo==='area'
                      ? (pontosMedida.length>=3 ? `perímetro ${fmtDist(medidaPerimetro)}` : 'marque pelo menos 3 pontos')
                      : (pontosMedida.length>=2 ? `${pontosMedida.length-1} ${pontosMedida.length-1===1?'trecho':'trechos'}` : 'marque pelo menos 2 pontos')}
                  </div>
                </div>
                <button onClick={sairDaMedicao} title="Sair da medição"
                  style={{ width:34, height:34, borderRadius:'50%', background:'rgba(255,255,255,.15)', border:'none', color:'#fff', fontSize:15, cursor:'pointer', flexShrink:0 }}>✕</button>
              </div>
              <div style={{ display:'flex', gap:7 }}>
                <button onClick={addPontoMedida} disabled={!coordMira}
                  style={{ flex:2, background:'#ffb020', color:'#0b1210', border:'none', borderRadius:11, padding:'11px', fontSize:13, fontWeight:800, cursor:'pointer', opacity: coordMira?1:.4 }}>
                  ＋ Marcar ponto na mira
                </button>
                <button onClick={desfazerPontoMedida} disabled={!pontosMedida.length}
                  style={{ flex:1, background:'rgba(255,255,255,.15)', color:'#fff', border:'none', borderRadius:11, padding:'11px', fontSize:12.5, fontWeight:700, cursor:'pointer', opacity: pontosMedida.length?1:.4 }}>
                  ↩ Desfazer
                </button>
              </div>
            </div>
          )}

          {/* Barra do DESENHO — mesma vaga da barra de coordenada, pra não empilhar dois
              painéis sobre o mapa num celular. */}
          {desenhoAtivo && !medindo && !calibrando && !calibrandoImagem && (
            <div style={{ position:'absolute', left:esquerda(12), right:direita(12), zIndex:16, bottom:'calc(env(safe-area-inset-bottom,0px) + 16px)',
              background:'rgba(11,18,16,.92)', color:'#fff', borderRadius:14, padding:'11px 12px' }}>
              <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10 }}>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:10.5, color:'#ffb020', fontWeight:700, letterSpacing:.4 }}>
                    ✏️ DESENHANDO · {tracos.length} {tracos.length===1?'traço':'traços'}
                  </div>
                  <div style={{ fontSize:10.5, color:'#9fc2af', marginTop:2 }}>
                    {ferramentaMao ? 'Arraste pra mover o mapa' : 'Risque com um dedo · dois dedos movem e giram o mapa'}
                  </div>
                </div>
                <button onClick={()=>setDesenhoAtivo(false)} title="Sair do desenho"
                  style={{ width:34, height:34, borderRadius:'50%', background:'rgba(255,255,255,.15)', border:'none', color:'#fff', fontSize:15, cursor:'pointer', flexShrink:0 }}>✕</button>
              </div>

              {/* Cor: atalhos pras 4 de sempre + o arco-íris pra qualquer outra. O gradiente
                  é o próprio controle — arrastar nele escolhe o matiz. */}
              <div style={{ display:'flex', gap:7, marginBottom:9 }}>
                {[[false,'✏️ Riscar'],[true,'🖐️ Mover']].map(([mao,label]) => (
                  <button key={label} onClick={()=>setFerramentaMao(mao)}
                    style={{ flex:1, background: ferramentaMao===mao ? '#ffb020' : 'rgba(255,255,255,.15)',
                      color: ferramentaMao===mao ? '#0b1210' : '#fff', border:'none', borderRadius:11,
                      padding:'9px', fontSize:12.5, fontWeight:700, cursor:'pointer' }}>{label}</button>
                ))}
              </div>

              <div style={{ display:'flex', alignItems:'center', gap:7, marginBottom:9, opacity: ferramentaMao?.45:1 }}>
                {CORES_ATALHO.map(c => (
                  <button key={c} onClick={()=>setCorTraco(c)} title={c}
                    style={{ width:26, height:26, borderRadius:'50%', background:c, flexShrink:0, cursor:'pointer',
                      border: corTraco===c ? '3px solid #ffb020' : '2px solid rgba(255,255,255,.35)' }}/>
                ))}
                <div style={{ flex:1, minWidth:0, position:'relative', height:26 }}>
                  <input type="range" min={0} max={359} value={matizDaCor(corTraco)}
                    onChange={e=>setCorTraco(hslParaHex(Number(e.target.value)))}
                    style={{ width:'100%', height:26, margin:0, cursor:'pointer', appearance:'none', WebkitAppearance:'none',
                      borderRadius:13, border:'2px solid rgba(255,255,255,.35)',
                      background:GRADIENTE_MATIZ }}/>
                </div>
              </div>

              {/* Espessura: o círculo à esquerda mostra o tamanho real do traço. */}
              <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10, opacity: ferramentaMao?.45:1 }}>
                <div style={{ width:30, height:30, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                  <div style={{ width:Math.min(28,espessuraTela), height:Math.min(28,espessuraTela), borderRadius:'50%', background:corTraco,
                    border: corTraco==='#ffffff' ? '1px solid rgba(0,0,0,.3)' : 'none' }}/>
                </div>
                <input type="range" min={1} max={60} value={espessuraTela}
                  onChange={e=>setEspessuraTela(Number(e.target.value))}
                  style={{ flex:1, accentColor:'#ffb020', cursor:'pointer' }}/>
                <span style={{ fontSize:11, color:'#9fc2af', width:34, textAlign:'right', flexShrink:0 }}>{espessuraTela} px</span>
              </div>

              <div style={{ display:'flex', gap:7 }}>
                <button onClick={()=>aplicarTracos(ts=>ts.slice(0,-1))} disabled={!tracos.length}
                  style={{ flex:1, background:'rgba(255,255,255,.15)', color:'#fff', border:'none', borderRadius:11, padding:'11px', fontSize:12.5, fontWeight:700, cursor:'pointer', opacity: tracos.length?1:.4 }}>
                  ↩ Desfazer
                </button>
                <button onClick={()=>{ if(tracos.length && window.confirm('Apagar todos os traços deste mapa?')) aplicarTracos([]) }} disabled={!tracos.length}
                  style={{ flex:1, background:'rgba(255,255,255,.15)', color:'#fff', border:'none', borderRadius:11, padding:'11px', fontSize:12.5, fontWeight:700, cursor:'pointer', opacity: tracos.length?1:.4 }}>
                  🧹 Limpar
                </button>
              </div>
            </div>
          )}

          {!medindo && !desenhoAtivo && !calibrando && !calibrandoImagem && (
            <div style={{ position:'absolute', left:esquerda(12), right:direita(12), zIndex:15, bottom:'calc(env(safe-area-inset-bottom,0px) + 16px)',
              background:'rgba(11,18,16,.82)', color:'#fff', borderRadius:14, padding:'10px 12px', display:'flex', alignItems:'center', gap:10 }}>
              <div style={{ flex:1, minWidth:0 }}>
                {!bounds ? (
                  <div style={{ fontSize:12, fontWeight:600, color:'#ffcf8a' }}>⚠️ Mapa não calibrado — use "🎯 Calibrar mapa" no menu ⋯</div>
                ) : coordMira ? (
                  <>
                    {/* A etiqueta divide a linha com a coordenada quando cabe e cai pra linha
                        de baixo quando não — o minWidth da coordenada é que força a quebra.
                        Sem isso o flex encolhia a coordenada e sumia com a longitude inteira,
                        que é justamente o que o piloto veio ler. */}
                    <div style={{ display:'flex', alignItems:'center', gap:7, flexWrap:'wrap', rowGap:3 }}>
                      <span style={{ fontFamily:'ui-monospace,monospace', fontSize:11.5, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', flex:'1 1 auto', minWidth:172 }}>
                        🎯 {formatarCoord(coordMira.lat, coordMira.lng)}
                      </span>
                      {/* Altitude ao lado da coordenada: é ali que o piloto olha, e no fim da
                          linha de baixo ninguém achava. O "~" lembra que o GPS do celular erra
                          bem mais na altura que no plano — dezenas de metros. */}
                      {pos && Number.isFinite(pos.altitude) && (
                        <span style={{ background:'rgba(255,176,32,.18)', color:'#ffcf8a', borderRadius:7,
                          padding:'2px 7px', fontWeight:700, fontSize:11, whiteSpace:'nowrap', flexShrink:0 }}>
                          ⛰️ ~{Math.round(pos.altitude)} m
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize:10.5, color: gpsErro && !pos ? '#ffb0a0' : '#9fc2af', marginTop:2, display:'flex', alignItems:'center', gap:7, flexWrap:'wrap' }}>
                      {pos ? (
                        <span>a {distMiraGps<1 ? Math.round(distMiraGps*1000)+'m' : distMiraGps.toFixed(1)+'km'} de você</span>
                      ) : gpsErro ? `⚠️ sem sinal de GPS (${gpsErro}) — verifique se o GPS do celular está ligado`
                        : 'buscando seu GPS...'}
                    </div>
                  </>
                ) : (
                  <div style={{ fontSize:12, color:'#9fc2af' }}>📡 Carregando posição...</div>
                )}
              </div>
              {coordMira && (
                <div style={{ display:'flex', gap:6, flexShrink:0 }}>
                  <button onClick={copiarCoordenadaMira} title="Copiar só a coordenada"
                    style={{ width:34, height:34, borderRadius:'50%', background: coordCopiada ? '#00A86B' : 'rgba(255,255,255,.15)', border:'none', color:'#fff', fontSize:14, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                    {coordCopiada ? '✓' : '📋'}
                  </button>
                  <button onClick={compartilharCoordenadaSimples} title="Compartilhar só a coordenada"
                    style={{ width:34, height:34, borderRadius:'50%', background:'rgba(255,255,255,.15)', border:'none', color:'#fff', fontSize:14, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                    📨
                  </button>
                  <button onClick={compartilharPontoMira} title="Compartilhar ponto completo (com nome e link do Maps)"
                    style={{ width:38, height:38, borderRadius:'50%', background:'#25D366', border:'none', color:'#fff', fontSize:17, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                    📤
                  </button>
                </div>
              )}
            </div>
          )}

          {/* FAB — centraliza e trava a câmera na posição do GPS */}
          {!calibrando && !calibrandoImagem && (
            <button onClick={alternarSeguirGps} disabled={!pinPx} title="Centralizar na minha localização"
              style={{ position:'absolute', right:direita(14), zIndex:15, bottom:'calc(env(safe-area-inset-bottom,0px) + 96px)',
                width:52, height:52, borderRadius:'50%', border:'none', fontSize:21, cursor: pinPx ? 'pointer' : 'default',
                background: seguindoGps ? '#00A86B' : '#fff', color: seguindoGps ? '#fff' : '#00A86B',
                boxShadow:'0 4px 16px rgba(0,0,0,.4)', opacity: pinPx ? 1 : .5 }}>
              🎯
            </button>
          )}

          {calibrando && (
            <div style={{ position:'absolute', left:0, right:0, bottom:0, zIndex:20, background:'#fff', borderTopLeftRadius:20, borderTopRightRadius:20,
              padding:`14px ${direita(16)} ${base(16)} ${esquerda(16)}`, display:'flex', flexDirection:'column', gap:8, boxShadow:'0 -10px 30px rgba(0,0,0,.35)' }}>
              {pendente ? (
                <>
                  <div style={{ fontSize:11, fontWeight:700, color:'#5c7568' }}>COORDENADA DO PONTO {pontosCalib.length+1}</div>
                  <div style={{ display:'flex', gap:6 }}>
                    <input placeholder="Latitude" value={calibLat} onChange={e=>setCalibLat(e.target.value)} type="number"
                      style={{ flex:1, border:'1px solid #e0ece5', borderRadius:8, padding:'8px 10px', fontSize:12.5 }}/>
                    <input placeholder="Longitude" value={calibLng} onChange={e=>setCalibLng(e.target.value)} type="number"
                      style={{ flex:1, border:'1px solid #e0ece5', borderRadius:8, padding:'8px 10px', fontSize:12.5 }}/>
                  </div>
                  {pos && (
                    <button onClick={usarGpsAtual} style={{ alignSelf:'flex-start', background:'none', border:'none', color:'#00A86B', fontSize:11.5, fontWeight:600, cursor:'pointer', padding:0 }}>
                      📡 Usar minha localização atual (só se você estiver nesse ponto agora)
                    </button>
                  )}
                  <div style={{ display:'flex', gap:8 }}>
                    <button onClick={()=>setPendente(null)} style={{ flex:1, background:'#fff', color:'#5c7568', border:'1px solid #dcebe3', borderRadius:10, padding:'9px', fontSize:12.5, fontWeight:600, cursor:'pointer' }}>Cancelar ponto</button>
                    <button onClick={confirmarPonto} disabled={!calibLat||!calibLng} style={{ flex:1, background:'#00A86B', color:'#fff', border:'none', borderRadius:10, padding:'9px', fontSize:12.5, fontWeight:600, cursor:'pointer', opacity:(!calibLat||!calibLng)?.5:1 }}>Confirmar ponto</button>
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontSize:11.5, color:'#5c7568' }}>
                    🎯 Toque em 2 pontos <strong>bem afastados e em diagonal</strong> no mapa que você reconhece na realidade (ex: canto do talhão, cruzamento de estrada). Pra cada um, informe a coordenada real — se estiver lá agora, é só usar o GPS.
                  </div>
                  {calibSalvando && <div style={{ fontSize:11.5, color:'#00A86B', fontWeight:600 }}>Salvando calibração...</div>}
                  <button onClick={cancelarCalibracao} style={{ alignSelf:'flex-start', background:'none', border:'none', color:'#7ba38f', fontSize:11.5, fontWeight:600, cursor:'pointer', padding:0 }}>✕ Cancelar calibração</button>
                </>
              )}
            </div>
          )}

          {calibrandoImagem && (
            <div style={{ position:'absolute', left:0, right:0, bottom:0, zIndex:20, background:'#fff', borderTopLeftRadius:20, borderTopRightRadius:20,
              padding:`14px ${direita(16)} ${base(16)} ${esquerda(16)}`, display:'flex', flexDirection:'column', gap:8, boxShadow:'0 -10px 30px rgba(0,0,0,.35)', maxHeight:'70vh', overflowY:'auto' }}>
              <div style={{ fontSize:11.5, color:'#5c7568' }}>
                📐 Leia as coordenadas impressas nas bordas da imagem e digite os 2 cantos abaixo pra alinhar o mapa com o GPS.
              </div>
              {ocrRodando && (
                <div style={{ fontSize:11.5, color:'#7ba38f', fontWeight:600, display:'flex', alignItems:'center', gap:6 }}>
                  🔍 Lendo coordenadas da foto automaticamente...
                </div>
              )}
              {ocrEncontrou && !ocrRodando && (
                <div style={{ fontSize:11.5, color:'#00A86B', fontWeight:600, background:'#e3f7ec', borderRadius:10, padding:'8px 10px' }}>
                  ✨ Coordenadas detectadas na foto! Confira se os valores conferem com as bordas do mapa antes de calibrar.
                </div>
              )}
              <div style={{ fontSize:11, fontWeight:700, color:'#5c7568' }}>CANTO SUPERIOR ESQUERDO (NW)</div>
              <div style={{ display:'flex', gap:6 }}>
                <input placeholder="Latitude" value={imgNwLat} onChange={e=>setImgNwLat(e.target.value)} type="number"
                  style={{ flex:1, border:'1px solid #e0ece5', borderRadius:8, padding:'8px 10px', fontSize:12.5 }}/>
                <input placeholder="Longitude" value={imgNwLng} onChange={e=>setImgNwLng(e.target.value)} type="number"
                  style={{ flex:1, border:'1px solid #e0ece5', borderRadius:8, padding:'8px 10px', fontSize:12.5 }}/>
              </div>
              <div style={{ fontSize:11, fontWeight:700, color:'#5c7568', marginTop:4 }}>CANTO INFERIOR DIREITO (SE)</div>
              <div style={{ display:'flex', gap:6 }}>
                <input placeholder="Latitude" value={imgSeLat} onChange={e=>setImgSeLat(e.target.value)} type="number"
                  style={{ flex:1, border:'1px solid #e0ece5', borderRadius:8, padding:'8px 10px', fontSize:12.5 }}/>
                <input placeholder="Longitude" value={imgSeLng} onChange={e=>setImgSeLng(e.target.value)} type="number"
                  style={{ flex:1, border:'1px solid #e0ece5', borderRadius:8, padding:'8px 10px', fontSize:12.5 }}/>
              </div>
              {imgCalibSalvando && <div style={{ fontSize:11.5, color:'#00A86B', fontWeight:600 }}>Salvando calibração...</div>}
              <button onClick={salvarCalibracaoImagem} disabled={!imgNwLat||!imgNwLng||!imgSeLat||!imgSeLng||imgCalibSalvando}
                style={{ background:'#00A86B', color:'#fff', border:'none', borderRadius:10, padding:'10px', fontSize:12.5, fontWeight:600, cursor:'pointer', marginTop:6, opacity:(!imgNwLat||!imgNwLng||!imgSeLat||!imgSeLng)?.5:1 }}>
                Calibrar imagem
              </button>
            </div>
          )}
        </>
      )}

      {/* Log de diagnóstico — escondido por padrão, só aparece via menu ⋯ "Mostrar log (debug)" */}
      {mostrarLog && logs.length > 0 && (
        <div style={{ position:'absolute', left:esquerda(12), right:direita(12), zIndex:22, bottom:'calc(env(safe-area-inset-bottom,0px) + 16px)', background:'#0b1210', borderRadius:12, padding:10, maxHeight:'40vh', display:'flex', flexDirection:'column' }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:6 }}>
            <span style={{ fontSize:10, fontWeight:700, color:'#8fe6b8', letterSpacing:.5 }}>LOG (debug)</span>
            <div style={{ display:'flex', gap:6 }}>
              <button onClick={()=>compartilharNativo({ text: logs.join('\n') })}
                style={{ background:'#1a3a2c', color:'#8fe6b8', border:'none', borderRadius:8, padding:'4px 8px', fontSize:10, fontWeight:600, cursor:'pointer' }}>📤 Compartilhar</button>
              <button onClick={()=>setLogs([])}
                style={{ background:'#1a3a2c', color:'#8fe6b8', border:'none', borderRadius:8, padding:'4px 8px', fontSize:10, fontWeight:600, cursor:'pointer' }}>Limpar</button>
              <button onClick={()=>setMostrarLog(false)}
                style={{ background:'#1a3a2c', color:'#8fe6b8', border:'none', borderRadius:8, padding:'4px 8px', fontSize:10, fontWeight:600, cursor:'pointer' }}>✕</button>
            </div>
          </div>
          <div style={{ overflowY:'auto', fontFamily:'ui-monospace,monospace', fontSize:10, color:'#c8eed8', lineHeight:1.5 }}>
            {logs.map((l,i)=><div key={i} style={{ wordBreak:'break-word' }}>{l}</div>)}
          </div>
        </div>
      )}
    </div>
  )
}
