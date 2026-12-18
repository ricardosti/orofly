import React, { useState, useRef, useCallback, useEffect } from 'react'
import { useTheme } from '../lib/theme'
import { ComposedChart, BarChart, Line, Area, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import { gerarPDFCliente, calcularGastoProdutos, parseDoseProduto, areaLiquida, rateioPorTalhao, setEmpresaConfig } from '../lib/pdf'
import { resolverTemplate, montarTextoWhatsapp } from '../lib/reportTemplates'
import { registrarPush, enviarNotificacao } from '../lib/notifications'
import { compartilharNativo, salvarOuCompartilharPdf } from '../lib/nativeShare'
import ProfileModal from '../components/ProfileModal'
import MapaFazendaViewer from '../components/MapaFazendaViewer'
import DocumentosFazenda from '../components/DocumentosFazenda'
import { guardarDocumentosDaFazenda } from '../lib/documentosFazenda'
import ImageAnnotator from '../components/ImageAnnotator'
import { urlAssinada, esquecerUrl } from '../lib/storageUrl'
import { registrar, enviarAtividadesGuardadas } from '../lib/atividade'
import { ordenarPorNome, ordenarNomes } from '../lib/ordenar'
import { buscarTodas } from '../lib/buscarTodas'
import { listarMapasAvulsos, excluirMapaAvulso } from '../lib/mapasAvulsos'
import { reverseGeocode } from '../lib/geocode'
import { lerNotaFiscal, lerNotaPorOcr, consultarSefaz } from '../lib/notaFiscal'
import { guardarNaFila, removerDaFila, listarFila, enviarDespesa, ehFalhaDeRede, comPrazo, pedirArmazenamentoPersistente, guardarIncidenteNaFila, removerIncidenteDaFila, listarIncidentesNaFila, enviarIncidente } from '../lib/filaDespesas'
import VeiculoPiloto from '../components/VeiculoPiloto'
import { listarVoosNaFila, enfileirarVoo, removerVooDaFila, guardarFoto, apagarFoto, fotosDoVoo, arquivoGuardado, apagarFotosDoVoo, enviarFotosGuardadas, enviarLinhaDoVoo } from '../lib/filaVoos'
import { comprimirImagem } from '../lib/imagem'
import { abrirCamera, abrirGaleria, cameraNativaDisponivel } from '../lib/camera'
import { CATEGORIA_DESPESA_OPTS, iconeCategoria, TIPOS_COMBUSTIVEL, tiposDoCombustivel, juntarCombustiveis, conferirDivisao, descreverCombustivel } from '../lib/categoriasDespesa'
import { dataLocal, fmtData, isoLocal, hojeISO } from '../lib/datas'
import { formatarQtd, areaPossivel, formatarHa, formatarDose, formatarTotalProduto } from '../lib/calda'
import { ehClienteNardini, gerarFormularioNardini, nomeArquivoFormularioNardini } from '../lib/formularioNardini'
import { paramsEfetivos, camposDoFormulario } from '../lib/paramsPadrao'
import { limparFicha, referenciaUltimaLeitura, INTERVALO_LEITURA_MIN, intervaloValido, climaSerie, leiturasFaltando, climaAgora } from '../lib/monitoramentoClima'
import { cancelarLocal } from '../lib/localNotify'
import { calcDeltaT, classificarClimaParam, setLimitesClima, cardinalDoVento, NOME_CARDINAL, GRAUS_CARDINAL, paraOndeSopra } from '../lib/clima'
import { Clock, Map, FileBarChart2, CalendarDays, Receipt, CloudSun, Sun, Cloud, CloudRain, CloudMoon, Moon, Wind, Droplets, MapPin, Navigation, AlertTriangle, RefreshCw, Search, Crosshair } from 'lucide-react'
import { Drone as PhDrone, House as PhHouse, Gear as PhGear, CalendarBlank as PhCalendarBlank } from '@phosphor-icons/react'
import { App as CapApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { topo, base, direita } from '../lib/areaSegura'
import { useBarraDeStatus } from '../components/BarraDeStatusIphone'
import { apiUrl, cabecalhoLogin } from '../lib/apiBase'

// Ícone de "nova missão" — trilha pontilhada até um pin de mapa
const IconRota = ({size=22}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <circle cx="4.5" cy="5.5" r="1.5" fill="currentColor"/>
    <circle cx="9" cy="8.5" r="1.2" fill="currentColor" opacity="0.75"/>
    <circle cx="13" cy="12.5" r="1" fill="currentColor" opacity="0.55"/>
    <path d="M18.5 14.5c0 3.6-4 6.5-4 6.5s-4-2.9-4-6.5a4 4 0 1 1 8 0z" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinejoin="round"/>
    <circle cx="14.5" cy="14.5" r="1.4" fill="currentColor"/>
  </svg>
)

// Ícone de drone (traço, no mesmo estilo do lucide-react) — não existe pronto na lib
const IconDrone = ({size=24,color='currentColor'}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="2.5"/>
    <path d="M9.5 9.5 5 5M14.5 9.5 19 5M9.5 14.5 5 19M14.5 14.5 19 19"/>
    <circle cx="4.5" cy="4.5" r="2"/>
    <circle cx="19.5" cy="4.5" r="2"/>
    <circle cx="4.5" cy="19.5" r="2"/>
    <circle cx="19.5" cy="19.5" r="2"/>
  </svg>
)

// Anel de progresso circular (usado no card de Manutenção Próxima)
const CircularGauge = ({pct=0, size=42, color, track='#f7ddb0'}) => {
  const { theme } = useTheme()
  const c2 = color || theme.warningText
  const r = (size-7)/2, c = 2*Math.PI*r
  const clamped = Math.min(100,Math.max(0,pct))
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{flexShrink:0}}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={track} strokeWidth="5"/>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={c2} strokeWidth="5" strokeLinecap="round"
        strokeDasharray={`${c*clamped/100} ${c}`} transform={`rotate(-90 ${size/2} ${size/2})`}/>
      <text x="50%" y="51%" textAnchor="middle" dominantBaseline="central" fontSize={size*0.26} fontWeight="700" fill={theme.text} fontFamily="'Poppins',sans-serif">{Math.round(clamped)}%</text>
    </svg>
  )
}

const CLIENTES_DEFAULT = ['Raizen - Bonfim','Raizen - Santa Cândida','Raizen - Paraíso','Raizen - Zanin','Raizen - Serra','BrasilAgro','Bracell','Tereos - Vertente','Tereos - São José','Outros']
const DRONES_DEFAULT = ['DJI T70','DJI T50','DJI T25','DJI T25P','DJI T20P','DJI T100','DJI T55','Outros']
const PRODUTOS_DEFAULT = ['Triclon','Triomax','Moddus','Suiker','Roundup','Essenza','Spotlight','Agile','Volt','Mag8','Outros']
// Só o fallback: a lista de verdade vem da tabela `culturas`, administrada em
// Inventário > Culturas. Isto serve pra primeira abertura sem sinal, antes de existir cache.
const CULTURAS_PADRAO = ['Cana-de-açúcar','Soja','Milho','Eucalipto','Café','Algodão','Laranja','Citros','Arroz','Trigo','Sorgo','Feijão','Pastagem','Outras']
// direcao_vento (05/10/2026): de onde o vento vem, em ponto cardeal ("NE") — colunas
// direcao_vento_i/_f em relatorios E relatorio_trechos, que gravam estas mesmas chaves.
const COND_KEYS = ['faixa','vazao','vento','direcao_vento','umidade','temperatura','delta_t']
const COND_LABELS = ['Faixa','Vazão','Vento','Direção do vento','Umidade','Temperatura','Delta T']
const COND_PH = ['Ex: 5m','Ex: 2 L/ha','Ex: 8 km/h','Ex: NE','Ex: 65%','Ex: 28°C','Ex: 4']
const STATUS_LABEL = { rascunho:'Rascunho', em_operacao:'🟢 Em operação', pausado:'🟡 Pausado', pausado_dia:'🌙 Finalizado Parcial', finalizado:'Finalizado' }
// Motivos da área não aplicada — "Bordadura" vem PRIMEIRO por ser de longe o caso mais comum,
// e é o único que não vira texto de Observação (vai pro campo de bordadura do relatório).
const MOTIVOS_NAO_APLICADA = ['Bordadura','Obstáculo / Fiação','Vento / Condição Climática','Fim do Insumo / Calda','Problema Técnico / Bateria','Outro']
const LS_KEY = 'orofly_draft'

function initForm(data) {
  const cond = {}
  COND_KEYS.forEach(k => { cond[k+'_i']=''; cond[k+'_f']='' })
  if (data) {
    COND_KEYS.forEach(k => { cond[k+'_i']=data[k+'_i']||''; cond[k+'_f']=data[k+'_f']||'' })
    const parseDt = iso => {
      if (!iso) return {data:'',hh:'',mm:''}
      const d=new Date(iso)
      // Dia e hora no MESMO fuso: o dia em UTC com a hora local mostrava o voo das 21h30
      // como sendo do dia seguinte.
      return {data:isoLocal(d),hh:String(d.getHours()).padStart(2,'0'),mm:String(d.getMinutes()).padStart(2,'0')}
    }
    const ini=parseDt(data.dt_inicio), fim=parseDt(data.dt_fim)
    return {
      cultura:data.cultura||'',cliente:data.cliente||'',clienteOutro:'',
      fazenda:data.fazenda||'',produto:data.produto||'',area_ha:data.area_ha||'',talhao:data.talhao||data.localizacao||'',
      qtd_voos:data.qtd_voos||1,tipo_servico:data.tipo_servico||'area_total',
      piloto_nome:data.piloto_nome||'',drone:data.drone||'',droneOutro:'',
      compartilhado:!!data.compartilhado,
      continuacao_de:data.continuacao_de||null,
      produtos:data.produtos?.length
        ? data.produtos.map(p=>{
            // Remove unidade da dosagem para edição: "Moddus - 1.1 Kg/ha" → "Moddus - 1.1"
            const parts=p.split(' - ')
            if(parts.length<2) return p
            const dose=parts.slice(1).join(' - ').replace(/\s*[a-zA-Zµ]+\/ha\s*$/,'').trim()
            return `${parts[0]} - ${dose}`
          })
        : [''],
      tamanho_gota:data.tamanho_gota||'',velocidade_drone:data.velocidade_drone||'',altura:data.altura||'',
      localizacao:data.localizacao||'',gps_lat:data.gps_lat,gps_lng:data.gps_lng,
      ...cond,
      dt_inicio_data:ini.data,dt_inicio_hh:ini.hh,dt_inicio_mm:ini.mm,
      dt_fim_data:fim.data,dt_fim_hh:fim.hh,dt_fim_mm:fim.mm,
      pausas:data.pausas||[],obs1:data.obs1||'',obs2:data.obs2||'',bordadura:data.bordadura||'',
      area_total_aplicada:data.area_total_aplicada!=null?String(data.area_total_aplicada):'',
      bordaduraPorTalhao:data.bordadura_detalhe?.length ? Object.fromEntries(data.bordadura_detalhe.map(d=>[d.talhao,String(d.bordadura)])) : {},
      areaAplicadaPorTalhao:{},
      areaNaoAplicadaPorTalhao:{
        ...(data.bordadura_detalhe?.length ? Object.fromEntries(data.bordadura_detalhe.map(d=>[d.talhao,String(d.bordadura)])) : {}),
        ...Object.fromEntries((data.nao_aplicada_detalhe||[]).filter(d=>d?.talhao).map(d=>[d.talhao,String(d.area)])),
      },
      area_feita_por_talhao:data.area_feita_detalhe?.length ? Object.fromEntries(data.area_feita_detalhe.map(d=>[d.talhao,String(d.area_feita)])) : {},
      monitoramento_clima: data.monitoramento_clima || null,
      // Quais talhões o piloto fechou no "Finalizar voo" (v9.8+). Nulo em voo antigo — aí o
      // detalhe sai sem a marca e o saldo do talhão segue no rateio proporcional.
      talhoesFechados: data.area_feita_detalhe?.some(d=>typeof d?.fechado==='boolean') ? Object.fromEntries(data.area_feita_detalhe.map(d=>[d.talhao,!!d.fechado])) : null,
      evid_meta:data.evidencia_meta||{},
      area_feita:data.area_feita!=null?String(data.area_feita):'',
      area_deduzida:data.area_deduzida!=null?String(data.area_deduzida):'',
      teste:!!data.teste,
      // Fotografia de quanto já tinha sido feito ANTES desta sessão (ex: retomando um voo
      // Finalizado Parcial salvo em outro dia/por outro piloto) — nunca muda durante a sessão.
      // O Passo 5 usa isso pra calcular o que falta AGORA, em vez de comparar contra o talhão
      // inteiro de novo (senão um talhão de 100ha com 50ha já feitos mostrava "faltam 100ha").
      // Área não aplicada é campo de tela: no banco ela só existe como `bordadura` (quando o
      // motivo foi Bordadura) ou como texto na Observação (demais motivos). Ao reabrir um voo,
      // reconstrói a partir da bordadura salva — o único valor que dá pra recuperar com certeza.
      area_nao_aplicada: data.bordadura!=null&&data.bordadura!=='' ? String(data.bordadura)
        : (data.nao_aplicada_detalhe?.[0]?.area!=null ? String(data.nao_aplicada_detalhe[0].area) : ''),
      // Só existem em sessão (vêm da seleção de talhão no Passo 1) — ao reabrir um voo salvo,
      // area_ha já é o saldo gravado na criação, então não há o que reconstruir aqui.
      area_talhao_total:0, saldoPorTalhao:{},
      area_feita_anterior: data.area_feita!=null?parseFloat(data.area_feita)||0:0,
      area_feita_por_talhao_anterior: data.area_feita_detalhe?.length ? Object.fromEntries(data.area_feita_detalhe.map(d=>[d.talhao,parseFloat(d.area_feita)||0])) : {},
      bordadura_anterior: data.bordadura!=null?parseFloat(data.bordadura)||0:0,
      bordaduraPorTalhao_anterior: data.bordadura_detalhe?.length ? Object.fromEntries(data.bordadura_detalhe.map(d=>[d.talhao,parseFloat(d.bordadura)||0])) : {},
    }
  }
  return {
    cultura:'',cliente:'',clienteOutro:'',fazenda:'',produto:'',area_ha:'',talhao:'',qtd_voos:1,tipo_servico:'area_total',
    piloto_nome:'',drone:'',droneOutro:'',
    produtos:[''],tamanho_gota:'',velocidade_drone:'',altura:'',
    localizacao:'',gps_lat:null,gps_lng:null,...cond,
    dt_inicio_data:'',dt_inicio_hh:'',dt_inicio_mm:'',
    dt_fim_data:'',dt_fim_hh:'',dt_fim_mm:'',
    pausas:[],obs1:'',obs2:'',bordadura:'',area_total_aplicada:'',bordaduraPorTalhao:{},areaAplicadaPorTalhao:{},areaNaoAplicadaPorTalhao:{},area_feita_por_talhao:{},evid_meta:{},
    area_feita:'',area_deduzida:'',teste:false,area_nao_aplicada:'',area_talhao_total:0,saldoPorTalhao:{},talhoesFechados:null,monitoramento_clima:null,
    area_feita_anterior:0,area_feita_por_talhao_anterior:{},bordadura_anterior:0,bordaduraPorTalhao_anterior:{},
    continuacao_de:null,
  }
}

// Cache local de listas de referência (drones/produtos/clientes/fazendas/talhões),
// pra funcionar offline com o último cadastro conhecido em vez de ficar vazio
// Tira da Observação a linha automática de área não aplicada daquele talhão (ou do voo, com
// talhão único) — escolher outro motivo troca a linha em vez de empilhar uma nova.
function semLinhaNaoAplicada(obs, talhao) {
  const prefixo = talhao ? `Área não aplicada em ${talhao} (` : 'Área não aplicada ('
  return String(obs||'').split('\n').filter(l => !l.trim().startsWith(prefixo)).join('\n').trim()
}

// Um campo do rascunho do voo guardado no aparelho (LS_KEY).
function doRascunho(chave, padrao) {
  try { const d = localStorage.getItem(LS_KEY); if (d) { const v = JSON.parse(d)[chave]; if (v != null) return v } } catch {}
  return padrao
}
function loadCache(key) {
  try { const c = localStorage.getItem(key); return c ? JSON.parse(c) : [] } catch { return [] }
}
function saveCache(key, data) {
  try { localStorage.setItem(key, JSON.stringify(data)) } catch {}
}

// Bordadura total do form em edição: soma por talhão (multi-seleção) ou valor único
function bordaduraAtual(form) {
  const talhoesSel = (form.talhao||'').split(',').map(s=>s.trim()).filter(Boolean)
  if (talhoesSel.length > 1) return talhoesSel.reduce((a,nome)=>a+(parseFloat(form.bordaduraPorTalhao?.[nome])||0),0)
  return parseFloat(form.bordadura)||0
}
// Área líquida = o que foi percorrido menos a bordadura. O Passo 5 pergunta quanto o piloto
// aplicou hoje e, dentro disso, quanto foi bordadura (o segundo campo é limitado ao primeiro),
// então a faixa de segurança sai DE DENTRO: percorreu 20, 5 de bordadura, aplicou 15.
// Sem nada digitado, o escopo do voo faz o papel do percorrido — ele também inclui a bordadura.
function areaLiquidaAtual(form) {
  const feita = areaFeitaAtual(form)
  const base = feita>0 ? feita : (parseFloat(form.area_ha)||0)
  return Math.max(0, +((base-bordaduraAtual(form))).toFixed(2))
}
// Área feita até agora: com mais de um talhão selecionado, soma o que foi digitado em cada um
// (form.area_feita_por_talhao); com um só, usa o valor único de sempre (form.area_feita).
function areaFeitaAtual(form) {
  const talhoesSel = (form.talhao||'').split(',').map(s=>s.trim()).filter(Boolean)
  if (talhoesSel.length > 1) return talhoesSel.reduce((a,nome)=>a+(parseFloat(form.area_feita_por_talhao?.[nome])||0),0)
  return parseFloat(form.area_feita)||0
}
// Progresso do Finalizado Parcial: o percorrido (bordadura dentro) contra o escopo do voo (que
// também a inclui). Até a v9.7 a meta descontava a bordadura e o feito não — com um talhão
// fechado com bordadura e outro aberto, a porcentagem saía maior que a real.
function progressoParcial(form) {
  const total = Math.max(0, parseFloat(form.area_ha)||0)
  const feita = Math.max(0, areaFeitaAtual(form))
  const pct = total>0 ? Math.min(100, Math.round((feita/total)*100)) : 0
  return {total, feita, pct}
}

function nowParts() {
  const n=new Date()
  return {
    data:`${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`,
    hh:String(n.getHours()).padStart(2,'0'),
    mm:String(n.getMinutes()).padStart(2,'0'),
    iso:n.toISOString()
  }
}

function fmtDt(form,prefix) {
  let d=form[prefix+'_data'],hh=form[prefix+'_hh'],mm=form[prefix+'_mm']
  if(!d) return null
  // Converte DD/MM/YYYY → YYYY-MM-DD se necessário
  if(d.includes('/')) {
    const parts=d.split('/')
    if(parts.length===3) d=`${parts[2]}-${parts[1].padStart(2,'0')}-${parts[0].padStart(2,'0')}`
  }
  const iso = new Date(`${d}T${hh||'00'}:${mm||'00'}:00`)
  if(isNaN(iso.getTime())) return null
  return iso.toISOString()
}

function DtRow({prefix,form,setForm,label}) {
  const hhs=Array.from({length:24},(_,i)=>String(i).padStart(2,'0'))
  const mms=Array.from({length:60},(_,i)=>String(i).padStart(2,'0'))
  return (
    <div style={s.field}>
      <div style={s.label}>{label}</div>
      <div style={s.dtRow}>
        <input type="date" style={s.dateInput} value={form[prefix+'_data']} onChange={e=>setForm(f=>({...f,[prefix+'_data']:e.target.value}))} />
        <div style={s.timeSelects}>
          <select style={s.timeSelect} value={form[prefix+'_hh']} onChange={e=>setForm(f=>({...f,[prefix+'_hh']:e.target.value}))}>
            <option value="">--</option>{hhs.map(h=><option key={h}>{h}</option>)}
          </select>
          <span style={s.timeSep}>:</span>
          <select style={s.timeSelect} value={form[prefix+'_mm']} onChange={e=>setForm(f=>({...f,[prefix+'_mm']:e.target.value}))}>
            <option value="">--</option>{mms.map(m=><option key={m}>{m}</option>)}
          </select>
        </div>
        <button style={s.nowBtn} onClick={()=>{const n=nowParts();setForm(f=>({...f,[prefix+'_data']:n.data,[prefix+'_hh']:n.hh,[prefix+'_mm']:n.mm}))}}>Agora</button>
      </div>
    </div>
  )
}

// Voo lançado depois (retroativo): o piloto ajusta o início em "Editar Horário" ANTES de
// iniciar. O Iniciar carimbava a hora atual por cima e o relatório (ex.: formulário Nardini)
// saía com a data de hoje (pedido do Pastor, 19/10/2026). Só conta se estiver no passado.
function inicioAjustado(form) {
  const iso = fmtDt(form, 'dt_inicio')
  if (!iso) return null
  const t = new Date(iso).getTime()
  return !isNaN(t) && t < Date.now() - 5*60000 ? t : null
}
function partesDe(d) {
  return {
    data:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,
    hh:String(d.getHours()).padStart(2,'0'), mm:String(d.getMinutes()).padStart(2,'0'), iso:d.toISOString(),
  }
}
// Fim do voo: agora; no voo retroativo, o fim que o piloto ajustou ou o início + o tempo que o
// voo levou de verdade no app.
function fimDoVoo(form) {
  if (!form.inicio_retroativo) return nowParts()
  const ini = new Date(fmtDt(form, 'dt_inicio') || Date.now()).getTime()
  const fimAjust = fmtDt(form, 'dt_fim')
  if (fimAjust && new Date(fimAjust).getTime() >= ini && new Date(fimAjust).getTime() < Date.now() - 5*60000) return partesDe(new Date(fimAjust))
  const decorrido = form.inicio_real_ms ? Math.max(0, Date.now() - form.inicio_real_ms) : 0
  return partesDe(new Date(ini + decorrido))
}

// Componentes de campo — fora do PilotApp para não perder foco a cada render
function FI({label,ph,val,onChange,type='text',styles,disabled,min,max,list}) {
  const { theme } = useTheme()
  return (
    <div style={{marginBottom:14}}>
      <label style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:5,display:'block',fontFamily:"'Poppins',sans-serif"}}>{label}</label>
      <input type={type} disabled={disabled} min={min} max={max} list={list} style={{width:'100%',border:'1px solid #e0ece5',borderRadius:10,padding:'12px 14px',fontSize:14,color:theme.text,outline:'none',background:disabled?theme.bg:'#fff',boxSizing:'border-box',fontFamily:"'Poppins',sans-serif",opacity:disabled?.6:1}} placeholder={ph||''} value={val||''} onChange={onChange}/>
    </div>
  )
}
// Impede número negativo ou acima do que resta a fazer — o piloto digitando "1000" num talhão
// de 10ha restantes é erro de digitação, não intenção. String vazia passa direto (o campo
// precisa poder ficar em branco enquanto ele apaga pra redigitar).
function limitarArea(v, max) {
  if (v === '') return ''
  const n = parseFloat(v)
  if (isNaN(n)) return ''
  if (n < 0) return '0'
  if (max != null && n > max) return String(+max.toFixed(2))
  return v
}
// Área com 2 casas, no formato brasileiro (6,78). Com 1 casa um talhão de 6,78 ha aparecia
// "6.8" e não batia com a caderneta de campo — vídeo do Pastor, 12/10/2026.
const fmtHa = v => (Number(v)||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})
// O que já foi pulverizado em cada talhão neste voo, pro campo do "Finalizar voo" com vários
// talhões: o percorrido menos a bordadura. Texto cru, como o piloto digita.
// Bordadura já lançada por talhão — o que o modal de vários talhões pergunta em talhão fechado.
function bordInicialPorTalhao(form) {
  const out = {}
  Object.entries(form.bordaduraPorTalhao||{}).forEach(([nome,v])=>{ const b=parseFloat(v)||0; if (b>0.005) out[nome]=String(+b.toFixed(2)) })
  return out
}
function pulvInicialPorTalhao(form) {
  const out = {}
  Object.entries(form.area_feita_por_talhao||{}).forEach(([nome,v])=>{
    const p = (parseFloat(v)||0) - (parseFloat(form.bordaduraPorTalhao?.[nome])||0)
    if (p>0.005) out[nome] = String(+p.toFixed(2))
  })
  return out
}

// Barra de três faixas do talhão: PULVERIZADO + BORDADURA + FALTA = área total.
//
// Existe por causa de uma confusão real de campo: o piloto não sabia se a bordadura
// contava como entregue. Conta. Ela é a faixa de segurança que ele deliberadamente
// não pulveriza, mas o talhão está resolvido ali — só não recebeu produto. O que
// sobra pra outro dia é a terceira faixa.
//
// A regra que a barra desenha é a mesma do areaLiquida(): `area_feita` é o
// PERCORRIDO, com a bordadura dentro dele.
function BarraTalhao({ total, percorrido, bordadura, theme, compacta }) {
  const t = Math.max(0, parseFloat(total) || 0)
  const perc = Math.max(0, Math.min(t || Infinity, parseFloat(percorrido) || 0))
  const bord = Math.max(0, Math.min(perc, parseFloat(bordadura) || 0))
  const pulv = Math.max(0, +(perc - bord).toFixed(2))
  const falta = t > 0 ? Math.max(0, +(t - perc).toFixed(2)) : 0
  const pctDe = v => t > 0 ? (v / t) * 100 : 0
  // Uma faixa pequena de verdade (0,20 ha num talhão de 50) arredonda pra "0%" e parece
  // defeito ao lado do "0,20 ha" — "<1%" diz a mesma coisa sem parecer erro de conta.
  const pctTxt = v => { const p = pctDe(v); return p > 0 && p < 1 ? '<1%' : `${Math.round(p)}%` }
  const entregue = +(pulv + bord).toFixed(2)
  const fechou = t > 0 && falta <= 0.05
  const alt = compacta ? 10 : 18
  const nHa = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  const faixas = [
    { k:'pulv',  v:pulv,  cor:'#00A86B', rotulo:'Pulverizado', desc:'recebeu produto' },
    { k:'bord',  v:bord,  cor:'#F0A72A', rotulo:'Bordadura',   desc:'faixa de segurança — conta como feito' },
    { k:'falta', v:falta, cor:theme.divider, rotulo:'Falta',   desc:'fica pra outro voo' },
  ]
  // Percentuais das faixas arredondados PARA SOMAR 100. Arredondando cada um por si, um
  // talhão de 100 ha com 96,5 pulverizados e 3,5 de bordadura mostrava 97% + 4% = 101% —
  // dois ".5" subindo juntos. Método do maior resto: piso em todos e a sobra vai pras
  // faixas com a maior parte fracionária.
  const pctFaixa = (() => {
    const brutos = faixas.map(f => pctDe(f.v))
    const pisos = brutos.map(Math.floor)
    const alvo = Math.round(brutos.reduce((a, b) => a + b, 0))
    let sobra = alvo - pisos.reduce((a, b) => a + b, 0)
    const porResto = brutos.map((b, i) => [i, b - pisos[i]]).sort((a, b) => b[1] - a[1])
    const out = [...pisos]
    for (let k = 0; k < porResto.length && sobra > 0; k++, sobra--) out[porResto[k][0]]++
    // Faixa que existe mas não chega a 1% vira "<1%" em vez de "0%" (ver pctTxt).
    return faixas.map((f, i) => (f.v > 0 && out[i] === 0) ? '<1%' : `${out[i]}%`)
  })()
  return (
    <div>
      <div style={{display:'flex',height:alt,borderRadius:alt/2,overflow:'hidden',background:theme.divider,border:`1px solid ${theme.cardBorder2||theme.divider}`}}>
        {faixas.map((f, i) => f.v > 0 && (
          <div key={f.k} title={`${f.rotulo}: ${nHa(f.v)} ha (${pctFaixa[i]})`}
            style={{width:`${pctDe(f.v)}%`, display:'flex', alignItems:'center', justifyContent:'center',
              background: f.k==='falta'
              // Listrado na faixa que falta: diferencia do "vazio" mesmo em tela pequena
              // e no sol, onde cinza chapado some.
              ? `repeating-linear-gradient(45deg, ${theme.divider}, ${theme.divider} 4px, ${theme.bg} 4px, ${theme.bg} 8px)`
              : f.cor,
              transition:'width .25s ease'}}>
            {/* Percentual dentro da própria faixa. Abaixo de ~13% da largura o número
                não cabe e sai cortado — nesse caso ele fica só na legenda. */}
            {!compacta && pctDe(f.v) >= 13 && (
              <span style={{fontSize:9.5,fontWeight:800,whiteSpace:'nowrap',
                color: f.k==='falta' ? theme.textFaint2 : '#fff'}}>{pctFaixa[i]}</span>
            )}
          </div>
        ))}
      </div>
      {!compacta && (
        <div style={{display:'flex',flexWrap:'wrap',gap:'6px 14px',marginTop:8}}>
          {faixas.map((f, i) => f.v > 0 && (
            <div key={f.k} style={{display:'flex',alignItems:'flex-start',gap:6,minWidth:0}}>
              <div style={{width:11,height:11,borderRadius:3,flexShrink:0,marginTop:2,
                background: f.k==='falta' ? theme.divider : f.cor,
                border: f.k==='falta' ? `1px dashed ${theme.textFaint}` : 'none'}}/>
              <div style={{minWidth:0}}>
                <div style={{fontSize:11.5,fontWeight:700,color:theme.text,whiteSpace:'nowrap'}}>
                  {f.rotulo} · {nHa(f.v)} ha · {pctFaixa[i]}
                </div>
                <div style={{fontSize:10,color:theme.textFaint2,lineHeight:1.3}}>{f.desc}</div>
              </div>
            </div>
          ))}
        </div>
      )}
      {!compacta && t > 0 && (
        <div style={{marginTop:9,padding:'8px 11px',borderRadius:10,fontSize:12,lineHeight:1.5,
          background: fechou ? theme.successBg : theme.warningBg,
          color: fechou ? '#00A86B' : (theme.warningText2||theme.warningText), fontWeight:600}}>
          {fechou
            ? `✓ Talhão fechado — ${nHa(perc)} de ${nHa(t)} ha entregues (100%)`
            : `⏳ Entregue ${nHa(entregue)} de ${nHa(t)} ha (${pctTxt(entregue)}) · faltam ${nHa(falta)} ha pra outro voo`}
        </div>
      )}
    </div>
  )
}

function FS({label,val,onChange,children}) {
  const { theme } = useTheme()
  return (
    <div style={{marginBottom:14}}>
      <label style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:5,display:'block',fontFamily:"'Poppins',sans-serif"}}>{label}</label>
      <div style={{position:'relative'}}>
        <select style={{width:'100%',border:'1px solid #e0ece5',borderRadius:10,padding:'12px 14px',fontSize:14,color:theme.text,outline:'none',background:theme.card,boxSizing:'border-box',fontFamily:"'Poppins',sans-serif",appearance:'none'}} value={val||''} onChange={onChange}>{children}</select>
        <span style={{position:'absolute',right:14,top:'50%',transform:'translateY(-50%)',color:'#aaa',pointerEvents:'none',fontSize:11}}>▼</span>
      </div>
    </div>
  )
}

function classificarCondicaoGeral(form, sufixo, theme) {
  const params = ['vento','umidade','temperatura','delta_t']
  const resultados = params.map(k => classificarClimaParam(k, form[k+sufixo])).filter(Boolean)
  if (resultados.length === 0) return null
  if (resultados.some(r => r.status === 'nao_conforme')) return { status: 'nao_conforme', label: 'NÃO RECOMENDADO', cor: theme.dangerText }
  if (resultados.some(r => r.status === 'alerta')) return { status: 'alerta', label: 'ATENÇÃO', cor: theme.warningText }
  return { status: 'apta', label: 'CONDIÇÕES APTAS PARA VOO', cor: '#00A86B' }
}

const PARAM_ICONS = { vento: '💨', umidade: '💧', temperatura: '🌡️', delta_t: '⚖️' }
const PARAM_LABELS = { vento: 'VENTO', umidade: 'UMIDADE', temperatura: 'TEMPERATURA', delta_t: 'DELTA T' }
const PARAM_UNITS = { vento: 'km/h', umidade: '%', temperatura: '°C', delta_t: '°C' }

// Extrai data original (EXIF DateTimeOriginal, fallback data do arquivo) e GPS (se houver) da foto
async function extrairMetadadosFoto(file) {
  const fallback = { data: new Date(file.lastModified).toLocaleString('pt-BR'), lat: null, lng: null }
  try {
    if (!file.type.startsWith('image/jpe')) return fallback
    const buf = await file.slice(0, 256*1024).arrayBuffer()
    const view = new DataView(buf)
    if (view.getUint16(0) !== 0xFFD8) return fallback // não é JPEG
    let offset = 2
    while (offset < view.byteLength - 4) {
      const marker = view.getUint16(offset)
      if (marker === 0xFFE1) { // APP1 (EXIF)
        const exifStart = offset + 10 // pula APP1 header + "Exif\0\0"
        const little = view.getUint16(exifStart) === 0x4949
        const get16 = o => view.getUint16(o, little)
        const get32 = o => view.getUint32(o, little)
        const ifd0 = exifStart + get32(exifStart + 4)
        const nIfd0 = get16(ifd0)
        let exifIfdPtr = null, gpsIfdPtr = null
        for (let i = 0; i < nIfd0; i++) {
          const e = ifd0 + 2 + i*12
          const tag = get16(e)
          if (tag === 0x8769) exifIfdPtr = exifStart + get32(e + 8)
          if (tag === 0x8825) gpsIfdPtr = exifStart + get32(e + 8)
        }

        let data = fallback.data
        if (exifIfdPtr) {
          const nExif = get16(exifIfdPtr)
          for (let i = 0; i < nExif; i++) {
            const e = exifIfdPtr + 2 + i*12
            if (get16(e) === 0x9003) { // DateTimeOriginal
              const strOff = exifStart + get32(e + 8)
              let s = ''
              for (let j = 0; j < 19; j++) s += String.fromCharCode(view.getUint8(strOff + j))
              // "2026:07:16 14:32:05" → "16/07/2026 14:32"
              const m = s.match(/(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2})/)
              if (m) data = `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}`
            }
          }
        }

        let lat = null, lng = null
        if (gpsIfdPtr) {
          const nGps = get16(gpsIfdPtr)
          let latRef = null, lngRef = null, latDms = null, lngDms = null
          const readDms = (valOff) => [0,1,2].map(k => get32(valOff + k*8) / get32(valOff + k*8 + 4))
          for (let i = 0; i < nGps; i++) {
            const e = gpsIfdPtr + 2 + i*12
            const tag = get16(e)
            if (tag === 0x0001) latRef = String.fromCharCode(view.getUint8(e + 8)) // N/S
            else if (tag === 0x0003) lngRef = String.fromCharCode(view.getUint8(e + 8)) // E/W
            else if (tag === 0x0002) latDms = readDms(exifStart + get32(e + 8)) // GPSLatitude
            else if (tag === 0x0004) lngDms = readDms(exifStart + get32(e + 8)) // GPSLongitude
          }
          if (latDms && lngDms) {
            const toDecimal = ([d,m,s], ref) => { const v = d + m/60 + s/3600; return (ref === 'S' || ref === 'W') ? -v : v }
            lat = +toDecimal(latDms, latRef).toFixed(6)
            lng = +toDecimal(lngDms, lngRef).toFixed(6)
          }
        }

        return { data, lat, lng }
      }
      offset += 2 + view.getUint16(offset + 2)
    }
    return fallback
  } catch { return fallback }
}

export default function PilotApp({onSwitchMode}) {
  const { theme } = useTheme()
  const {profile,signOut,refreshProfile} = useAuth()
  const [showPerfil,setShowPerfil] = useState(false)
  const [avatarUrl,setAvatarUrl] = useState(null)
  const [gpsPos,setGpsPos] = useState(null)
  // Aba Viagem desligada a pedido do Pastor em 03/10/2026 — pode voltar. Está aqui como
  // interruptor único de propósito: o formulário de viagem, o salvamento e os campos de
  // veículo/km continuam todos no lugar, só não aparecem. Pra religar, basta `true`.
  const ABA_VIAGEM_ATIVA = false
  const [notaTab,setNotaTab] = useState(ABA_VIAGEM_ATIVA ? 'viagem' : 'despesa')
  // Calculadora de calda — modo1: informo água disponível e descubro quantos ha dá pra
  // cobrir; modo2: informo a área e descubro quanta água/produto preparar.
  const [calcModo,setCalcModo] = useState('agua')
  const [calcAgua,setCalcAgua] = useState('')
  const [calcArea,setCalcArea] = useState('')
  const [calcVazao,setCalcVazao] = useState('')
  const [calcProdutos,setCalcProdutos] = useState([{nome:'',dose:'',unidade:'L/ha',custom:false}])
  // Config geral definida pelo Admin: dados da empresa (rodapé do PDF), limites de alerta
  // climático (vento/Delta T) e valores padrão do wizard de voo. Carrega uma vez ao abrir
  // o app — sem linha configurada ainda, os módulos já têm seus próprios padrões internos.
  const [wizardDefaults, setWizardDefaults] = useState({ velocidadeDrone:'', altura:'', faixa:'' })
  const [intervaloLeituraPadrao, setIntervaloLeituraPadrao] = useState(INTERVALO_LEITURA_MIN)
  useEffect(() => {
    // Fica guardada no aparelho: sem sinal, o PDF saía sem os dados da empresa, e os limites
    // do clima e o intervalo das leituras voltavam pro padrão.
    const aplicar = valor => {
      const cfg = typeof valor === 'string' ? JSON.parse(valor) : valor
      if (cfg.empresa) setEmpresaConfig(cfg.empresa)
      if (cfg.limitesClima) setLimitesClima(cfg.limitesClima)
      if (cfg.wizardDefaults) setWizardDefaults(d => ({ ...d, ...cfg.wizardDefaults }))
      if (cfg.monitoramento?.intervaloMin) setIntervaloLeituraPadrao(intervaloValido(cfg.monitoramento.intervaloMin))
    }
    try { const c = localStorage.getItem('orofly_cache_config'); if (c) aplicar(c) } catch {}
    supabase.from('app_settings').select('valor').eq('chave','config_geral').maybeSingle()
      .then(({data}) => {
        if (!data?.valor) return
        try { localStorage.setItem('orofly_cache_config', typeof data.valor === 'string' ? data.valor : JSON.stringify(data.valor)) } catch {}
        aplicar(data.valor)
      }).catch(() => {})
  }, []) // eslint-disable-line
  useEffect(() => {
    if (!profile?.avatar_url) { setAvatarUrl(null); return }
    urlAssinada(supabase, profile.avatar_url).then(url => { if (url) setAvatarUrl(url) })
  }, [profile?.avatar_url])
  const [view,setView] = useState('home')
  // iPhone: a faixa atrás da hora/bateria acompanha o topo da tela — o cabeçalho branco do
  // Início, o fundo da tela do Veículo (que não tem cabeçalho) e o verde de todas as outras.
  useBarraDeStatus(view==='home' ? theme.card : view==='veiculo' ? theme.bg : '#00A86B')
  const isPopRef = useRef(false)
  const isFirstViewRef = useRef(true)

  // Faz o botão/gesto de voltar do navegador (e do Android) navegar entre as telas do
  // app em vez de sair do site — sem isso não há histórico de navegação nenhum, então
  // "voltar" tenta sair da página logo na primeira tela.
  useEffect(() => {
    window.history.replaceState({view:'home'}, '')
    const onPopState = (e) => {
      isPopRef.current = true
      setView(e.state?.view || 'home')
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, []) // eslint-disable-line

  useEffect(() => {
    if (isFirstViewRef.current) { isFirstViewRef.current = false; return }
    if (isPopRef.current) { isPopRef.current = false; return }
    window.history.pushState({view}, '')
  }, [view])

  // Botão físico/gesto de voltar do Android — sem o listener nativo do @capacitor/app,
  // o WebView às vezes ignora o histórico de pushState acima e sai do app direto na
  // primeira tela. Aqui a gente força: se ainda há histórico de telas, volta uma; só
  // fecha o app quando já está na Home (raiz da navegação).
  useEffect(() => {
    const listenerPromise = CapApp.addListener('backButton', () => {
      if (window.history.state?.view && window.history.state.view !== 'home') {
        window.history.back()
      } else {
        CapApp.exitApp()
      }
    })
    return () => { listenerPromise.then(l => l.remove()) }
  }, [])
  const [form,setForm] = useState(()=>{
    try { const d=localStorage.getItem(LS_KEY); if(d) return JSON.parse(d).form||initForm() } catch{}
    return initForm()
  })
  const [condTab,setCondTab] = useState('inicio')
  // Passo 5 — motivo da ÁREA NÃO APLICADA. "Bordadura" é um motivo como os outros, mas com
  // destino diferente: vai pro campo `bordadura` do relatório (aparece como "Bord" no PDF/zap)
  // e NÃO escreve nada na Observação. Qualquer outro motivo é ocorrência: vira texto em obs1.
  // Os motivos também ficam no formulário (motivo_nao_aplicada / motivos_nao_aplicada): é de lá
  // que sai o nao_aplicada_detalhe, e assim eles voltam com o rascunho quando o app reabre.
  const [motivoNaoAplicada,setMotivoNaoAplicada] = useState(()=>doRascunho('form',{}).motivo_nao_aplicada||'')
  const [motivoNaoAplicadaPorTalhao,setMotivoNaoAplicadaPorTalhao] = useState(()=>doRascunho('form',{}).motivos_nao_aplicada||{})
  useEffect(()=>{
    setForm(f=>(f.motivo_nao_aplicada===motivoNaoAplicada && f.motivos_nao_aplicada===motivoNaoAplicadaPorTalhao) ? f
      : {...f, motivo_nao_aplicada:motivoNaoAplicada, motivos_nao_aplicada:motivoNaoAplicadaPorTalhao})
  },[motivoNaoAplicada,motivoNaoAplicadaPorTalhao])
  const [opState,setOpState] = useState(()=>{
    try { const d=localStorage.getItem(LS_KEY); if(d) return JSON.parse(d).opState||'idle' } catch{}
    return 'idle'
  })
  const [relId,setRelId] = useState(()=>{
    try { const d=localStorage.getItem(LS_KEY); if(d) return JSON.parse(d).relId||null } catch{}
    return null
  })
  const [osAtual,setOsAtual] = useState(()=>{
    try { const d=localStorage.getItem(LS_KEY); if(d) return JSON.parse(d).osAtual||null } catch{}
    return null
  })
  // true quando o último salvamento falhou (provavelmente sem sinal) e ainda não foi sincronizado
  const [pendingSync,setPendingSync] = useState(()=>{
    try { const d=localStorage.getItem(LS_KEY); if(d) return !!JSON.parse(d).pendingSync } catch{}
    return false
  })
  // Precisa restaurar do storage aqui também — se o app for encerrado pelo Android
  // (fica em background sem sinal) e reaberto depois, essa ref reseta a {} e a
  // sincronização automática reenviaria sem o status/dados corretos, ou nem reenviaria nada.
  const lastExtraData = useRef((()=>{
    try { const d=localStorage.getItem(LS_KEY); if(d) return JSON.parse(d).lastExtraData||{} } catch{}
    return {}
  })())
  const [saving,setSaving] = useState(false)
  const [saveStatus,setSaveStatus] = useState(null)
  const [toast,setToast] = useState('')
  const [checklistOpen, setChecklistOpen] = useState(false)
  const [checklistItems, setChecklistItems] = useState({
    bateria: false, calibracao: false, area: false,
    clima: false, equipamento: false, comunicacao: false,
  })
  const [sosLoading, setSosLoading] = useState(false)
  const [dronesDB, setDronesDB] = useState([])
  const [produtosDB, setProdutosDB] = useState([])
  const [clientesDB, setClientesDB] = useState([])
  const [fazendasDB, setFazendasDB] = useState([])
  const [mapaViewerOpen, setMapaViewerOpen] = useState(false)
  const [mapaTabFazendaId, setMapaTabFazendaId] = useState('')
  // "Leitor de PDF Avulso" — igual ao Avenza Maps, abre qualquer PDF do celular sem
  // precisar vincular a uma fazenda cadastrada. mapaModo alterna entre os 3 sub-modos da
  // aba Mapa (fazenda/avulso/salvos); avulsoAtual guarda o que abrir no viewer
  // ({nome,blob} recém-escolhido ou {nome,id} reabrindo um salvo offline).
  const [mapaModo, setMapaModo] = useState('fazenda')
  const [avulsoAtual, setAvulsoAtual] = useState(null)
  const [avulsoSalvarOffline, setAvulsoSalvarOffline] = useState(true)
  const [mapasAvulsosSalvos, setMapasAvulsosSalvos] = useState(null)
  const avulsoFileInputRef = useRef(null)
  async function carregarMapasAvulsosSalvos() {
    setMapasAvulsosSalvos(null)
    setMapasAvulsosSalvos(await listarMapasAvulsos())
  }
  function handleEscolherPdfAvulso(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setAvulsoAtual({ nome: file.name, blob: file, salvarOffline: avulsoSalvarOffline })
    setMapaViewerOpen(true)
  }
  // Permissões do piloto (fazendas inteiras + talhões avulsos).
  //
  // Guardadas em cache próprio porque a lista VAZIA significa "sem restrição, vê tudo" —
  // então, enquanto a consulta não voltava, o piloto via TODAS as fazendas por um instante,
  // ou pra sempre se estivesse sem sinal. Foi o que aconteceu em 23/09/2026: um piloto com
  // 4 talhões atribuídos enxergou a lista inteira. `permissoesConhecidas` separa
  // "ainda não sei" de "sei que não tem restrição".
  const permCacheInicial = (() => {
    try { return JSON.parse(localStorage.getItem('orofly_cache_permissoes') || 'null') } catch { return null }
  })()
  const [pilotoFazendasIndividuais, setPilotoFazendasIndividuais] = useState(permCacheInicial?.fazendas || [])
  const [pilotoTalhoesIds, setPilotoTalhoesIds] = useState(permCacheInicial?.talhoes || [])
  // Culturas vêm do cadastro (Inventário > Culturas). Cache local pra funcionar sem sinal.
  const [culturasDB, setCulturasDB] = useState(() => loadCache('orofly_cache_culturas'))
  const [permissoesConhecidas, setPermissoesConhecidas] = useState(!!permCacheInicial)
  const [dronesEmUsoAgora, setDronesEmUsoAgora] = useState([])
  // Guardado no aparelho: sem sinal, o saldo do talhão (o que falta) saía do tamanho cheio.
  const [relatoriosFinalizadosOrg, setRelatoriosFinalizadosOrg] = useState(()=>loadCache('orofly_cache_relorg'))
  const [talhoesDB, setTalhoesDB] = useState([])
  const [veiculosDB, setVeiculosDB] = useState([])

  // Listas dinâmicas: banco + "Outros" no final
  const DRONES = dronesDB.length > 0
    ? [...dronesDB.filter(d=>d.ativo).map(d=>d.nome), 'Outros']
    : DRONES_DEFAULT
  const PRODUTOS_LIST = produtosDB.length > 0
    ? [...produtosDB.filter(p=>p.ativo).map(p=>p.nome), 'Outros']
    : PRODUTOS_DEFAULT
  // Unidade do produto (do inventário): Moddus=Kg, Agile=L, etc. Padrão L
  const unidadeDoProduto = (nome) => produtosDB.find(p=>p.nome===nome)?.unidade || 'L'
  const CLIENTES = clientesDB.length > 0
    ? [...clientesDB.filter(c=>c.ativo).map(c=>c.nome), 'Outros']
    : CLIENTES_DEFAULT
  const [sosConfirm,setSosConfirm] = useState(false)
  const [modalOpen,setModalOpen] = useState(false)
  const [parcialModalOpen,setParcialModalOpen] = useState(false)
  // Um botão só de Finalizar. Lá dentro o piloto diz se fechou o talhão ou não —
  // antes eram dois botões e "Finalizado Parcial" ficava escondido num menu ⋮.
  // Marcado por padrão porque fechar o talhão é o caso comum.
  const [fezTudo,setFezTudo] = useState(true)
  // Com vários talhões: o pulverizado de cada um (texto cru) e quais o piloto marcou como
  // fechados à mão — talhão sem marca segue o "Fechei todos" lá de cima.
  // Leitura de clima a cada 30 min durante o voo (Monitoramento Climático): rascunho aberto na
  // janela, "lembrar em 5 min" e o estado da busca do clima pela API.
  const [pulvTalhao,setPulvTalhao] = useState({})
  const [fechadoTalhao,setFechadoTalhao] = useState({})
  const [bordTalhao,setBordTalhao] = useState({})
  // O que o piloto pulverizou hoje, guardado como texto cru. Não dá pra derivar de
  // `area_feita - bordadura` na hora de exibir: o valor derivado come o ponto enquanto
  // ele digita "2.5" (vira 2, e o ponto nunca entra).
  const [pulvHoje,setPulvHoje] = useState('')
  // Bordadura de HOJE, separada de `form.bordadura` (que guarda o acumulado do voo e
  // alimenta o Passo 5 e o banco). Sem essa separação, reabrir um parcial trazia a
  // bordadura antiga no campo e o piloto digitava por cima, apagando o que já havia.
  const [bordHoje,setBordHoje] = useState('')
  // Guarda o valor que o piloto tentou digitar quando passa do saldo. Antes o número
  // era cortado em silêncio: ele escrevia 100 (o talhão inteiro), virava 65 (o saldo)
  // e nada explicava. Agora a tela conta o que aconteceu.
  const [avisoCorteArea,setAvisoCorteArea] = useState(null)
  // Escolha ao apertar "Finalizar": fechar tudo (finalizado) ou registrar como Finalizado
  // Parcial — antes eram 2 botões separados (um deles enorme, sempre visível); agora os dois
  // caminhos partem do mesmo botão "Finalizar", perguntando na hora.
  const [finalizarEscolhaOpen,setFinalizarEscolhaOpen] = useState(false)
  const [horarioModalOpen,setHorarioModalOpen] = useState(false)
  const [exitConfirm,setExitConfirm] = useState(false)
  const [finalizeConfirm,setFinalizeConfirm] = useState(false)
  const [obsFotos,setObsFotos] = useState([null,null,null])
  const [obsFotoFiles,setObsFotoFiles] = useState([null,null,null])
  const [fotoMapa,setFotoMapa] = useState(null)
  const [fotoMapaFile,setFotoMapaFile] = useState(null)
  const [storageFotoMapa,setStorageFotoMapa] = useState(()=>doRascunho('storageFotoMapa',null))
  const [storageObsFotos,setStorageObsFotos] = useState(()=>doRascunho('storageObsFotos',[null,null,null]))
  const [fotoPickerOpen, setFotoPickerOpen] = useState(null)
  const [wizardStep, setWizardStep] = useState(1)
  const [talhaoSearch, setTalhaoSearch] = useState('')
  const [talhaoDropdownOpen, setTalhaoDropdownOpen] = useState(false)
  const [timerSecs, setTimerSecs] = useState(0)
  const [timerTotalSecs, setTimerTotalSecs] = useState(0)

  // Timer em tempo real durante o voo — calcula sempre a partir do horário real de início
  // (dt_inicio) menos as pausas fechadas, em vez de só incrementar a cada tick. Assim o valor
  // mostrado bate com o relógio de verdade mesmo se o navegador suspender o setInterval com o
  // app em background/tela bloqueada — não importa se ficou offline, ao voltar já corrige sozinho.
  useEffect(() => {
    if (opState !== 'running') return
    const startIso = fmtDt(form,'dt_inicio')
    const start = startIso ? new Date(startIso).getTime() : Date.now()
    const pausadoMs = (form.pausas||[]).reduce((a,p)=> p.fim ? a + (new Date(p.fim).getTime()-new Date(p.inicio).getTime()) : a, 0)
    const compute = () => setTimerSecs(Math.max(0, Math.floor((Date.now()-start-pausadoMs)/1000)))
    compute()
    const id = setInterval(compute, 1000)
    document.addEventListener('visibilitychange', compute)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', compute) }
  }, [opState, form.dt_inicio_data, form.dt_inicio_hh, form.dt_inicio_mm, form.pausas]) // eslint-disable-line

  // Tempo total (relógio) — do horário que apertou Iniciar até agora, incluindo pausas.
  // Roda enquanto o voo estiver aberto (rodando ou pausado), não só enquanto "running".
  useEffect(() => {
    if (opState !== 'running' && opState !== 'paused') return
    const startIso = fmtDt(form,'dt_inicio')
    if (!startIso) { setTimerTotalSecs(0); return }
    const start = new Date(startIso).getTime()
    const compute = () => setTimerTotalSecs(Math.max(0, Math.floor((Date.now()-start)/1000)))
    compute()
    const id = setInterval(compute, 1000)
    document.addEventListener('visibilitychange', compute)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', compute) }
  }, [opState, form.dt_inicio_data, form.dt_inicio_hh, form.dt_inicio_mm]) // eslint-disable-line

  // Voos compartilhados
  const [voosCompartilhados, setVoosCompartilhados] = useState([])
  const [trechoModal, setTrechoModal] = useState(null) // relatorio que vai adicionar trecho
  const [trechoForm, setTrechoForm] = useState(null)
  const [trechoFotoMapa, setTrechoFotoMapa] = useState(null)
  const [trechoFotoMapaFile, setTrechoFotoMapaFile] = useState(null)
  const [trechoSaving, setTrechoSaving] = useState(false)
  const [kmlFiles,setKmlFiles] = useState([])
  const [flights,setFlights] = useState([])
  const [osOpcoes,setOsOpcoes] = useState([])
  const [loadingFlights,setLoadingFlights] = useState(false)
  const [flightsAbertos,setFlightsAbertos] = useState([])
  // Voo já fechado que o gestor devolveu pra correção (relatorios.correcao_liberada, 01/12/2026).
  // Abre como pausado (pra aparecer o Finalizar), sem cronômetro nem Retomar; o ref é o que o
  // montarPayload lê na hora de fechar de novo.
  const [modoCorrecao,setModoCorrecao] = useState(false)
  const modoCorrecaoRef = useRef(false)
  const [continuarModalOpen,setContinuarModalOpen] = useState(false)
  const [continuarLoading,setContinuarLoading] = useState(false)
  const [confirmDialog,setConfirmDialog] = useState(null) // {message, onConfirm}
  const [aiChatOpen,setAiChatOpen] = useState(false)
  const [aiMessages,setAiMessages] = useState(null) // null = ainda não abriu (mostra saudação na abertura)
  const [aiInput,setAiInput] = useState('')
  const [aiDigitando,setAiDigitando] = useState(false)
  const [notaForm,setNotaForm] = useState({categoria:'',valor:'',data:hojeISO(),ordem_servico:'',observacao:'',veiculo_id:'',km_inicial:'',km_final:'',itensViagem:[],forma_pagamento:'',cartao:'',tipo_combustivel:'',combustivel_valores:{},chave_acesso:''})
  function addItemViagem(categoria){
    setNotaForm(f=>({...f,itensViagem:[...f.itensViagem,{id:Date.now()+Math.random(),categoria,valor:''}]}))
  }
  function updateItemViagem(id,valor){
    setNotaForm(f=>({...f,itensViagem:f.itensViagem.map(it=>it.id===id?{...it,valor}:it)}))
  }
  function removeItemViagem(id){
    setNotaForm(f=>({...f,itensViagem:f.itensViagem.filter(it=>it.id!==id)}))
  }
  const [osModo,setOsModo] = useState('lista')
  const [notaFotoPreview,setNotaFotoPreview] = useState(null)
  const [notaFotoFile,setNotaFotoFile] = useState(null)
  // Leitura do QR Code da nota. Fica separada do formulário de propósito: ela só SUGERE.
  // O lançamento nunca depende dela — se não ler, o piloto preenche como sempre fez.
  const [notaQr,setNotaQr] = useState(null)
  const [notaLendoQr,setNotaLendoQr] = useState(false)
  // Leitura do TEXTO da nota (Tesseract). Separada do QR e sob botão de propósito:
  // leva alguns segundos, baixa o modelo na primeira vez e nem sempre é desejada —
  // o piloto no campo decide se vale gastar isso.
  const [notaOcr,setNotaOcr] = useState(null)
  const [notaOcrPct,setNotaOcrPct] = useState(null)
  // Consulta da nota na SEFAZ pela chave (ver consultarSefaz). null = não tentou;
  // {carregando}; {ok:true, valor, data, emitente, cancelada}; {ok:false, motivo}.
  const [notaSefaz,setNotaSefaz] = useState(null)
  // Número da leitura em andamento. A foto pode ser trocada no meio de uma leitura que leva
  // segundos, e o resultado atrasado da foto ANTERIOR não pode cair no formulário da nova.
  const leituraNotaRef = useRef(0)
  // Valor que o próprio app escreveu no campo a partir da foto. Se a SEFAZ responde depois,
  // troca esse palpite pelo valor oficial — mas nunca o que o piloto digitou.
  const valorAutoRef = useRef(null)
  // Leitura (o número acima) em que a SEFAZ já confirmou a nota. A leitura do texto pode
  // terminar DEPOIS — o OCR leva dezenas de segundos no celular — e não pode escrever o
  // palpite dela por cima do valor oficial.
  const sefazOkRef = useRef(0)
  // Guarda a foto como veio da câmera. A nota anexada é só comprovante — o caminho curto
  // é subir direto — mas quem quiser riscar ou recortar precisa do arquivo original, não
  // da versão já reduzida.
  const [notaFotoOriginal,setNotaFotoOriginal] = useState(null)
  const [notaSaving,setNotaSaving] = useState(false)
  const [minhasNotas,setMinhasNotas] = useState([])
  // Despesas lançadas sem sinal, guardadas no aparelho até a internet voltar (ver
  // lib/filaDespesas). O tamanho também fica numa ref, pro intervalo de 20 s não abrir o
  // banco local à toa quando a fila está vazia.
  const [filaNotas,setFilaNotas] = useState([])
  const filaTamanhoRef = useRef(0)
  const sincronizandoRef = useRef(false)
  // Filtros da lista de notas do piloto. Antes a lista vinha crua, e achar "quanto gastei
  // de combustível esse mês" exigia somar na mão.
  const [notaFiltroCat,setNotaFiltroCat] = useState('todas')
  // Aba da tela de notas: o formulário ("Nova Despesa") ou a lista ("Notas lançadas").
  const [notasAba,setNotasAba] = useState('nova')
  // Mês da lista de notas lançadas ('aaaa-mm', ou 'todos'). Começa no mês corrente.
  const [notaMes,setNotaMes] = useState(()=>hojeISO().slice(0,7))
  // Quantos meses o gráfico "Gastos por mês" mostra.
  const [notaGrafMeses,setNotaGrafMeses] = useState(6)
  // Nota aberta pelo "⋮": detalhes e comprovante.
  const [notaDetalhe,setNotaDetalhe] = useState(null)
  const [gestaoPeriodo,setGestaoPeriodo] = useState('mes') // 'mes' | '30' | 'tudo'
  const [loadingNotas,setLoadingNotas] = useState(false)
  const [minhaAgenda,setMinhaAgenda] = useState([])
  const [loadingAgenda,setLoadingAgenda] = useState(false)
  const [agendaDiaFiltro,setAgendaDiaFiltro] = useState('')
  const [agendaDetalhe,setAgendaDetalhe] = useState(null)
  const [recusaModal,setRecusaModal] = useState(null)
  const [recusaMotivo,setRecusaMotivo] = useState('')
  const [recusaSaving,setRecusaSaving] = useState(false)
  const [incidenteForm,setIncidenteForm] = useState({tipo:'',descricao:'',ordem_servico:''})
  const [incidenteFotos,setIncidenteFotos] = useState([null,null])
  const [incidenteFotoFiles,setIncidenteFotoFiles] = useState([null,null])
  const [incidenteSaving,setIncidenteSaving] = useState(false)
  const [incidenteCompartilharLoc,setIncidenteCompartilharLoc] = useState(false)
  const [meusIncidentes,setMeusIncidentes] = useState([])
  // Incidentes registrados sem sinal (ver lib/filaDespesas)
  const [filaIncidentes,setFilaIncidentes] = useState([])
  const filaIncidentesRef = useRef(0)
  const sincronizandoIncRef = useRef(false)

  // Editor de marcação (lápis) — abre sobre a foto antes de aceitar, tanto na foto de
  // observação do Passo 5 quanto nas fotos de Incidentes. `aplicar(blob)` é chamado com o
  // JPEG final (já comprimido/redimensionado pelo próprio ImageAnnotator) quando o piloto
  // confirma; cancelar simplesmente descarta a foto que tinha acabado de escolher.
  const [annotatorTarget,setAnnotatorTarget] = useState(null)
  function handleObsFoto(f){
    if(!f) return
    const r=new FileReader()
    r.onload=ev=>{
      setAnnotatorTarget({
        src: ev.target.result,
        aplicar: (blob) => {
          const arquivo = new File([blob], 'obs.jpg', {type:'image/jpeg'})
          const leitor = new FileReader()
          leitor.onload = ev2 => setObsFotos(a => { const n=[...a]; n[0]=ev2.target.result; return n })
          leitor.readAsDataURL(blob)
          setObsFotoFiles(a => { const n=[...a]; n[0]=arquivo; return n })
          guardarFotoNoAparelho(0, arquivo)
        }
      })
    }
    r.readAsDataURL(f)
  }
  function handleMapaFoto(f){
    if(!f) return
    const r=new FileReader()
    r.onload=ev=>{
      setAnnotatorTarget({
        src: ev.target.result,
        aplicar: (blob) => {
          const arquivo = new File([blob], 'mapa.jpg', {type:'image/jpeg'})
          const leitor = new FileReader()
          leitor.onload = ev2 => setFotoMapa(ev2.target.result)
          leitor.readAsDataURL(blob)
          setFotoMapaFile(arquivo)
          guardarFotoNoAparelho('mapa', arquivo)
        }
      })
    }
    r.readAsDataURL(f)
  }
  function handleIncidenteFoto(slot,f){
    if(!f) return
    const r=new FileReader()
    r.onload=ev=>{
      setAnnotatorTarget({
        src: ev.target.result,
        aplicar: (blob) => {
          const arquivo = new File([blob], `incidente_${slot}.jpg`, {type:'image/jpeg'})
          const leitor = new FileReader()
          leitor.onload = ev2 => setIncidenteFotos(arr => { const a=[...arr]; a[slot]=ev2.target.result; return a })
          leitor.readAsDataURL(blob)
          setIncidenteFotoFiles(arr => { const a=[...arr]; a[slot]=arquivo; return a })
        }
      })
    }
    r.readAsDataURL(f)
  }

  async function loadMeusIncidentes(){
    try {
      const {data,error} = await supabase.from('incidentes').select('*').eq('piloto_id',profile.id).order('created_at',{ascending:false}).limit(30)
      if(!error) setMeusIncidentes(data||[]) // sem sinal: mantém a lista que já estava na tela
    } catch {}
  }
  async function atualizarFilaIncidentes(){
    try {
      const minhas = (await listarIncidentesNaFila()).filter(i=>i.incidente?.piloto_id===profile?.id)
      filaIncidentesRef.current = minhas.length
      setFilaIncidentes(minhas)
    } catch { /* aparelho sem IndexedDB */ }
  }
  async function sincronizarIncidentes(){
    if(sincronizandoIncRef.current || !profile?.id) return
    sincronizandoIncRef.current = true
    let subiram = 0
    try {
      for (const item of (await listarIncidentesNaFila()).filter(i=>i.incidente?.piloto_id===profile.id)) {
        try { await comPrazo(enviarIncidente(item, supabase), 30000); await removerIncidenteDaFila(item.id); subiram++ }
        catch(e){ if(ehFalhaDeRede(e)) break; await guardarIncidenteNaFila({...item, erro:e?.message||String(e)}) }
      }
    } catch { /* aparelho sem IndexedDB */ }
    finally {
      sincronizandoIncRef.current = false
      await atualizarFilaIncidentes()
      if(subiram){ showToast(subiram===1?'✅ O incidente guardado sem sinal subiu':`✅ ${subiram} incidentes guardados sem sinal subiram`); loadMeusIncidentes() }
    }
  }

  async function salvarIncidente(){
    if(!incidenteForm.tipo){ showToast('Escolha o tipo de incidente','error'); return }
    if(!incidenteForm.descricao.trim()){ showToast('Descreva o que aconteceu','error'); return }
    setIncidenteSaving(true)
    try {
      // Só pede GPS se o piloto marcou o checkbox — não coleta localização por padrão.
      let gps_lat = null, gps_lng = null
      if(incidenteCompartilharLoc && navigator.geolocation){
        try {
          const pos = await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:10000}))
          gps_lat = pos.coords.latitude; gps_lng = pos.coords.longitude
        } catch { showToast('Não deu pra pegar sua localização — incidente será salvo sem ela','error') }
      }
      const item = { id:crypto.randomUUID(), criado_em:new Date().toISOString(), fotos:[...incidenteFotoFiles],
        incidente:{ piloto_id:profile.id, piloto_nome:profile.nome||profile.email,
          tipo:incidenteForm.tipo, descricao:incidenteForm.descricao.trim(),
          ordem_servico:incidenteForm.ordem_servico||null, status:'aberto',
          gps_lat, gps_lng, created_at:new Date().toISOString() } }
      try {
        await comPrazo(enviarIncidente(item, supabase), 30000)
        showToast('⚠️ Incidente registrado')
      } catch(e) {
        if(!ehFalhaDeRede(e)) throw e
        // Sem sinal: fica no aparelho e sobe sozinho.
        await guardarIncidenteNaFila(item)
        await atualizarFilaIncidentes()
        showToast('📥 Sem sinal — incidente guardado no aparelho, sobe sozinho quando tiver sinal')
      }
      registrar('incidente_aberto', incidenteForm.tipo)
      setIncidenteForm({tipo:'',descricao:'',ordem_servico:''}); setIncidenteFotos([null,null]); setIncidenteFotoFiles([null,null]); setIncidenteCompartilharLoc(false)
      setView('home')
    } catch(e){ showToast('Erro: '+e.message,'error') } finally { setIncidenteSaving(false) }
  }
  async function confirmarRecusa(){
    if(!recusaMotivo.trim()){ showToast('Digite o motivo da recusa','error'); return }
    setRecusaSaving(true)
    try {
      const { error } = await supabase.from('agendamentos').update({status:'recusado',motivo_recusa:recusaMotivo.trim()}).eq('id',recusaModal.id)
      if(error) throw error
      registrar('agenda_recusada', recusaModal?.fazenda || null, { cliente: recusaModal?.cliente })
      showToast('Agendamento recusado')
      setRecusaModal(null); setRecusaMotivo(''); setAgendaDetalhe(null)
      const {data}=await supabase.from('agendamentos').select('*').eq('piloto_id',profile.id).order('data_prevista',{ascending:true})
      setMinhaAgenda(data||[])
    } catch(e){ showToast('Erro: '+e.message,'error') } finally { setRecusaSaving(false) }
  }
  const [tempoDias,setTempoDias] = useState(null)
  const [tempoLoading,setTempoLoading] = useState(false)
  const [tempoErro,setTempoErro] = useState('')
  const [tempoErroDebug,setTempoErroDebug] = useState(null)
  const [tempoErroDebugAberto,setTempoErroDebugAberto] = useState(false)
  const [tempoLocal,setTempoLocal] = useState('')
  const [tempoProvedor,setTempoProvedor] = useState('')
  // Hora da previsão guardada no aparelho que está na tela (sem sinal); null = previsão ao vivo
  const [tempoGuardadaEm,setTempoGuardadaEm] = useState(null)
  const [tempoBusca,setTempoBusca] = useState('')
  const [tempoLat,setTempoLat] = useState('')
  const [tempoLng,setTempoLng] = useState('')
  const [tempoHorario,setTempoHorario] = useState(null)
  const [climaTab,setClimaTab] = useState('temp')
  // Hora escolhida na aba Direção ('14:00'); null = a de agora (hoje) ou 12h (outros dias).
  const [climaDirHora,setClimaDirHora] = useState(null)
  const [diaSelecionado,setDiaSelecionado] = useState(null)
  const toastTimer=useRef(null)
  const retryTimer=useRef(null)
  const pendingPayload=useRef(null)

  // ── Modo offline ──
  // Listeners e intervalos criados num render enxergam o estado DAQUELE render. A sincronização
  // do voo era assim: ligava quando o pendingSync virava true e, dali pra frente, subia o
  // formulário daquele momento (ex.: finalizou sem sinal depois de pausar → subia o voo
  // pausado). Estas refs apontam sempre pro render atual.
  const relIdRef = useRef(relId); relIdRef.current = relId
  const pendingSyncRef = useRef(pendingSync); pendingSyncRef.current = pendingSync
  const produtosDBRef = useRef(produtosDB); produtosDBRef.current = produtosDB
  const atual = useRef({})
  atual.current = { salvar: saveToSupabase, sincronizarVoos, processarBaixas, sincronizarIncidentes }
  const sincronizandoVooRef = useRef(false)
  // Voos que saíram da tela sem subir (ver lib/filaVoos)
  const [voosNaFila,setVoosNaFila] = useState(()=>listarVoosNaFila())
  const sincronizandoVoosRef = useRef(false)
  // true se o aparelho não conseguiu guardar alguma foto (aí ela só existe na memória)
  const fotosSoNaMemoria = useRef(false)
  const subindoFotos = useRef(null)
  // Baixas de estoque a fazer: [{id, relId, area, produtos}]. Entram ANTES de ir pro banco e
  // saem quando o banco confirmou — sem sinal, esperam o voo subir.
  const baixasPendentes = useRef((()=>{ try { return JSON.parse(localStorage.getItem('orofly_baixas_pendentes')||'[]') } catch { return [] } })())
  const processandoBaixas = useRef(false)
  const baixasDeNovo = useRef(false)

  const showToast=useCallback((msg)=>{
    setToast(msg)
    if(toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current=setTimeout(()=>setToast(''),2800)
  },[])

  // Carrega drones, produtos, clientes, fazendas e talhões do banco.
  // Usa cache local (localStorage) como estado inicial e fallback offline: se a busca
  // ao vivo falhar (sem sinal), continua com o último cadastro conhecido em vez de ficar vazio.
  useEffect(() => {
    setDronesDB(loadCache('orofly_cache_drones'))
    setProdutosDB(loadCache('orofly_cache_produtos'))
    setClientesDB(loadCache('orofly_cache_clientes'))
    setFazendasDB(loadCache('orofly_cache_fazendas'))
    setTalhoesDB(loadCache('orofly_cache_talhoes'))

    supabase.from('drones').select('nome,horas_limite,ativo,velocidade_padrao,altura_padrao,faixa_padrao,vazao_padrao,gota_padrao,prefixo,piloto_id').eq('ativo',true).order('nome')
      .then(({data}) => { if(data?.length){ setDronesDB(data); saveCache('orofly_cache_drones',data) } })
    // Drones em voo ativo agora (de qualquer piloto) — mostra "em uso" no seletor pra evitar
    // que dois pilotos peguem o mesmo drone sem saber.
    supabase.from('relatorios').select('drone').in('status',['em_operacao','pausado'])
      .then(({data}) => { if(data) setDronesEmUsoAgora([...new Set(data.map(r=>r.drone).filter(Boolean))]) })
    supabase.from('produtos').select('nome,unidade,dose_padrao,dose_auto,ativo').eq('ativo',true).order('nome')
      .then(({data}) => { if(data?.length){ setProdutosDB(data); saveCache('orofly_cache_produtos',data) } })
    supabase.from('culturas').select('nome,ordem,ativo').eq('ativo',true).order('ordem').order('nome')
      .then(({data}) => { if(data?.length){ setCulturasDB(data); saveCache('orofly_cache_culturas',data) } })
    supabase.from('clientes').select('nome,ativo,params_padrao').eq('ativo',true).order('nome')
      .then(({data}) => { if(data?.length){ setClientesDB(data); saveCache('orofly_cache_clientes',data) } })
    supabase.from('fazendas').select('id,cliente,nome,produto,produtos_padrao,ativo,campanha_inicio,lat,lng,cep,id_fazenda,mapa_pdf_path,mapa_versao,mapa_lat_min,mapa_lat_max,mapa_lng_min,mapa_lng_max,params_padrao,documentos').eq('ativo',true).order('nome')
      .then(({data}) => { if(data){ setFazendasDB(data); saveCache('orofly_cache_fazendas',data) } })
    // Permissão de fazenda por time — se o time do piloto tiver alguma fazenda marcada em
    // Usuários > Equipes, o dropdown de fazenda no wizard só mostra essas.
    // Permissão individual — se o admin marcou fazendas específicas pra esse piloto (Usuários >
    // 📍), ela vale por cima da permissão do time.
    if(profile?.id){
      // As duas juntas: só dá pra afirmar "este piloto não tem restrição" depois que as
      // DUAS responderam. Separadas, a primeira a chegar já liberava a tela inteira.
      Promise.all([
        supabase.from('piloto_fazendas').select('fazenda_id').eq('piloto_id',profile.id),
        supabase.from('piloto_talhoes').select('talhao_id').eq('piloto_id',profile.id),
      ]).then(([rFaz, rTal]) => {
        // Erro de rede não pode virar "sem restrição": mantém o que já estava em cache.
        if (rFaz.error || rTal.error) {
          console.warn('Permissões não carregaram:', rFaz.error?.message || rTal.error?.message)
          return
        }
        const fazendas = (rFaz.data||[]).map(d=>d.fazenda_id)
        const talhoes  = (rTal.data||[]).map(d=>d.talhao_id)
        setPilotoFazendasIndividuais(fazendas)
        setPilotoTalhoesIds(talhoes)
        setPermissoesConhecidas(true)
        try { localStorage.setItem('orofly_cache_permissoes', JSON.stringify({fazendas, talhoes})) } catch {}
      })
    }
    // Reordena no cliente: o .order('nome') do Postgres e ordem de texto, entao TALHAO 10
    // vinha antes de TALHAO 2 e " 017-01" (com espaco na frente) pulava pro topo da lista.
    // Em páginas: desde 17/12/2026 são mais de 1000 talhões, e o Supabase para em 1000 —
    // os últimos da ordem alfabética sumiam da lista do piloto (ver buscarTodas).
    buscarTodas(() => supabase.from('talhoes').select('id,fazenda_id,nome,area_ha,ativo').eq('ativo',true).order('nome').order('id'))
      .then(({data}) => { if(data){ const ord=ordenarPorNome(data); setTalhoesDB(ord); saveCache('orofly_cache_talhoes',ord) } })
    // Leve, só o necessário pra calcular quanto já foi feito em cada fazenda (de todos os pilotos,
    // não só o logado) — usado pra tirar fazenda 100% concluída da lista e mostrar o que falta.
    // Inclui 'pausado_dia' (Finalizado Parcial) também — senão um voo parcial de outro piloto
    // fica invisível no progresso do talhão até alguém finalizar 100% (status/area_feita são
    // usados por areaLiquida() pra saber quanto desse voo parcial já foi líquido aplicado).
    buscarTodas(() => supabase.from('relatorios').select('id,cliente,fazenda,area_ha,bordadura,created_at,localizacao,status,area_feita,piloto_nome,area_feita_detalhe,bordadura_detalhe').in('status',['finalizado','pausado_dia']).order('id'))
      .then(({data}) => { if(data) setRelatoriosFinalizadosOrg(data) })
    supabase.from('veiculos').select('id,placa,marca,modelo,km_atual,proxima_manutencao_km,proxima_manutencao_data,ativo,tipo,medidor,horimetro,status').eq('ativo',true).order('placa')
      .then(({data}) => { if(data){ setVeiculosDB(data); saveCache('orofly_cache_veiculos',data) } })
  }, [])

  // Carrega voos compartilhados abertos
  useEffect(() => {
    if (!profile) return
    supabase.from('relatorios')
      .select('id,cliente,fazenda,piloto_nome,drone,produtos,area_ha,dt_inicio,compartilhado_status,relatorio_trechos(id,piloto_id)')
      .eq('compartilhado', true)
      .eq('compartilhado_status', 'aberto')
      .neq('piloto_id', profile.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) {
          // Filtra os que o piloto atual ainda não tem trecho
          const disponiveis = data.filter(r =>
            !(r.relatorio_trechos||[]).some(t => t.piloto_id === profile.id)
          )
          setVoosCompartilhados(disponiveis)
        }
      })
  }, [profile]) // eslint-disable-line

  // Carrega histórico pra tela Home (resumo do dia/mês + prévias dos cards)
  useEffect(() => {
    if (!profile) return
    loadFlights()
    loadAgenda()
    loadNotas()
  }, [profile]) // eslint-disable-line

  // Captura o GPS no login (pedido de permissão normal do navegador — não é
  // escondido do piloto) e já usa pra adiantar a previsão do tempo na Home.
  // Se o piloto negar ou o GPS falhar, não insiste — ele ainda pode buscar
  // manualmente por GPS ou CEP na tela de Previsão do Tempo.
  const gpsClimaAutoRef = useRef(false)
  useEffect(() => {
    if (!profile) return
    // `profile` pode ser recriado (nova referência, mesmos dados) por outros efeitos/
    // listeners de auth — sem essa trava, cada recriação disparava essa busca de novo,
    // resetando e re-buscando o clima enquanto o piloto estava com a tela de Previsão do
    // Tempo aberta (bug visto: tela "piscando"/atualizando sozinha). Só roda 1x por sessão.
    if (gpsClimaAutoRef.current) return
    gpsClimaAutoRef.current = true
    // Fallback fixo (Região Metropolitana de Ribeirão Preto) usado sempre que o GPS
    // falha, é negado, ou nem existe no navegador — antes disso a Home ficava presa
    // em "Buscando previsão do tempo..." pra sempre quando o GPS não respondia (bug
    // visto em homologação: permissão de localização bloqueada/negada lá).
    const usarDefault = () => buscarPrevisao(-21.1775, -47.8103, 'Região Metropolitana de Ribeirão Preto - SP (padrão)')
    if (!navigator.geolocation) { usarDefault(); return }
    navigator.geolocation.getCurrentPosition(
      pos => {
        const lat = pos.coords.latitude, lng = pos.coords.longitude
        setGpsPos({lat,lng})
        supabase.from('gps_logins').insert({ piloto_id: profile.id, piloto_nome: profile.nome||profile.email, lat, lng }).then(()=>{})
        // Dispara a previsão já com o rótulo genérico (não trava esperando o reverse
        // geocode) e só troca pelo nome do município DEPOIS que a previsão terminar —
        // encadeado, não em paralelo, pra não correr o risco de buscarPrevisao (que
        // também mexe em tempoLocal) sobrescrever de volta o rótulo bonito por último.
        buscarPrevisao(lat, lng, 'Sua localização (GPS)').then(() => {
          reverseGeocode(lat, lng).then(loc => {
            if (loc) setTempoLocal(`${loc.cidade}${loc.uf ? ' - ' + loc.uf : ''} (GPS)`)
          })
        })
      },
      usarDefault,
      { enableHighAccuracy:true, timeout:10000 }
    )
  }, [profile]) // eslint-disable-line

  function initTrechoForm() {
    const cond = {}
    COND_KEYS.forEach(k => { cond[k+'_i']=''; cond[k+'_f']='' })
    return { talhao:'', ...cond, dt_inicio_data:'', dt_inicio_hh:'', dt_inicio_mm:'', dt_fim_data:'', dt_fim_hh:'', dt_fim_mm:'', pausas:[], obs:'' }
  }

  async function salvarTrecho() {
    if (!trechoModal || !trechoForm) return
    setTrechoSaving(true)
    try {
      const dt_inicio = fmtDt(trechoForm,'dt_inicio')
      const dt_fim = fmtDt(trechoForm,'dt_fim')
      const cond = {}
      COND_KEYS.forEach(k => { cond[k+'_i']=trechoForm[k+'_i']||null; cond[k+'_f']=trechoForm[k+'_f']||null })

      let foto_mapa_url = null
      if (trechoFotoMapaFile) {
        const path = `${profile.id}/${trechoModal.id}/trecho_mapa.jpg`
        await supabase.storage.from('relatorios').upload(path, trechoFotoMapaFile, { upsert:true })
        esquecerUrl(path)
        foto_mapa_url = path
      }

      const { error } = await supabase.from('relatorio_trechos').insert({
        relatorio_id: trechoModal.id,
        piloto_id: profile.id,
        piloto_nome: profile.nome || profile.email,
        talhao: trechoForm.talhao,
        dt_inicio, dt_fim,
        pausas: trechoForm.pausas||[],
        ...cond,
        foto_mapa_url,
        obs: trechoForm.obs||null,
      })
      if (error) throw error
      registrar('trecho_salvo', trechoForm.talhao)
      showToast('✅ Trecho adicionado com sucesso!')
      setTrechoModal(null); setTrechoForm(null); setTrechoFotoMapa(null); setTrechoFotoMapaFile(null)
      // Atualiza lista de compartilhados
      setVoosCompartilhados(v => v.filter(x => x.id !== trechoModal.id))
    } catch(e) { showToast('Erro: '+e.message,'error') }
    setTrechoSaving(false)
  }

  // Carrega fotos do banco ao recuperar rascunho
  useEffect(() => {
    if (relId && opState !== 'idle') {
      supabase.from('relatorios').select('foto_mapa_url,obs_fotos_urls').eq('id', relId).single()
        .then(({ data }) => {
          if (data) {
            if (data.foto_mapa_url) setStorageFotoMapa(data.foto_mapa_url)
            if (data.obs_fotos_urls?.some(Boolean)) setStorageObsFotos(data.obs_fotos_urls)
          }
        })
    }
  }, [relId]) // eslint-disable-line

  // Recupera (ou gera na hora) a ordem de serviço de um rascunho já aberto antes desse recurso existir —
  // sem isso, ela só apareceria depois do próximo salvamento manual do piloto.
  useEffect(() => {
    if (!relId || osAtual) return
    supabase.from('relatorios').select('ordem_servico').eq('id', relId).single().then(({data}) => {
      if (data?.ordem_servico) { setOsAtual(data.ordem_servico); return }
      const novo = gerarOrdemServico()
      supabase.from('relatorios').update({ordem_servico:novo}).eq('id',relId).then(()=>setOsAtual(novo))
    })
  }, [relId]) // eslint-disable-line
  useEffect(()=>{
    if(opState==='idle') return
    try { localStorage.setItem(LS_KEY,JSON.stringify({form,opState,relId,osAtual,pendingSync,lastExtraData:lastExtraData.current,storageObsFotos,storageFotoMapa})) } catch{}
  },[form,opState,relId,osAtual,pendingSync,storageObsFotos,storageFotoMapa])
  useEffect(()=>{ saveCache('orofly_cache_relorg',relatoriosFinalizadosOrg) },[relatoriosFinalizadosOrg])

  // Fotos guardadas no aparelho voltam pra tela: o app pode ter sido fechado (ou o Android
  // encerrado ele) entre tirar a foto e ter sinal pra subir. Só preenche slot vazio.
  useEffect(()=>{
    if(!relId) return
    let vivo = true
    fotosDoVoo(relId).then(async fotos=>{
      for (const f of fotos) {
        const arquivo = arquivoGuardado(f)
        if(!arquivo) continue
        const url = f.tipo==='application/pdf' ? 'pdf:'+f.nome
          : await new Promise(ok=>{ const r=new FileReader(); r.onload=()=>ok(r.result); r.onerror=()=>ok(null); r.readAsDataURL(arquivo) })
        if(!vivo || !url) continue
        if(f.slot==='mapa'){ setFotoMapaFile(a=>a||arquivo); setFotoMapa(a=>a||url) }
        else {
          const i=+f.slot
          setObsFotoFiles(a=>{ if(a[i]) return a; const n=[...a]; n[i]=arquivo; return n })
          setObsFotos(a=>{ if(a[i]) return a; const n=[...a]; n[i]=url; return n })
        }
      }
    })
    return ()=>{ vivo=false }
  },[relId])

  // Sincronização automática: assim que o app fica online (ou ao reabrir com pendência),
  // reenvia o último salvamento que tinha falhado. Nada de dados perdidos por falta de sinal.
  // Usa vários gatilhos porque o evento 'online' sozinho não é confiável dentro do WebView
  // do app nativo (Android às vezes não dispara, principalmente vindo de background).
  useEffect(()=>{
    function tentarSincronizar(){
      if(!pendingSyncRef.current || !navigator.onLine || sincronizandoVooRef.current) return
      sincronizandoVooRef.current = true
      atual.current.salvar(lastExtraData.current||{},false).finally(()=>{ sincronizandoVooRef.current=false })
    }
    tentarSincronizar()
    window.addEventListener('online',tentarSincronizar)
    document.addEventListener('visibilitychange',tentarSincronizar)
    window.addEventListener('focus',tentarSincronizar)
    const id=setInterval(tentarSincronizar,15000)
    return ()=>{
      window.removeEventListener('online',tentarSincronizar)
      document.removeEventListener('visibilitychange',tentarSincronizar)
      window.removeEventListener('focus',tentarSincronizar)
      clearInterval(id)
    }
  },[pendingSync]) // eslint-disable-line

  // Despesas guardadas sem sinal: mesmos gatilhos da sincronização do voo, pelo mesmo motivo
  // (o 'online' sozinho falha no WebView do Android). Ao abrir o app também tenta, porque o
  // piloto pode ter fechado tudo ainda no talhão.
  useEffect(()=>{
    if(!profile?.id) return
    pedirArmazenamentoPersistente()
    atualizarFila().then(()=>sincronizarFila())
    const offline = () => { atual.current.sincronizarVoos(); atual.current.processarBaixas(); atual.current.sincronizarIncidentes(); enviarAtividadesGuardadas() }
    offline()
    const aoVoltar = () => { if(document.visibilityState!=='hidden'){ sincronizarFila(); offline() } }
    const periodico = () => {
      if(filaTamanhoRef.current>0) sincronizarFila()
      if(listarVoosNaFila().length) atual.current.sincronizarVoos()
      if(baixasPendentes.current.length) atual.current.processarBaixas()
      if(filaIncidentesRef.current>0) atual.current.sincronizarIncidentes()
      enviarAtividadesGuardadas()
    }
    window.addEventListener('online',aoVoltar)
    document.addEventListener('visibilitychange',aoVoltar)
    window.addEventListener('focus',aoVoltar)
    const id=setInterval(periodico,20000)
    return ()=>{
      window.removeEventListener('online',aoVoltar)
      document.removeEventListener('visibilitychange',aoVoltar)
      window.removeEventListener('focus',aoVoltar)
      clearInterval(id)
    }
  },[profile?.id]) // eslint-disable-line

  // Avisa ao fechar com operação em andamento
  useEffect(()=>{
    const handler=(e)=>{
      if(opState==='running'||opState==='paused'){
        e.preventDefault(); e.returnValue='Operação em andamento. Sair mesmo assim?'
        return e.returnValue
      }
    }
    window.addEventListener('beforeunload',handler)
    return ()=>window.removeEventListener('beforeunload',handler)
  },[opState])

  const clienteVal=form.cliente==='Outros'?form.clienteOutro:form.cliente

  // Campos do Passo 3 a partir dos cadastros escolhidos no formulário (fazenda > cliente > drone).
  function padroesDoFormulario(f) {
    const norm = t => (t||'').trim().toLowerCase().replace(/\s+/g,' ')
    const drone = dronesDB.find(x=>x.nome===f.drone)
    const cliente = clientesDB.find(c=>norm(c.nome)===norm(f.cliente))
    const fazenda = f.fazenda ? fazendasDB.find(fz=>norm(fz.cliente)===norm(f.cliente) && norm(fz.nome)===norm(f.fazenda)) : null
    return camposDoFormulario(paramsEfetivos({ drone, cliente, fazenda }))
  }

  // ── Leituras automáticas do clima (Monitoramento Climático) ───────────────────────────
  // Com o voo em andamento, a cada X min (10 por padrão; o admin troca em Configurações) o app
  // grava sozinho temperatura, umidade e vento da internet — o piloto não preenche nada e não
  // edita; quem corrige é o admin no Monitoramento Climático (pedido do Pastor, 19/10/2026).
  // Antes abria uma janela a cada 30 min pro piloto preencher. Leitura perdida (sem sinal, app
  // em segundo plano) é preenchida quando der, com o clima daquele horário (ver climaSerie).
  // Desde 20/10/2026: em TODO voo, a cada X min (15 por padrão; o admin troca em Configurações),
  // e oculto pro piloto — sem cartão nem liga/desliga. Só na Bracell o piloto tem o botão
  // "Capturar clima agora" (capturarClimaAgora). Voo lançado depois (retroativo) não tem
  // leitura automática: o horário real não é o do app.
  const inicioVooIso = fmtDt(form,'dt_inicio')
  const refLeitura = referenciaUltimaLeitura(form.monitoramento_clima, inicioVooIso)
  const intervaloLeitura = intervaloValido(intervaloLeituraPadrao)
  const horaBR = d => d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'})
  const leituraAutoAtiva = (opState==='running'||opState==='paused') && !form.inicio_retroativo
  const ehBracell = /bracell/i.test(clienteVal||'')

  // Bracell: o piloto registra o clima na hora, além das leituras automáticas.
  const [capturandoClima,setCapturandoClima] = useState(false)
  async function capturarClimaAgora() {
    if (capturandoClima) return
    setCapturandoClima(true)
    try {
      let lat = form.gps_lat, lng = form.gps_lng
      if (navigator.geolocation) {
        try {
          const pos = await new Promise((ok,erro)=>navigator.geolocation.getCurrentPosition(ok,erro,{enableHighAccuracy:false,timeout:8000}))
          lat = pos.coords.latitude.toFixed(6); lng = pos.coords.longitude.toFixed(6)
        } catch {}
      }
      const c = await climaAgora(lat, lng)
      if (!c) { showToast('📴 Não deu pra buscar o clima agora (sem sinal ou sem GPS). Tente de novo daqui a pouco.'); return }
      const agora = new Date()
      const leituraPiloto = { inicio: refLeitura ? horaBR(refLeitura) : horaBR(agora), fim: horaBR(agora), altura: form.altura||'', area: '',
        ...c, obs: 'capturado pelo piloto', registrado_em: agora.toISOString(), origem: 'piloto' }
      const ficha = { ...(form.monitoramento_clima||{}), voos: [...(form.monitoramento_clima?.voos||[]), leituraPiloto] }
      setForm(f=>({...f, monitoramento_clima: { ...(f.monitoramento_clima||{}), voos: [...(f.monitoramento_clima?.voos||[]), leituraPiloto] }}))
      atual.current.salvar({ status: statusAtual(), monitoramento_clima: limparFicha(ficha) })
      showToast(`🌡️ Clima registrado: ${c.temperatura}°C · ${c.umidade}% · vento ${c.vento} km/h`)
    } finally { setCapturandoClima(false) }
  }

  const buscandoLeituraRef = useRef(false)
  async function registrarLeiturasAutomaticas() {
    if (buscandoLeituraRef.current || !refLeitura) return
    const agora = Date.now()
    if (agora - refLeitura.getTime() < intervaloLeitura*60000) return
    buscandoLeituraRef.current = true
    try {
      let lat = form.gps_lat, lng = form.gps_lng
      if ((!lat || !lng) && navigator.geolocation) {
        try {
          const pos = await new Promise((ok,erro)=>navigator.geolocation.getCurrentPosition(ok,erro,{enableHighAccuracy:false,timeout:8000}))
          lat = pos.coords.latitude.toFixed(6); lng = pos.coords.longitude.toFixed(6)
        } catch {}
      }
      const serie = await climaSerie(lat, lng, (agora - refLeitura.getTime())/3600000 + 1)
      if (!serie) return // sem sinal: tenta de novo no próximo minuto
      const novas = leiturasFaltando({ refMs: refLeitura.getTime(), agoraMs: agora, intervaloMin: intervaloLeitura, serie, altura: form.altura||'' })
      if (!novas.length) return
      const ficha = { ...(form.monitoramento_clima||{}), voos: [...(form.monitoramento_clima?.voos||[]), ...novas] }
      setForm(f=>({...f, monitoramento_clima: { ...(f.monitoramento_clima||{}), voos: [...(f.monitoramento_clima?.voos||[]), ...novas] }}))
      atual.current.salvar({ status: statusAtual(), monitoramento_clima: limparFicha(ficha) })
    } finally { buscandoLeituraRef.current = false }
  }
  const leituraAutoRef = useRef(registrarLeiturasAutomaticas)
  leituraAutoRef.current = registrarLeiturasAutomaticas

  // Confere a cada minuto e quando o app volta pra frente (timer de JS para em segundo plano).
  useEffect(() => {
    if (!leituraAutoAtiva) return
    const conferir = () => { if (document.visibilityState !== 'hidden') leituraAutoRef.current() }
    conferir()
    const id = setInterval(conferir, 60000)
    document.addEventListener('visibilitychange', conferir)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', conferir) }
  }, [leituraAutoAtiva])
  // A notificação "registre a leitura" da versão anterior não existe mais.
  useEffect(() => { cancelarLocal(7300) }, [])

  // Voo novo, formulário em branco: já vem com o drone do piloto (Inventário → Piloto
  // responsável) e os padrões dele. Só no formulário limpo — não mexe em voo em andamento nem
  // troca o que o piloto já escolheu.
  const meuDrone = dronesDB.find(d=>d.piloto_id && d.piloto_id===profile?.id)
  // Piloto com drone atribuído vê só o(s) dele e "Outro drone": com outro na mão, digita o nome —
  // quem muda o drone de dono é o admin, no Inventário (Pastor, 22/10/2026). Sem drone
  // atribuído, continua a frota toda.
  const meusDrones = dronesDB.filter(d=>d.ativo && d.piloto_id && d.piloto_id===profile?.id).map(d=>d.nome)
  const dronesDaLista = meusDrones.length ? [...meusDrones, 'Outros'] : DRONES
  useEffect(() => {
    if (!meuDrone || relId || opState!=='idle' || form.drone || form.cliente) return
    setForm(f => (f.drone || f.cliente) ? f : ({...f, drone: meuDrone.nome, ...padroesDoFormulario({...f, drone: meuDrone.nome})}))
  }, [meuDrone?.nome, relId, opState, form.drone, form.cliente])
  const droneVal=form.drone==='Outros'?form.droneOutro:form.drone

  // Documentos da fazenda do voo (fiscalização) vão pro aparelho quando tem sinal — no talhão
  // pode não ter. Ver lib/documentosFazenda.
  const fazendaDoVoo = fazendasDB.find(f=>f.cliente===clienteVal && f.nome===form.fazenda)
  useEffect(() => {
    if (!fazendaDoVoo?.documentos?.length || navigator.onLine === false) return
    guardarDocumentosDaFazenda(supabase, fazendaDoVoo)
  }, [fazendaDoVoo])

  // Compartilha o relatório resumido no WhatsApp — tenta ir junto com a foto do mapa de
  // pós-aplicação. Usa o menu nativo de compartilhar do Android dentro do app empacotado
  // (window.open/Web Share sozinhos não são confiáveis dentro do WebView).
  async function compartilharWhatsApp(){
    const fzMatch = fazendasDB.find(fz=>fz.cliente===form.cliente && fz.nome===form.fazenda)
    const formComPiloto = {...form, piloto_nome: form.piloto_nome||profile?.nome||profile?.email||'', id_fazenda: fzMatch?.id_fazenda||''}
    const talhoesCatalogo = fzMatch ? talhoesDB.filter(t=>t.fazenda_id===fzMatch.id).map(t=>({nome:t.nome, area_ha:t.area_ha})) : []
    const talhoesSelAtual = (form.talhao||'').split(',').map(s=>s.trim()).filter(Boolean)
    const parcialAtual = opState==='paused_day'
    const bordaduraDetalheAtual = talhoesSelAtual.length>1
      ? talhoesSelAtual.map(nome=>({talhao:nome, bordadura:parseFloat(form.bordaduraPorTalhao?.[nome])||0})).filter(d=>d.bordadura>0)
      : null
    const areaFeitaDetalheAtual = parcialAtual && talhoesSelAtual.length>1
      ? talhoesSelAtual.map(nome=>({talhao:nome, area_feita:Math.max(0,parseFloat(form.area_feita_por_talhao?.[nome])||0)})).filter(d=>d.area_feita>0)
      : null
    let texto = buildTxt(formComPiloto,clienteVal,droneVal,produtoComUnidade,parcialAtual,talhoesCatalogo)
    // Sempre tenta o texto config-driven (montarTextoWhatsapp) — ele já modela tanto Finalizado
    // quanto Finalizado Parcial (Status/Áreas/Produtos por talhão). O buildTxt acima fica só
    // como fallback se a resolução do template falhar.
    try {
      const tpl = await resolverTemplate(supabase, clienteVal)
      const dtIniIso = form.dt_inicio_data ? new Date(`${form.dt_inicio_data}T${form.dt_inicio_hh||'00'}:${form.dt_inicio_mm||'00'}:00`).toISOString() : null
      const dtFimIso = form.dt_fim_data ? new Date(`${form.dt_fim_data}T${form.dt_fim_hh||'00'}:${form.dt_fim_mm||'00'}:00`).toISOString() : null
      const relLike = {
        cliente: clienteVal, fazenda: form.fazenda, localizacao: form.talhao,
        id_fazenda: formComPiloto.id_fazenda, status: parcialAtual ? 'pausado_dia' : 'finalizado',
        piloto_nome: formComPiloto.piloto_nome, drone: droneVal,
        dt_inicio: dtIniIso, dt_fim: dtFimIso,
        area_ha: form.area_ha, bordadura: bordaduraAtual(form), bordadura_detalhe: bordaduraDetalheAtual,
        area_feita: form.area_feita, area_feita_detalhe: areaFeitaDetalheAtual || montarPayload({}).area_feita_detalhe,
        // Obstáculo, vento, outro… por talhão — saem na linha do talhão (pedido do Rodolfo).
        nao_aplicada_detalhe: montarPayload({}).nao_aplicada_detalhe,
        produtos: form.produtos.filter(Boolean).map(produtoComUnidade),
        vazao_i: form.vazao_i, vazao_f: form.vazao_f,
        velocidade_drone: form.velocidade_drone, altura: form.altura, faixa_i: form.faixa_i, faixa_f: form.faixa_f,
        tamanho_gota: form.tamanho_gota,
        vento_i: form.vento_i, vento_f: form.vento_f,
        umidade_i: form.umidade_i, umidade_f: form.umidade_f,
        temperatura_i: form.temperatura_i, temperatura_f: form.temperatura_f,
        delta_t_i: form.delta_t_i, delta_t_f: form.delta_t_f,
        obs1: form.obs1,
      }
      texto = montarTextoWhatsapp(relLike, tpl?.whatsapp_config, { talhoesCatalogo })
    } catch(e) { console.warn('Falha ao resolver template de WhatsApp, usando texto padrão:', e) }
    let file = fotoMapaFile
    console.log('[compartilharWhatsApp] fotoMapaFile=',!!fotoMapaFile,'storageFotoMapa=',storageFotoMapa)
    if (!file && storageFotoMapa) {
      try {
        const signedUrl = await urlAssinada(supabase, storageFotoMapa)
        if (signedUrl) {
          const res = await fetch(signedUrl)
          const blob = await res.blob()
          file = new File([blob],'mapa.jpg',{type:blob.type||'image/jpeg'})
        }
      } catch(e) { console.error('Erro ao buscar foto do mapa para compartilhar:',e) }
    }
    registrar('whatsapp_enviado', [form.fazenda, form.localizacao].filter(Boolean).join(' · '),
      { cliente: clienteVal, meta: { com_mapa: !!file } })
    await compartilharNativo({ text:texto, file, filename:'mapa.jpg', webFallbackUrl:'https://wa.me/?text='+encodeURIComponent(texto) })
  }

  // Grava a metadata da evidência (EXIF da foto original ou dados do arquivo) — sempre a
  // partir do arquivo ORIGINAL escolhido (a edição/corte no canvas apaga o EXIF).
  async function gravarMetaEvid(slot,lbl,fOriginal,isPdf){
    const metaFoto = isPdf ? {data:new Date(fOriginal.lastModified).toLocaleString('pt-BR'),lat:null,lng:null} : await extrairMetadadosFoto(fOriginal)
    const chave = slot===1?'inicio':'fim'
    setForm(fm=>({...fm,evid_meta:{...(fm.evid_meta||{}),[chave]:{
      arquivo:fOriginal.name,
      data_foto:metaFoto.data,
      gps_lat:metaFoto.lat,
      gps_lng:metaFoto.lng,
      tamanho:(fOriginal.size/1024).toFixed(0)+' KB',
      tipo:isPdf?'PDF':(fOriginal.type.split('/')[1]||'imagem').toUpperCase(),
      incluir:true
    }}}))
    showToast('✅ Evidência '+lbl.toLowerCase()+' anexada!')
  }
  // Anexa a evidência climática (foto de câmera/galeria ou PDF) no slot 1 (início) ou 2 (fim).
  // PDF vai direto; foto passa pelo editor (marcação/corte) antes de ser aceita.
  async function handleEvidFile(slot,lbl,f){
    const isPdf=f.type==='application/pdf'||f.name.toLowerCase().endsWith('.pdf')
    if(isPdf){
      setObsFotos(a=>{const n=[...a];n[slot]='pdf:'+f.name;return n})
      setObsFotoFiles(a=>{const n=[...a];n[slot]=f;return n})
      guardarFotoNoAparelho(slot, f)
      await gravarMetaEvid(slot,lbl,f,true)
      return
    }
    const r=new FileReader()
    r.onload=ev=>{
      setAnnotatorTarget({
        src: ev.target.result,
        aplicar: async (blob) => {
          const arquivo = new File([blob], `evid_${slot}.jpg`, {type:'image/jpeg'})
          const leitor = new FileReader()
          leitor.onload = ev2 => setObsFotos(a=>{const n=[...a];n[slot]=ev2.target.result;return n})
          leitor.readAsDataURL(blob)
          setObsFotoFiles(a=>{const n=[...a];n[slot]=arquivo;return n})
          guardarFotoNoAparelho(slot, arquivo)
          await gravarMetaEvid(slot,lbl,f,false)
        }
      })
    }
    r.readAsDataURL(f)
  }

  // Adiciona unidade à dosagem ao salvar: "Moddus - 1.1" → "Moddus - 1.1 Kg/ha"
  const produtoComUnidade = (p) => {
    const parts = p.split(' - ')
    const nome = parts[0]||'', dose = parts.slice(1).join(' - ')||''
    if (!dose) return p
    // Se a dose já tem letras (unidade), mantém como está
    if (/[a-zA-Zµ]/.test(dose)) return p
    return `${nome} - ${dose} ${unidadeDoProduto(nome)}/ha`
  }

  function gerarOrdemServico() {
    const chars = 'abcdefghjkmnpqrstuvwxyz23456789' // sem caracteres ambíguos (0/o, 1/l/i)
    let s=''; for(let i=0;i<6;i++) s+=chars[Math.floor(Math.random()*chars.length)]
    return s
  }

  // O registro do voo como vai pro banco, a partir do formulário atual. Separado do envio pra
  // dar pra guardar o voo na fila do aparelho e gerar o PDF sem sinal.
  function montarPayload(extraData={}) {
    const talhoesSel = (form.talhao||'').split(',').map(s=>s.trim()).filter(Boolean)
    const bordaduraDetalhe = talhoesSel.length>1
      ? talhoesSel.map(nome=>({talhao:nome,bordadura:parseFloat(form.bordaduraPorTalhao?.[nome])||0})).filter(d=>d.bordadura>0)
      : null
    // Breakdown por talhão do Finalizado Parcial — mesma ideia do bordaduraDetalhe. Sem isso os
    // geradores de relatório (PDF/WhatsApp) só enxergam o total somado, sem saber quanto foi
    // feito em CADA talhão especificamente.
    const areaFeitaDetalhe = talhoesSel.length>1
      ? talhoesSel.map(nome=>({talhao:nome,area_feita:Math.max(0,parseFloat(form.area_feita_por_talhao?.[nome])||0),
          ...(form.talhoesFechados ? {fechado:!!form.talhoesFechados[nome]} : {})})).filter(d=>d.area_feita>0)
      : null
    // Com vários talhões o total feito é a soma deles. O Passo 5 edita talhão por talhão e não
    // mexia no `area_feita`, que ficava velho em relação ao detalhe.
    const feitaSomada = talhoesSel.length>1 ? areaFeitaAtual(form) : 0
    // Área não aplicada por motivo que não é bordadura (obstáculo, vento, outro…). Antes só
    // existia como texto na Observação, e sumia do campo ao reabrir o voo. O "Outro" não
    // escreve texto nenhum, então é só aqui que a área dele fica guardada.
    // Sempre um array (mesmo vazio): é o que diz ao formulário Nardini pra usar este campo
    // e não o texto da Observação.
    const naoAplicadaDetalhe = (talhoesSel.length>1
      ? talhoesSel.map(nome=>({talhao:nome, area:parseFloat(form.areaNaoAplicadaPorTalhao?.[nome])||0, motivo:motivoNaoAplicadaPorTalhao[nome]||''}))
      : [{talhao:talhoesSel[0]||null, area:parseFloat(form.area_nao_aplicada)||0, motivo:motivoNaoAplicada||''}])
      .filter(d=>d.area>0 && d.motivo && d.motivo!=='Bordadura')
    const bordaduraTotal = bordaduraAtual(form)
    // O status pode vir no extraData (executarFinalizacao/executarFinalizacaoDia mandam
    // explícito) ou do estado atual do wizard.
    const statusSalvando = extraData.status || statusAtual()
    // Fallback defensivo: relId deveria sempre existir (gerado em opIniciar), mas se por algum
    // motivo ainda estiver nulo aqui, gera agora em vez de deixar o registro órfão.
    const idAtual = relIdRef.current || relId || crypto.randomUUID()
    return {
      id:idAtual,
      piloto_id:profile.id,
      cultura:form.cultura||null,
      cliente:clienteVal,fazenda:form.fazenda,produto:form.produto||null,area_ha:form.area_ha,qtd_voos:parseInt(form.qtd_voos)||1,tipo_servico:form.tipo_servico||null,
      area_feita:feitaSomada>0 ? +feitaSomada.toFixed(2) : form.area_feita?parseFloat(form.area_feita):null,
      area_deduzida:form.area_deduzida?parseFloat(form.area_deduzida):null,
      piloto_nome:profile.nome||profile.email,
      // Finalizado Parcial implica compartilhado: o saldo que sobrou vai ser voado por outra
      // frente, então o talhão passa a ter mais de um responsável mesmo que o piloto tenha
      // marcado "sozinho" no Passo 1.
      compartilhado: !!form.compartilhado || statusSalvando === 'pausado_dia',
      drone:droneVal,produtos:form.produtos.filter(Boolean).map(produtoComUnidade),
      tamanho_gota:form.tamanho_gota,velocidade_drone:form.velocidade_drone,altura:form.altura,
      localizacao:form.talhao||form.localizacao,gps_lat:form.gps_lat,gps_lng:form.gps_lng,
      obs1:form.obs1,obs2:form.obs2,bordadura:bordaduraTotal||null,area_total_aplicada:form.area_total_aplicada?parseFloat(form.area_total_aplicada):null,bordadura_detalhe:bordaduraDetalhe&&bordaduraDetalhe.length?bordaduraDetalhe:null,area_feita_detalhe:areaFeitaDetalhe&&areaFeitaDetalhe.length?areaFeitaDetalhe:null,evidencia_meta:form.evid_meta&&Object.keys(form.evid_meta).length?form.evid_meta:null,pausas:form.pausas,
      dt_inicio:fmtDt(form,'dt_inicio'),dt_fim:fmtDt(form,'dt_fim'),
      kml_arquivos:kmlFiles.map(f=>f.name),
      ...COND_KEYS.reduce((a,k)=>({...a,[k+'_i']:form[k+'_i'],[k+'_f']:form[k+'_f']}),{}),
      ordem_servico: osAtual || gerarOrdemServico(),
      teste: !!form.teste,
      continuacao_de: form.continuacao_de || null,
      monitoramento_clima: limparFicha(form.monitoramento_clima),
      nao_aplicada_detalhe: naoAplicadaDetalhe,
      // Correção do gestor: fechando de novo (finalizado ou parcial), a liberação acaba.
      ...(modoCorrecaoRef.current && ['finalizado','pausado_dia'].includes(statusSalvando) ? { correcao_liberada: false } : {}),
      // Status do estado atual do voo, salvo se a chamada mandar outro. O 💾 do Passo 5 salvava
      // sem status: se fosse o último envio antes de perder o sinal, a sincronização subia o voo
      // sem o "finalizado".
      status: statusAtual(),
      ...extraData
    }
  }

  // Atualiza o progresso "de todos os pilotos" em memória (e no cache do aparelho) — sem isso,
  // um voo recém-salvo (ex: Finalizado Parcial) só aparecia no progresso do talhão depois de
  // recarregar a página inteira, porque essa lista é buscada uma única vez ao abrir o app. Vale
  // também pro voo salvo só no aparelho: o próximo voo no mesmo talhão já pega o saldo certo.
  // Progresso de um talhão (todos os pilotos) desde o último "zerar" da fazenda no Admin. Voo de
  // vários talhões: o que o piloto digitou em cada um (voos da v9.8 em diante) ou, nos antigos, a
  // área dividida pelo tamanho cadastrado — ver rateioPorTalhao no pdf.js.
  function progressoDoTalhao(fz, t, talhoesDaFazenda, lista = relatoriosFinalizadosOrg) {
    const areaTotal = parseFloat(t.area_ha)||0
    if(areaTotal<=0) return null
    const cadastro = Object.fromEntries(talhoesDaFazenda.map(x=>[x.nome, x.area_ha]))
    let areaRealizada = 0
    let bordaduraRealizada = 0
    lista.forEach(r=>{
      if(r.cliente!==fz.cliente || r.fazenda!==fz.nome) return
      if(fz.campanha_inicio && new Date(r.created_at) < new Date(fz.campanha_inicio)) return
      const parte = rateioPorTalhao(r, cadastro)[t.nome]
      if(!parte) return
      areaRealizada += parte.area
      bordaduraRealizada += parte.bordadura
    })
    // Bordadura conta como "feito" pro fim de fechamento — ela é área deliberadamente
    // não pulverizada (faixa de segurança), não trabalho pendente.
    const feito = areaRealizada + bordaduraRealizada
    const falta = Math.max(0, areaTotal-feito)
    // Tolerância de 0,05 ha: abaixo disso a tela já arredonda "falta" pra 0,0 (1 casa
    // decimal) — sem essa margem, um talhão que já bateu 99,97% (erro de arredondamento
    // acumulado ao dividir área entre voos com vários talhões) ficava preso mostrando
    // "faltam 0.0 ha" pra sempre em vez de sumir da lista como concluído.
    const concluido = falta <= 0.05
    return { areaTotal, areaRealizada, bordaduraRealizada, falta, concluido, pct: Math.min(100,(feito/areaTotal)*100) }
  }

  function atualizarProgressoOrg(rd){
    if (!rd || (rd.status!=='finalizado' && rd.status!=='pausado_dia')) return
    setRelatoriosFinalizadosOrg(prev => {
      const idx = prev.findIndex(r=>r.id===rd.id)
      const entry = {id:rd.id,cliente:rd.cliente,fazenda:rd.fazenda,area_ha:rd.area_ha,bordadura:rd.bordadura,created_at:rd.created_at||prev[idx]?.created_at||new Date().toISOString(),localizacao:rd.localizacao,status:rd.status,area_feita:rd.area_feita,piloto_nome:rd.piloto_nome,area_feita_detalhe:rd.area_feita_detalhe,bordadura_detalhe:rd.bordadura_detalhe}
      if (idx>=0) { const copy=[...prev]; copy[idx]=entry; return copy }
      return [...prev, entry]
    })
  }

  async function saveToSupabase(extraData={},retry=true) {
    lastExtraData.current = extraData
    const payload = montarPayload(extraData)
    const idAtual = payload.id
    // O id fica fixo desde o primeiro salvamento, mesmo sem sinal: as fotos guardadas no
    // aparelho e a fila de voos usam ele como chave.
    if(!relIdRef.current){ relIdRef.current=idAtual; setRelId(idAtual) }
    const eraPendente = pendingSync
    setSaveStatus('saving')
    try {
      // Prazo: com sinal fraco a requisição não falha nem volta, e o botão ficava em
      // "Aguarde..." pra sempre. Se ela chegar depois, o upsert pelo id não duplica.
      const result = await comPrazo(supabase.from('relatorios').upsert(payload,{onConflict:'id'}).select().single(), 20000)
      if(result.error) throw result.error
      if(modoCorrecaoRef.current && result.data && !result.data.correcao_liberada){ modoCorrecaoRef.current=false; setModoCorrecao(false) }
      if(!relId) setRelId(idAtual)
      if(result.data && !osAtual) setOsAtual(result.data.ordem_servico||null)
      setSaveStatus('saved');pendingPayload.current=null
      if(pendingSync){setPendingSync(false);showToast('✅ Sincronizado com sucesso!')}
      pendingSyncRef.current=false
      if(retryTimer.current) clearTimeout(retryTimer.current)
      atualizarProgressoOrg(result.data)
      // Voo que estava sem sinal: as fotos tiradas nesse meio tempo sobem agora (antes ficavam
      // esperando o piloto gerar o relatório de novo). E a baixa de estoque que esperava o voo.
      if(eraPendente && result.data) subirFotosDoVoo(result.data).catch(()=>{})
      processarBaixas()
      return result.data
    } catch(err){
      setSaveStatus('error');pendingPayload.current={extraData};setPendingSync(true)
      atualizarProgressoOrg(payload)
      if(retry){if(retryTimer.current)clearTimeout(retryTimer.current);retryTimer.current=setTimeout(()=>{if(pendingPayload.current){atual.current.salvar(pendingPayload.current.extraData,false)}},10000)}
      return null
    }
  }

  // Sobe as fotos do voo guardadas no aparelho (uma subida por vez: o salvamento e o "Gerar
  // relatório" podem pedir juntos).
  function subirFotosDoVoo(rel){
    if(subindoFotos.current) return subindoFotos.current
    const p = enviarFotosGuardadas(supabase, { relId:rel.id, pilotoId:rel.piloto_id||profile.id, obsBase:rel.obs_fotos_urls, mapaBase:rel.foto_mapa_url })
      .then(r=>{
        if(r){
          r.caminhos.forEach(esquecerUrl) // upsert no mesmo caminho: sem isso o cache serve a foto antiga
          if(rel.id===relIdRef.current){ setStorageObsFotos(r.obs); setStorageFotoMapa(r.mapa) }
        }
        return r
      })
      .finally(()=>{ subindoFotos.current=null })
    subindoFotos.current = p
    return p
  }

  // Foto tirada: guarda no aparelho na hora, com o id do voo (gera o id se ainda não tem).
  function guardarFotoNoAparelho(slot, arquivo){
    let rid = relIdRef.current
    if(!rid){ rid=crypto.randomUUID(); relIdRef.current=rid; setRelId(rid) }
    guardarFoto(rid, slot, arquivo).then(ok=>{ if(!ok) fotosSoNaMemoria.current=true })
  }

  // Antes de trocar de voo: se o atual ainda não subiu (sem sinal), ou tem foto que não subiu,
  // ele vai pra fila do aparelho e sobe sozinho. Antes o "Novo voo" simplesmente apagava — e um
  // voo finalizado sem sinal só existia ali. Devolve false se não conseguiu guardar.
  function guardarVooAtualNaFila(){
    if(!relId || !profile?.id || opState==='idle') return true
    const temFoto = obsFotoFiles.some(Boolean) || !!fotoMapaFile
    if(!pendingSync && !temFoto) return true
    try {
      enfileirarVoo(pendingSync
        ? { id:relId, payload:montarPayload(lastExtraData.current||{}), criado_em:new Date().toISOString() }
        : { id:relId, soFotos:true, piloto_id:profile.id, fazenda:form.fazenda, localizacao:form.talhao||form.localizacao, criado_em:new Date().toISOString() })
      setVoosNaFila(listarVoosNaFila())
      if(pendingSync) showToast('📥 Voo anterior guardado no aparelho — sobe sozinho quando tiver sinal')
      return true
    } catch(e) {
      showToast('⚠️ Não deu pra guardar o voo no aparelho: '+(e?.message||e))
      return false
    }
  }

  // Sobe os voos da fila: a linha do relatório e as fotos. Sem sinal, para e tenta depois;
  // erro do banco fica marcado no voo, que continua na fila.
  async function sincronizarVoos(manual=false){
    if(sincronizandoVoosRef.current || !profile?.id) return
    const fila = listarVoosNaFila()
    if(!fila.length) return
    sincronizandoVoosRef.current = true
    let subiram = 0, semSinal = false
    try {
      for (const item of fila) {
        const pilotoId = item.payload?.piloto_id || item.piloto_id
        if (pilotoId !== profile.id) continue // de outro login neste aparelho: espera ele entrar
        try {
          const linha = await enviarLinhaDoVoo(item, supabase)
          if (linha) await enviarFotosGuardadas(supabase, { relId:item.id, pilotoId, obsBase:linha.obs_fotos_urls, mapaBase:linha.foto_mapa_url })
          else await apagarFotosDoVoo(item.id) // voo excluído do banco: as fotos não têm pra onde ir
          removerVooDaFila(item.id, item.criado_em)
          if (!item.soFotos) subiram++
        } catch(e) {
          if (ehFalhaDeRede(e)) { semSinal = true; break }
          try { enfileirarVoo({ ...item, erro: e?.message||String(e) }) } catch {}
        }
      }
    } finally {
      sincronizandoVoosRef.current = false
      setVoosNaFila(listarVoosNaFila())
      if (subiram) { showToast(subiram===1 ? '✅ O voo guardado sem sinal subiu' : `✅ ${subiram} voos guardados sem sinal subiram`); processarBaixas() }
      else if (manual && semSinal) showToast('📴 Ainda sem sinal — tenta de novo sozinho')
    }
  }


  // ---- SOS ----
  async function acionarSOS() {
    setSosConfirm(false)
    setSosLoading(true)
    showToast('🆘 Enviando SOS...')

    // Tenta capturar GPS atual
    let lat = form.gps_lat, lng = form.gps_lng
    try {
      await new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(pos => {
          lat = parseFloat(pos.coords.latitude.toFixed(6))
          lng = parseFloat(pos.coords.longitude.toFixed(6))
          setForm(f=>({...f,gps_lat:lat,gps_lng:lng}))
          resolve()
        }, () => resolve(), {enableHighAccuracy:true,timeout:5000})
      })
    } catch{}

    const mapsLink = lat ? `https://maps.google.com/?q=${lat},${lng}` : 'GPS não disponível'
    const pilotoNome = form.piloto_nome || profile.nome
    const clienteNome = clienteVal || 'sem cliente'

    // Salva evento SOS no banco
    try {
      await supabase.from('relatorios').upsert({
        id: relId || undefined,
        piloto_id: profile.id,
        piloto_nome: pilotoNome,
        cliente: clienteNome,
        gps_lat: lat, gps_lng: lng,
        status: 'sos',
        obs1: `🆘 SOS ACIONADO às ${new Date().toLocaleString('pt-BR')}`,
      })
    } catch{}

    // Envia push para todos os admins
    await enviarNotificacao({
      titulo: '🆘 SOS — ' + pilotoNome,
      corpo: `${pilotoNome} acionou SOS!\nCliente: ${clienteNome}\nLocalização: ${mapsLink}`,
      url: mapsLink,
      tag: 'sos-' + profile.id,
      requireInteraction: true,
    })

    setSosLoading(false)
    showToast('🆘 SOS enviado! Admins foram alertados.')
  }

  // ---- INICIAR VOO + PUSH ----
  async function opIniciar() {
    setSaving(true)
    const ajustado = inicioAjustado(form)
    const n = ajustado ? partesDe(new Date(ajustado)) : nowParts()
    const nf={...form,dt_inicio_data:n.data,dt_inicio_hh:n.hh,dt_inicio_mm:n.mm,inicio_retroativo:!!ajustado,inicio_real_ms:Date.now()}
    setForm(nf); setOpState('running')
    // Gera o id do relatório localmente (antes de qualquer chamada de rede) — assim ele
    // nunca fica nulo, mesmo sem sinal, e todo salvamento seguinte sabe em qual linha gravar.
    const novoId = relId || crypto.randomUUID()
    setRelId(novoId)
    registrar('voo_iniciado', [nf.fazenda, nf.localizacao].filter(Boolean).join(' · '),
      { cliente: nf.cliente==='Outros'?nf.clienteOutro:nf.cliente })
    const payload={
      id:novoId,
      piloto_id:profile.id,
      cliente:nf.cliente==='Outros'?nf.clienteOutro:nf.cliente,
      fazenda:nf.fazenda,area_ha:nf.area_ha,
      piloto_nome:nf.piloto_nome||profile.nome,
      drone:nf.drone==='Outros'?nf.droneOutro:nf.drone,
      produtos:nf.produtos.filter(Boolean),
      tamanho_gota:nf.tamanho_gota,velocidade_drone:nf.velocidade_drone,altura:nf.altura,
      localizacao:nf.localizacao,gps_lat:nf.gps_lat,gps_lng:nf.gps_lng,
      obs1:nf.obs1,obs2:nf.obs2,pausas:[],
      dt_inicio:new Date(`${n.data}T${n.hh}:${n.mm}:00`).toISOString(),
      kml_arquivos:kmlFiles.map(f=>f.name),
      ...COND_KEYS.reduce((a,k)=>({...a,[k+'_i']:nf[k+'_i'],[k+'_f']:nf[k+'_f']}),{}),
      continuacao_de: nf.continuacao_de || null,
      status:'em_operacao'
    }
    // Uma retentativa agendada antes (ex.: o "Próximo" do Passo 3 sem sinal) reenviaria o voo
    // com o status daquela hora — "rascunho" — por cima do voo já iniciado.
    if(retryTimer.current) clearTimeout(retryTimer.current)
    pendingPayload.current=null
    setSaveStatus('saving')
    try {
      const {data,error}=await comPrazo(supabase.from('relatorios').upsert(payload,{onConflict:'id'}).select().single(), 20000)
      if(error) throw error
      setRelId(data.id); setSaveStatus('saved')

      // Notifica admins que voo iniciou
      const pilotoNome = nf.piloto_nome||profile.nome
      const clienteNome = nf.cliente==='Outros'?nf.clienteOutro:nf.cliente
      await enviarNotificacao({
        titulo: '🚁 Voo iniciado — ' + pilotoNome,
        corpo: `${pilotoNome} iniciou operação\nCliente: ${clienteNome||'—'}\nDrone: ${nf.drone==='Outros'?nf.droneOutro:nf.drone||'—'}`,
        tag: 'voo-inicio',
        requireInteraction: false,
      })

      showToast('✅ Operação iniciada!')
    } catch {
      // Sem sinal: o id já foi gerado acima, então o voo não fica órfão — o
      // useEffect de pendingSync (linha ~610) reenvia via saveToSupabase assim que reconectar,
      // que reconstrói o payload a partir do form atual (já igual a `nf` aqui).
      setSaveStatus('error'); lastExtraData.current={status:'em_operacao'}; setPendingSync(true)
      showToast('📴 Sem sinal — voo salvo no aparelho, sincroniza sozinho quando reconectar')
    }
    setSaving(false)
  }

  function opPausar() {
    if(opState==='running'){
      const n=nowParts()
      const novaPausa={inicio:n.iso,fim:null,motivo:''}
      setForm(f=>({...f,pausas:[...(f.pausas||[]),novaPausa]}))
      setOpState('paused')
      saveToSupabase({status:'pausado',pausas:[...(form.pausas||[]),novaPausa]})
      showToast('⏸ Pausado')
    } else if(opState==='paused'){
      const n=nowParts()
      const arr=[...(form.pausas||[])]
      const idx=arr.findLastIndex(p=>!p.fim)
      if(idx>=0) arr[idx]={...arr[idx],fim:n.iso}
      setForm(f=>({...f,pausas:arr}));setOpState('running')
      saveToSupabase({status:'em_operacao',pausas:arr})
      showToast('▶ Retomado')
    }
  }

  function validarFinalizar() {
    const erros=[]
    if(!clienteVal) erros.push('Cliente')
    if(!droneVal) erros.push('Drone')
    if(!form.dt_inicio_data) erros.push('Hora de início')
    // Condições FIM são opcionais — Delta T calculado automaticamente
    return erros
  }

  // GPS automático — captura em QUALQUER interação no app (primeiro toque/clique)
  const gpsCapturado = useRef(false)
  const gpsLatRef = useRef(null)
  useEffect(()=>{ gpsLatRef.current = form.gps_lat },[form.gps_lat])
  function autoGPS() {
    if (gpsCapturado.current || gpsLatRef.current) return
    if (!navigator.geolocation) return
    gpsCapturado.current = true
    navigator.geolocation.getCurrentPosition(
      pos => setForm(f=>({...f,gps_lat:pos.coords.latitude.toFixed(6),gps_lng:pos.coords.longitude.toFixed(6)})),
      () => { gpsCapturado.current = false }, // falhou: permite tentar de novo na próxima interação
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }
  useEffect(()=>{
    autoGPS() // tenta já ao abrir o app
    const handler = () => autoGPS()
    document.addEventListener('pointerdown', handler)
    return () => document.removeEventListener('pointerdown', handler)
  },[]) // eslint-disable-line

  // `alvo` = 'i' (início) ou 'f' (fim) — cada botão de GPS busca e preenche só o seu lado,
  // sem mexer no outro (antes buscava só uma vez e copiava pro fim, o que fazia sentido só
  // se início e fim fossem sempre iguais — na prática o piloto quer medir os dois de verdade).
  async function fetchClima(alvo='i') {
    let lat = form.gps_lat, lng = form.gps_lng
    if (!lat || !lng) {
      if (!navigator.geolocation) { showToast('⚠️ GPS não disponível neste dispositivo','error'); return }
      showToast('📍 Capturando localização...')
      try {
        const pos = await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:10000}))
        lat = pos.coords.latitude.toFixed(6); lng = pos.coords.longitude.toFixed(6)
        setForm(f=>({...f,gps_lat:lat,gps_lng:lng}))
      } catch(e) {
        showToast('⚠️ Não foi possível capturar o GPS. Verifique a permissão de localização.','error'); return
      }
    }
    showToast('🌤️ Buscando condições climáticas...')
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m&wind_speed_unit=kmh&timezone=auto`
      const res = await fetch(url)
      const data = await res.json()
      const c = data.current
      if (!c) throw new Error('Sem dados')
      const temp = c.temperature_2m?.toFixed(1)
      const umid = c.relative_humidity_2m?.toFixed(0)
      const vento = c.wind_speed_10m?.toFixed(1)
      const direcao = cardinalDoVento(c.wind_direction_10m)
      const deltaTCalc = calcDeltaT(temp, umid)
      const deltaT = deltaTCalc!=null ? deltaTCalc.toFixed(1) : null
      setForm(f => ({
        ...f,
        [`temperatura_${alvo}`]: temp, [`umidade_${alvo}`]: umid,
        [`vento_${alvo}`]: vento, [`delta_t_${alvo}`]: deltaT,
        // Sem direção na resposta, mantém o que o piloto já tinha escolhido.
        ...(direcao ? { [`direcao_vento_${alvo}`]: direcao } : {}),
      }))
      showToast(`✅ Clima do ${alvo==='i'?'início':'fim'} carregado!`)
    } catch(e) {
      showToast('Erro ao buscar clima: ' + e.message, 'error')
    }
  }

  async function opFinalizar() {
    const erros=validarFinalizar()
    if(erros.length>0){setFinalizeConfirm({erros});return}
    await executarFinalizacao()
  }

  // Dá baixa no estoque dos produtos usados (área x dose). Best-effort: não bloqueia a finalização se falhar
  // (ex: função registrar_movimento_estoque ainda não criada no banco, ou produto não cadastrado no inventário).
  // `area` é a quantidade de hectares a considerar NESSA baixa — no Finalizado Parcial é só o incremento
  // desde a última baixa (evita descontar o produto duas vezes quando o voo é retomado e finalizado depois).
  // Devolve os produtos que ficaram sem baixa por falta de rede (pra tentar de novo só esses —
  // a função do banco não é idempotente, repetir um que já foi descontaria duas vezes).
  async function darBaixaEstoque(relIdAlvo, area, produtos) {
    const lista = (produtos||[]).filter(Boolean)
    if (!relIdAlvo || !(area>0)) return []
    // Cadastro de produtos ainda não carregado: sem ele não dá pra saber o que é do inventário.
    if (!produtosDBRef.current.length) return lista
    const faltam = []
    for (const p0 of lista) {
      try {
        const { nome, dose, unidade } = parseDoseProduto(produtoComUnidade(p0))
        if (dose==null || !nome) continue
        const existe = produtosDBRef.current.find(pd=>pd.nome===nome)
        if (!existe) continue // produto "Outros" digitado à mão não está no inventário — nada a baixar
        const consumo = +(dose*area).toFixed(2)
        if (consumo<=0) continue
        const { error } = await supabase.rpc('registrar_movimento_estoque', {
          p_produto_nome: nome, p_quantidade: -consumo, p_tipo: 'baixa_relatorio',
          p_unidade: unidade||existe.unidade||null, p_relatorio_id: relIdAlvo, p_criado_por: profile.nome||profile.email
        })
        if (error && ehFalhaDeRede(error)) faltam.push(p0)
        else if (error) console.warn('Baixa de estoque não aplicada:', error)
      } catch(e) {
        if (ehFalhaDeRede(e)) faltam.push(p0); else console.warn('Baixa de estoque não aplicada:', e)
      }
    }
    return faltam
  }
  function gravarBaixas(lista){
    baixasPendentes.current = lista
    try { localStorage.setItem('orofly_baixas_pendentes', JSON.stringify(lista)) } catch {}
  }
  // Põe a baixa na lista do aparelho. Antes, sem sinal, ela simplesmente não acontecia — e o
  // banco gravava area_deduzida como se tivesse descontado.
  function agendarBaixa(rid, area){
    if(!rid || !(area>0)) return
    gravarBaixas([...baixasPendentes.current, { id:crypto.randomUUID(), relId:rid, area, produtos:form.produtos.filter(Boolean), criado_em:new Date().toISOString() }])
  }
  async function processarBaixas(){
    if(!profile?.id || !baixasPendentes.current.length) return
    if(processandoBaixas.current){ baixasDeNovo.current=true; return }
    processandoBaixas.current = true
    try {
      do {
        baixasDeNovo.current = false
        const fila = listarVoosNaFila()
        for (const b of [...baixasPendentes.current]) {
          // O movimento aponta pro relatório: espera o voo estar no banco.
          if (b.relId===relIdRef.current && pendingSyncRef.current) continue
          if (fila.some(v=>v.id===b.relId && !v.soFotos)) continue
          const faltam = await darBaixaEstoque(b.relId, b.area, b.produtos)
          if (faltam.length) { gravarBaixas(baixasPendentes.current.map(x=>x.id===b.id?{...x,produtos:faltam}:x)); return }
          gravarBaixas(baixasPendentes.current.filter(x=>x.id!==b.id))
        }
      } while (baixasDeNovo.current)
    } finally { processandoBaixas.current=false }
  }

  async function executarFinalizacao() {
    setFinalizeConfirm(null);setSaving(true)
    const n=fimDoVoo(form)
    setForm(f=>({...f,dt_fim_data:n.data,dt_fim_hh:n.hh,dt_fim_mm:n.mm}))
    setOpState('finished')
    // Baixa só o que falta: se já teve Finalizado Parcial antes, area_deduzida guarda quanto
    // já foi descontado do estoque — aqui desconta só a diferença até a área total.
    const areaTotal = areaLiquidaAtual(form)
    const deltaBaixa = Math.max(0, areaTotal-(parseFloat(form.area_deduzida)||0))
    // A baixa entra na lista do aparelho antes do envio: sem sinal, espera o voo subir.
    agendarBaixa(relIdRef.current, deltaBaixa)
    // O quanto já foi descontado fica no formulário. Só ia no envio da finalização, e o
    // salvamento seguinte (clima do fim, 💾, PDF) gravava null por cima — 18 de 19 parciais
    // estavam assim em 18/10/2026, e o parcial retomado descontava o estoque de novo.
    setForm(f=>({...f,area_deduzida:String(areaTotal)}))
    // Só salva o voo — PDF gerado separadamente no Step 5
    const relSalvo = await saveToSupabase({status:'finalizado',dt_fim:n.iso,area_deduzida:areaTotal})
    if (relSalvo) {
      registrar('voo_finalizado', [form.fazenda, form.localizacao].filter(Boolean).join(' · '),
        { cliente: clienteVal, meta: { area_ha: form.area_ha, area_liquida: areaTotal } })
      try{localStorage.removeItem(LS_KEY)}catch{}
      setSaving(false)
      showToast('✅ Voo salvo! Adicione fotos e gere o relatório.')
    } else {
      // Sem conexão: NÃO apaga o rascunho — fica salvo no aparelho e sincroniza
      // sozinho assim que voltar o sinal (ver useEffect de pendingSync).
      setSaving(false)
      showToast('📴 Sem sinal agora. Voo salvo no aparelho e será enviado automaticamente quando reconectar.')
    }
  }

  async function gerarRelatorioFinal() {
    setSaving(true)
    showToast('⏳ Gerando relatório...')
    // Busca no servidor primeiro — mas se estiver offline, .select() pode LANÇAR (falha de rede),
    // não só retornar vazio. Por isso cada tentativa fica isolada no seu próprio try, pra uma
    // falha de rede aqui não virar um "Erro: Failed to fetch" genérico lá embaixo.
    let rel = null
    try {
      const {data} = await comPrazo(supabase.from('relatorios').select('*').eq('id',relId).maybeSingle(), 10000)
      rel = data
    } catch {}
    if(!rel){
      try { rel = await saveToSupabase({status:statusAtual()},false) } catch {}
    }
    if(!rel){
      // Ainda sem sinal: o relatório já existe no aparelho (form local) — mostra assim mesmo.
      // Fotos e a sincronização final ficam pendentes até reconectar.
      setSaving(false)
      showToast('📴 Sem sinal — mostrando com os dados salvos no aparelho')
      setModalOpen(true)
      return
    }
    try {
      if(fotosSoNaMemoria.current){
        // O aparelho não guardou alguma foto: sobe da memória, como antes.
        const [obsUrls,mapaUrl]=await Promise.all([uploadFotos(rel.id),uploadFotoMapa(rel.id)])
        const obs=[0,1,2].map(i=>obsUrls[i]||rel.obs_fotos_urls?.[i]||null)
        if(obsUrls.some(Boolean)||mapaUrl) await supabase.from('relatorios').update({obs_fotos_urls:obs,foto_mapa_url:mapaUrl||rel.foto_mapa_url||null}).eq('id',rel.id)
      } else await subirFotosDoVoo(rel)
    } catch(e) { console.warn('Fotos ficam no aparelho e sobem com o sinal:', e) }
    registrar('relatorio_gerado', [form.fazenda, form.localizacao].filter(Boolean).join(' · '), { cliente: clienteVal })
    setSaving(false)
    setModalOpen(true)
  }

  async function uploadFotos(rid) {
    const urls=[]
    for(let i=0;i<obsFotoFiles.length;i++){
      const file=obsFotoFiles[i];if(!file){urls.push(null);continue}
      const caminhoObs = `${profile.id}/${rid}/obs_${i}.jpg`
      const {error}=await supabase.storage.from('relatorios').upload(caminhoObs,file,{upsert:true})
      esquecerUrl(caminhoObs) // upsert no mesmo caminho: sem isso o cache serve a foto antiga
      urls.push(error?null:`${profile.id}/${rid}/obs_${i}.jpg`)
    }
    if(urls.some(Boolean)) setStorageObsFotos(prev=>urls.map((u,i)=>u||prev[i]))
    return urls
  }
  async function uploadFotoMapa(rid){
    if(!fotoMapaFile) return null
    const path=`${profile.id}/${rid}/mapa.jpg`
    const {error}=await supabase.storage.from('relatorios').upload(path,fotoMapaFile,{upsert:true})
    esquecerUrl(path)
    if(error) return null
    // Guarda o caminho no storage: o arquivo local (fotoMapaFile) some se o app recarregar
    // (ex: reinstalar, sair de background por muito tempo). Com o path salvo, ainda dá pra
    // buscar a foto de volta pra compartilhar/gerar PDF depois.
    setStorageFotoMapa(path)
    return path
  }

  function getGPS(){
    if(!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(pos=>{
      setForm(f=>({...f,gps_lat:parseFloat(pos.coords.latitude.toFixed(6)),gps_lng:parseFloat(pos.coords.longitude.toFixed(6))}))
      showToast('✅ GPS capturado!')
    },()=>showToast('GPS: permissão negada'),{enableHighAccuracy:true,timeout:10000})
  }

  // Os voos da fila do aparelho por cima de uma lista do banco: a versão guardada é a mais nova,
  // e um voo que nunca subiu também aparece.
  function comVoosDoAparelho(lista){
    // Objeto, e não Map: `Map` aqui é o ícone do lucide-react importado lá em cima.
    const porId = Object.fromEntries(lista.map(r=>[r.id,r]))
    for (const v of listarVoosNaFila()) {
      if (!v.payload || v.payload.piloto_id!==profile.id) continue
      porId[v.id] = {...(porId[v.id]||{created_at:v.criado_em}), ...v.payload}
    }
    return Object.values(porId).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))
  }
  // Voo inteiro guardado no aparelho (lista de abertos ou histórico) — pra abrir sem sinal.
  function vooGuardado(id){
    return comVoosDoAparelho([...loadCache('orofly_cache_voos_abertos'), ...loadCache('orofly_cache_voos')]
      .filter(r=>r.piloto_id===profile.id)).find(r=>r.id===id) || null
  }

  async function loadFlights(){
    setLoadingFlights(true)
    try {
      const {data,error}=await comPrazo(supabase.from('relatorios').select('*').eq('piloto_id',profile.id).order('created_at',{ascending:false}).limit(30), 15000)
      if(error) throw error
      setFlights(comVoosDoAparelho(data||[])); saveCache('orofly_cache_voos',data||[])
    } catch {
      // Sem sinal: os últimos voos baixados neste aparelho (antes a lista ficava vazia)
      setFlights(comVoosDoAparelho(loadCache('orofly_cache_voos').filter(r=>r.piloto_id===profile.id)))
    } finally { setLoadingFlights(false) }
  }

  // Opções pro seletor de OS no Cadastro de Notas — pilotos veem só os próprios voos;
  // admin (via Modo Piloto) vê os voos de todos, já que geralmente é ele quem lança
  // nota em nome de terceiros (motorista, etc.)
  async function loadOsOpcoes(){
    try {
      let query = supabase.from('relatorios').select('id,ordem_servico,cliente,fazenda,piloto_nome,dt_inicio,created_at').not('ordem_servico','is',null).order('created_at',{ascending:false}).limit(50)
      if(!onSwitchMode) query = query.eq('piloto_id',profile.id)
      const {data} = await query
      setOsOpcoes(data||[])
    } catch {}
  }

  async function loadNotas(){
    setLoadingNotas(true)
    try {
      // 500, e não 30: a lista agora filtra por mês, e com só as 30 últimas o mês passado
      // de quem lança muito apareceria pela metade. São só as notas do próprio piloto.
      const {data,error}=await supabase.from('despesas').select('*').eq('piloto_id',profile.id).order('created_at',{ascending:false}).limit(500)
      // Sem sinal a busca volta com erro (o cliente não lança). Antes isso virava lista
      // vazia — "Nenhuma nota cadastrada ainda" — e parecia que as notas tinham sumido.
      if(!error) setMinhasNotas(data||[])
    } catch {} finally { setLoadingNotas(false) }
  }

  async function atualizarFila(){
    try {
      const minhas = (await listarFila()).filter(i=>i.piloto_id===profile?.id)
      filaTamanhoRef.current = minhas.length
      setFilaNotas(minhas)
    } catch { /* aparelho sem IndexedDB: segue sem fila */ }
  }

  // Manda pro banco o que ficou guardado sem sinal. Para na primeira falta de rede (não
  // adianta insistir nas outras); erro do banco marca só aquela nota, que para de ser
  // reenviada sozinha e aparece na lista com o motivo.
  async function sincronizarFila(){
    if(sincronizandoRef.current || !profile?.id || !navigator.onLine) return
    sincronizandoRef.current = true
    let enviadas = 0
    try {
      const itens = (await listarFila()).filter(i=>i.piloto_id===profile.id && !i.erro)
      for(const item of itens){
        try {
          const r = await comPrazo(enviarDespesa(item, supabase), 30000)
          if(r.foto_url) esquecerUrl(r.foto_url)
          await removerDaFila(item.id)
          enviadas++
          // Registra aqui, e não ao guardar: sem sinal o registro também não subiria. Leva
          // a hora em que o piloto lançou, pro log não mentir sobre quando foi.
          registrar('despesa_lancada', item.despesa.categoria, { meta:{ sem_sinal:true, lancada_em:item.criado_em } })
        } catch(e) {
          if(ehFalhaDeRede(e)) break
          await guardarNaFila({...item, erro: e?.message || String(e)})
        }
      }
    } catch { /* aparelho sem IndexedDB */ }
    finally {
      sincronizandoRef.current = false
      await atualizarFila()
      if(enviadas){
        showToast(enviadas===1 ? '✅ A nota guardada sem sinal subiu' : `✅ ${enviadas} notas guardadas sem sinal subiram`)
        loadNotas()
      }
    }
  }

  async function loadAgenda(){
    setLoadingAgenda(true)
    try {
      const {data,error}=await comPrazo(supabase.from('agendamentos').select('*').eq('piloto_id',profile.id).order('data_prevista',{ascending:true}), 15000)
      if(error) throw error
      setMinhaAgenda(data||[]); saveCache('orofly_cache_agenda',data||[])
    } catch {
      // Sem sinal: a última agenda baixada neste aparelho (antes ficava vazia)
      setMinhaAgenda(loadCache('orofly_cache_agenda').filter(a=>a.piloto_id===profile.id))
    } finally { setLoadingAgenda(false) }
  }

  function iniciarVooAgendado(a){
    if(!limpar()) return
    const produtosAgendados = a.produtos?.length ? a.produtos.map(p=>p.dose?`${p.produto} - ${p.dose}`:p.produto) : (a.produto?[a.produto]:[''])
    setForm(f=>({...f,cliente:a.cliente,fazenda:a.fazenda,produtos:produtosAgendados}))
    if(a.ordem_servico) setOsAtual(a.ordem_servico)
    setView('form')
  }

  function handleNotaFoto(f){
    if(!f) return
    const leitura = ++leituraNotaRef.current
    setNotaSefaz(null); soltarDadosDaFoto()
    // PDF não passa pelo editor de imagem (ele só sabe desenhar em foto) nem pelo leitor
    // de QR. Vai direto como anexo — é o formato em que o posto manda a nota por e-mail.
    if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name||'')) {
      setNotaQr(null); setNotaOcr(null)
      setNotaFotoFile(f)
      setNotaFotoPreview('pdf:' + (f.name || 'nota.pdf'))
      return
    }
    // Lê o QR do arquivo ORIGINAL, antes de reduzir pra 1280 px: o QR do cupom é pequeno
    // e cada pixel conta.
    setNotaQr(null); setNotaOcr(null); setNotaLendoQr(true)
    lerNotaFiscal(f)
      .catch(()=>null)
      .then(async r=>{
        if (leitura !== leituraNotaRef.current) return
        setNotaQr(r); setNotaLendoQr(false)
        // QR de emissor antigo (versão 1) já traz o valor.
        if (r?.valor) return
        // O QR atual traz a chave mas NUNCA o valor nem o dia. Com a chave, a SEFAZ dá os
        // dois oficiais — e a leitura do texto, que leva segundos e erra, nem precisa rodar.
        if (r?.ok && await confirmarNaSefaz(r.chave, r.textoBruto, leitura)) return
        // Sem QR (ou SEFAZ fora do alcance): busca no texto impresso logo em seguida, em
        // vez de esperar o piloto pedir.
        if (leitura === leituraNotaRef.current) lerTextoDaNota(f, leitura)
      })
    setNotaFotoOriginal(f)

    // A foto entra DIRETO, sem passar pelo editor: nota é comprovante, e abrir o editor
    // em toda foto era um passo a mais para quase ninguém. Quem quiser riscar ou recortar
    // tem o botão "Editar foto" embaixo da imagem.
    //
    // Mas comprimir continua obrigatório, e por isso não dá pra só guardar o arquivo cru:
    // era o EDITOR que reduzia pra 1280 px, e foto de 3–8 MB direto da câmera foi o que
    // estourou a cota de banda do Supabase em agosto de 2026.
    comprimirImagem(f).then(res => {
      if (!res || leitura !== leituraNotaRef.current) return
      setNotaFotoPreview(res.dataUrl)
      setNotaFotoFile(res.blob ? new File([res.blob], 'nota.jpg', {type:'image/jpeg'}) : f)
    })
  }

  // Leitura do texto impresso. Sempre da foto ORIGINAL: a versão guardada já passou pela
  // compressão de 1280 px, e nela cada letra do cupom fica com ~10 px — bem abaixo do que
  // o OCR precisa. Era por isso que o QR funcionava e o texto não.
  async function lerTextoDaNota(arquivo, leitura = leituraNotaRef.current){
    const alvo = arquivo || notaFotoOriginal || notaFotoFile
    if (!alvo) return
    setNotaOcrPct(0)
    try {
      const r = await lerNotaPorOcr(alvo, m=>{
        if (leitura===leituraNotaRef.current && m?.status==='recognizing text') setNotaOcrPct(Math.round((m.progress||0)*100))
      })
      if (leitura !== leituraNotaRef.current) return
      // A SEFAZ já confirmou esta nota enquanto o OCR rodava (o piloto recortou o QR no
      // editor, por exemplo): o valor oficial já está no campo, e o palpite não entra.
      if (sefazOkRef.current === leitura) { setNotaOcr(r); return }
      // Achou a chave impressa (QR ilegível): a SEFAZ vale mais que qualquer número lido
      // da foto. Só cai no valor lido se a SEFAZ não responder.
      if (r?.chave && await confirmarNaSefaz(r.chave, null, leitura)) { setNotaOcr(r); return }
      setNotaOcr(r)
      // Preenche na hora, em vez de esperar um "usar estes dados": o campo continua
      // editável e o piloto corrige se a leitura errou. Só escreve em campo vazio ou no
      // que o próprio app escreveu antes — valor que ele digitou vale mais que o lido.
      if (r?.ok) {
        // O "anterior" é lido aqui fora: a função passada ao setNotaForm roda mais tarde
        // (e duas vezes em desenvolvimento), e ler a ref lá dentro via o valor já trocado.
        const anterior = valorAutoRef.current, novo = r.valor>0 ? String(r.valor) : null
        if (novo) valorAutoRef.current = novo
        setNotaForm(f=>({...f,
          valor: (novo && (!f.valor || f.valor === anterior)) ? novo : f.valor,
          data: r.data || f.data,
          chave_acesso: r.chave || f.chave_acesso,
        }))
      }
    } catch { setNotaOcr(null) } finally { if (leitura === leituraNotaRef.current) setNotaOcrPct(null) }
  }

  // O que o app preencheu a partir de uma foto sai junto com ela: o valor (se o piloto não
  // mexeu) e a chave de acesso, que não tem campo pra digitar — sempre vem da foto. Sem
  // isso, trocar a foto errada pela certa deixava o valor e a chave da errada, e a chave de
  // outra nota dispara a trava de nota repetida.
  function soltarDadosDaFoto(){
    const anterior = valorAutoRef.current
    valorAutoRef.current = null
    setNotaForm(f=>({...f, chave_acesso:'', valor: (anterior && f.valor===anterior) ? '' : f.valor}))
  }

  // Pergunta à SEFAZ pela chave e, se ela responder, preenche valor e data com o que está
  // registrado na nota. Devolve true quando não é pra seguir lendo a foto: deu certo, ou a
  // foto já foi trocada (aí não mexe em nada).
  async function confirmarNaSefaz(chave, urlDoQr, leitura){
    setNotaSefaz({carregando:true})
    const s = await consultarSefaz(chave, urlDoQr)
    if (leitura !== leituraNotaRef.current) return true
    setNotaSefaz(s)
    if (!s.ok) return false
    sefazOkRef.current = leitura
    const anterior = valorAutoRef.current, novo = String(s.valor)
    valorAutoRef.current = novo
    setNotaForm(f=>({...f,
      // Troca o campo vazio e o palpite da leitura da foto; o que o piloto digitou fica.
      valor: (!f.valor || f.valor === anterior) ? novo : f.valor,
      data: s.data || f.data,
      chave_acesso: s.chave,
    }))
    return true
  }

  // Abre o editor com a foto que já está anexada — riscar algo ou recortar pra ajudar a
  // leitura do QR. Sai do caminho principal de propósito.
  function editarFotoNota(){
    const alvo = notaFotoOriginal
    if(!alvo) return
    const r=new FileReader()
    r.onload=ev=>{
      setAnnotatorTarget({
        src: ev.target.result,
        aplicar: (blob) => {
          const arquivo = new File([blob], 'nota.jpg', {type:'image/jpeg'})
          const leitor = new FileReader()
          leitor.onload = ev2 => setNotaFotoPreview(ev2.target.result)
          leitor.readAsDataURL(blob)
          setNotaFotoFile(arquivo)
          // SEGUNDA tentativa, agora no que saiu do editor. É o caso real: o piloto vê
          // "não achei QR", recorta a nota pra deixar o código grande — e nada acontece,
          // porque a leitura tinha rodado antes, na foto inteira. Agora o recorte vale.
          // Só repete se a primeira não achou; achando, não mexe no que já está na tela.
          // (Antes isto rodava DENTRO de um setNotaQr, que em desenvolvimento o React chama
          // duas vezes — e agora a leitura puxa uma consulta à SEFAZ junto.)
          if (notaQr?.ok) return
          const leitura = leituraNotaRef.current
          setNotaLendoQr(true)
          lerNotaFiscal(arquivo)
            .catch(() => null)
            .then(r => {
              if (leitura !== leituraNotaRef.current) return
              setNotaLendoQr(false)
              if (!r?.ok) return
              setNotaQr(r)
              // Com a chave agora legível, a SEFAZ dá o valor oficial — por cima do palpite
              // que a leitura do texto tenha deixado (o que o piloto digitou fica).
              if (!r.valor) confirmarNaSefaz(r.chave, r.textoBruto, leitura)
            })
        }
      })
    }
    r.readAsDataURL(alvo)
  }

  async function buscarPrevisao(lat,lon,local){
    setTempoLoading(true); setTempoErro(''); setTempoErroDebug(null); setTempoDias(null); setDiaSelecionado(null)
    // Chama nosso proxy (api/clima.js), que busca na Meteoblue com a chave guardada no
    // servidor e devolve os dados já no mesmo formato que o Open-Meteo usava antes.
    // apiUrl() resolve pro domínio de produção (orofly.vercel.app) quando roda no app
    // nativo (Capacitor) — o WebView do app carrega os assets de um esquema local
    // (capacitor://localhost), então um fetch relativo bateria nesse esquema local, que
    // não tem essa rota, e falharia mesmo com internet OK.
    const url = apiUrl(`/api/clima?lat=${lat}&lon=${lon}`)
    try {
      let data = null, guardadaEm = null
      try {
        const res = await comPrazo(fetch(url, { headers: await cabecalhoLogin() }), 20000)
        let textoResp = ''
        try { data = await res.json() } catch(eJson) { try { textoResp = await res.text() } catch {} }
        if(!res.ok) throw Object.assign(new Error(data?.error || `HTTP ${res.status}${res.statusText?' '+res.statusText:''}`), { status: res.status, url, respostaTexto: textoResp })
        try { localStorage.setItem('orofly_cache_previsao', JSON.stringify({lat,lon,local,data,em:Date.now()})) } catch {}
      } catch(eBusca) {
        // Sem sinal: a última previsão baixada, com a hora dela na tela (antes ficava em
        // "Buscando previsão do tempo..." pra sempre).
        let c = null
        try { c = JSON.parse(localStorage.getItem('orofly_cache_previsao')||'null') } catch {}
        if(!c?.data) throw eBusca
        data = c.data; lat = c.lat; lon = c.lon; local = c.local; guardadaEm = c.em
      }
      setTempoGuardadaEm(guardadaEm)
      const dias = (data.daily?.time||[]).map((dataStr,i)=>{
        // Pega temperatura/umidade por volta das 13h (janela típica de aplicação) pra estimar o Delta T do dia
        const idxHora = (data.hourly?.time||[]).findIndex(t=>t.startsWith(dataStr)&&t.endsWith('T13:00'))
        const tempMeioDia = idxHora>=0 ? data.hourly.temperature_2m[idxHora] : data.daily.temperature_2m_max[i]
        const umidMeioDia = idxHora>=0 ? data.hourly.relativehumidity_2m[idxHora] : null
        const deltaT = umidMeioDia!=null ? calcDeltaT(tempMeioDia,umidMeioDia) : null
        return {
          data: dataStr,
          tempMax: data.daily.temperature_2m_max[i], tempMin: data.daily.temperature_2m_min[i],
          umidade: umidMeioDia,
          chuvaProb: data.daily.precipitation_probability_max[i], chuvaMm: data.daily.precipitation_sum[i],
          ventoMax: data.daily.windspeed_10m_max[i], ventoRajadaMax: data.daily.windgusts_10m_max[i],
          ventoDir: data.daily.winddirection_10m_dominant?.[i] ?? null,
          deltaT, deltaTClass: deltaT!=null?classificarClimaParam('delta_t',deltaT.toFixed(1)):null,
        }
      })
      setTempoDias(dias); setTempoLocal(local); setTempoHorario(data.hourly||null)
      setTempoProvedor(data.provider_active||'')
      // Guarda as coordenadas de onde a previsão atual é (GPS, CEP, fazenda ou manual) —
      // o card do Radar de Chuva usa isso pra saber onde centralizar o mapa.
      setTempoLat(String(lat)); setTempoLng(String(lon))
    } catch(e){
      setTempoErro('Não foi possível buscar a previsão. Confira sua conexão e tente de novo.')
      // Detalhe técnico real do erro (status HTTP, mensagem, URL chamada) — fica escondido
      // atrás de "Detalhes técnicos" na tela, útil pra diagnosticar no APK sem precisar de
      // cabo/adb, já que o piloto pode simplesmente tirar print e mandar pro suporte.
      setTempoErroDebug({
        mensagem: e.message || String(e),
        status: e.status ?? null,
        url: e.url || url,
        respostaTexto: e.respostaTexto ? String(e.respostaTexto).slice(0,300) : null,
        nomeErro: e.name || null,
        plataforma: Capacitor.getPlatform(),
        online: typeof navigator!=='undefined' ? navigator.onLine : null,
        quando: new Date().toISOString(),
      })
    }
    finally { setTempoLoading(false) }
  }

  function buscarPorGPS(){
    if(!navigator.geolocation){
      setTempoErro('GPS não disponível neste dispositivo. Buscando pela localização padrão...')
      setTempoErroDebug({ mensagem: 'navigator.geolocation indisponível no WebView', plataforma: Capacitor.getPlatform(), quando: new Date().toISOString() })
      buscarPorPadrao()
      return
    }
    setTempoLoading(true); setTempoErro('')
    navigator.geolocation.getCurrentPosition(
      pos=>buscarPrevisao(pos.coords.latitude,pos.coords.longitude,'Sua localização (GPS)'),
      err=>{
        // Fallback automático: se o GPS falhar/for negado no WebView do app (bem comum em
        // Android — permissão de localização do sistema separada da do navegador), a tela
        // não fica travada esperando — já busca pela localização padrão (Ribeirão Preto),
        // e o piloto ainda pode digitar cidade/CEP se preferir outro lugar.
        setTempoErro('Não deu pra pegar o GPS. Mostrando previsão da região padrão — digite uma cidade ou CEP acima pra trocar.')
        setTempoErroDebug({
          mensagem: err.message || 'Erro de geolocalização',
          codigoGeo: err.code, // 1=PERMISSION_DENIED, 2=POSITION_UNAVAILABLE, 3=TIMEOUT
          plataforma: Capacitor.getPlatform(),
          quando: new Date().toISOString(),
        })
        buscarPorPadrao()
      },
      {enableHighAccuracy:true,timeout:10000}
    )
  }

  function buscarPorPadrao(){
    buscarPrevisao(-21.1775, -47.8103, 'Região Metropolitana de Ribeirão Preto - SP (padrão)')
  }

  // Busca unificada: aceita nome de cidade, CEP, "lat, lng" digitado ou colado, e até
  // um link do Google Maps colado direto (extrai as coordenadas do próprio link) — assim
  // o piloto não precisa entender qual campo usar, só cola/digita e pronto.
  async function buscarPorTexto(){
    const raw = tempoBusca.trim()
    if(!raw){ setTempoErro('Digite uma cidade, CEP ou coordenadas.'); return }
    setTempoLoading(true); setTempoErro('')
    try {
      const mapsMatch = raw.match(/[@=](-?\d{1,3}\.\d+),\s*(-?\d{1,3}\.\d+)/)
      if (mapsMatch) {
        const lat = parseFloat(mapsMatch[1]), lng = parseFloat(mapsMatch[2])
        await buscarPrevisao(lat, lng, `${lat.toFixed(4)}, ${lng.toFixed(4)}`)
        return
      }
      const coordMatch = raw.match(/^(-?\d{1,3}(?:[.,]\d+)?)\s*[,;]\s*(-?\d{1,3}(?:[.,]\d+)?)$/)
      if (coordMatch) {
        const lat = parseFloat(coordMatch[1].replace(',','.'))
        const lng = parseFloat(coordMatch[2].replace(',','.'))
        if (!isNaN(lat) && !isNaN(lng) && Math.abs(lat)<=90 && Math.abs(lng)<=180) {
          await buscarPrevisao(lat, lng, `${lat.toFixed(4)}, ${lng.toFixed(4)}`)
          return
        }
      }
      const cepDigits = raw.replace(/\D/g,'')
      if (/^\d{5}-?\d{3}$/.test(raw.replace(/\s/g,'')) && cepDigits.length===8) {
        const viaCep = await fetch(`https://viacep.com.br/ws/${cepDigits}/json/`).then(r=>r.json())
        if (!viaCep.erro) {
          const cidade = viaCep.localidade, uf = viaCep.uf
          const geo = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cidade)}&count=5&language=pt&format=json`).then(r=>r.json())
          const match = (geo.results||[]).find(r=>r.country_code==='BR') || (geo.results||[])[0]
          if (match) { await buscarPrevisao(match.latitude, match.longitude, `${cidade}, ${uf}`); return }
        }
      }
      // Nome de cidade: a API de geocoding lida bem com "Cidade, UF" (a vírgula ajuda o
      // matcher a separar cidade de estado) — só colapsa espaços duplicados/sobrando, sem
      // mexer na vírgula. Se a busca com o texto inteiro não achar nada, tenta de novo só
      // com a parte antes da primeira vírgula (só o nome da cidade).
      const nomeLimpo = raw.replace(/\s+/g, ' ').trim()
      const soNomeCidade = nomeLimpo.split(',')[0].trim()
      const candidatos = [...new Set([nomeLimpo, soNomeCidade].filter(Boolean))]
      let match = null
      for (const cand of candidatos) {
        const geo = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cand)}&count=5&language=pt&format=json`).then(r=>r.json())
        match = (geo.results||[]).find(r=>r.country_code==='BR') || (geo.results||[])[0]
        if (match) break
      }
      if (!match) throw new Error('Local não encontrado')
      await buscarPrevisao(match.latitude, match.longitude, `${match.name}${match.admin1?`, ${match.admin1}`:''}`)
    } catch(e){ setTempoLoading(false); setTempoErro('Não encontramos esse local. Tente o nome da cidade, CEP ou coordenadas.') }
  }

  async function salvarNota(){
    // Combustível com mais de um tipo: o valor de cada um tem que fechar com o da nota.
    let divisao = null
    if(notaForm.categoria==='Combustível'){
      const tipos = tiposDoCombustivel(notaForm.tipo_combustivel)
      if(tipos.length>1){
        divisao = conferirDivisao(tipos, notaForm.combustivel_valores, notaForm.valor)
        if(divisao.erro){ showToast(divisao.erro,'error'); return }
      }
    }
    const valorNota = divisao ? divisao.total : parseFloat(notaForm.valor)
    // A divisão só entra quando existe: nota comum segue sem a coluna nova.
    const comDivisao = divisao ? { combustivel_valores: divisao.valores } : {}
    const temDespesa = notaForm.categoria && valorNota>0
    const temViagem = notaForm.veiculo_id && notaForm.km_inicial!=='' && notaForm.km_final!==''
    if(!temDespesa && !temViagem){
      showToast('Preencha categoria+valor, ou selecione um veículo e informe o km inicial/final','error'); return
    }
    if(temViagem && parseFloat(notaForm.km_final) < parseFloat(notaForm.km_inicial)){
      showToast('O km final não pode ser menor que o km inicial','error'); return
    }
    setNotaSaving(true)
    try {
      if(temDespesa && !temViagem){
        // Despesa sozinha — o caso de hoje, com a aba Viagem desligada — vai pela fila, que
        // aguenta ficar sem sinal (ver lib/filaDespesas). Viagem com km continua precisando
        // de internet, pelo caminho de baixo.
        const osDigitada = notaForm.ordem_servico.trim()
        // Mantém a extensão real do arquivo: comprovante em PDF gravado como .jpg não abre
        // depois, e o contentType errado faz o navegador desenhar um quadrado quebrado.
        const ehPdf = !!notaFotoFile && (notaFotoFile.type === 'application/pdf' || /\.pdf$/i.test(notaFotoFile.name||''))
        const item = {
          id: crypto.randomUUID(), piloto_id: profile.id, criado_em: new Date().toISOString(),
          ordem_servico: osDigitada || null,
          foto: notaFotoFile || null, fotoExt: ehPdf ? 'pdf' : 'jpg',
          despesa: {
            piloto_id:profile.id, piloto_nome:profile.nome||profile.email,
            categoria:notaForm.categoria, valor:valorNota, data:notaForm.data,
            ordem_servico:osDigitada||null, observacao:notaForm.observacao||null,
            veiculo_id:notaForm.veiculo_id||null,
            forma_pagamento:notaForm.forma_pagamento||null,
            // Cartão só faz sentido quando o pagamento foi no cartão — guardar "Pix" com um
            // cartão preenchido atrapalharia a conferência contra a fatura.
            cartao:notaForm.forma_pagamento==='Cartão' ? (notaForm.cartao||null) : null,
            tipo_combustivel:notaForm.categoria==='Combustível' ? (notaForm.tipo_combustivel||null) : null,
            ...comDivisao,
            chave_acesso:notaForm.chave_acesso||null,
          },
        }
        // Com sinal, tenta mandar na hora (com prazo: sinal fraco no campo não pode deixar o
        // botão em "Salvando..." pra sempre). Sem sinal, ou se cair no meio, guarda.
        let enviada = null
        if(navigator.onLine){
          try { enviada = await comPrazo(enviarDespesa(item, supabase), 20000) }
          catch(e){ if(!ehFalhaDeRede(e)) throw e }
        }
        if(enviada){
          if(enviada.foto_url) esquecerUrl(enviada.foto_url)
          registrar('despesa_lancada', notaForm.categoria)
          showToast(enviada.relatorio_id?'✅ Registrado e vinculado ao voo!':'✅ Registrado!')
        } else {
          // Se nem guardar no aparelho der certo, o erro sobe pro catch e o formulário fica
          // como está — o piloto não perde o que digitou.
          await guardarNaFila(item)
          await atualizarFila()
          showToast('📥 Sem sinal: a nota ficou guardada no aparelho e sobe sozinha quando a internet voltar')
        }
      } else {
        let foto_url = null
        if(notaFotoFile){
          // Mantém a extensão real do arquivo: comprovante em PDF gravado como .jpg não
          // abre depois, e o contentType errado faz o navegador tentar desenhar o PDF
          // como imagem e mostrar um quadrado quebrado.
          const ehPdf = notaFotoFile.type === 'application/pdf' || /\.pdf$/i.test(notaFotoFile.name||'')
          const path = `despesas/${profile.id}/${Date.now()}.${ehPdf?'pdf':'jpg'}`
          const {error:upErr} = await supabase.storage.from('relatorios').upload(path,notaFotoFile,{upsert:true,contentType:notaFotoFile.type||undefined})
          esquecerUrl(path)
          if(!upErr) foto_url = path
        }
        let relatorio_id = null
        const osDigitada = notaForm.ordem_servico.trim()
        if(osDigitada){
          const {data:relMatch} = await supabase.from('relatorios').select('id').ilike('ordem_servico',osDigitada).maybeSingle()
          if(relMatch) relatorio_id = relMatch.id
        }

        // Só lança despesa se categoria+valor foram preenchidos — registrar viagem sem custo é válido
        if(temDespesa){
          const {error} = await supabase.from('despesas').insert({
            piloto_id:profile.id, piloto_nome:profile.nome||profile.email,
            categoria:notaForm.categoria, valor:valorNota, data:notaForm.data,
            ordem_servico:osDigitada||null, relatorio_id, observacao:notaForm.observacao||null, foto_url,
            veiculo_id:notaForm.veiculo_id||null,
            forma_pagamento:notaForm.forma_pagamento||null,
            // Cartão só faz sentido quando o pagamento foi no cartão — guardar "Pix" com um
            // cartão preenchido atrapalharia a conferência contra a fatura.
            cartao:notaForm.forma_pagamento==='Cartão' ? (notaForm.cartao||null) : null,
            tipo_combustivel:notaForm.categoria==='Combustível' ? (notaForm.tipo_combustivel||null) : null,
            ...comDivisao,
            chave_acesso:notaForm.chave_acesso||null,
          })
          if(error) throw error
        }

        // Se marcou veículo + km, registra a viagem e atualiza o km atual do carro
        if(temViagem){
          const kmIni = parseFloat(notaForm.km_inicial)
          const kmFim = parseFloat(notaForm.km_final)
          const {error:vErr} = await supabase.from('viagens').insert({
            veiculo_id: notaForm.veiculo_id, motorista: profile.nome||profile.email, data: notaForm.data,
            km_inicial: kmIni, km_final: kmFim,
            ordem_servico: osDigitada||null, relatorio_id, observacao: notaForm.observacao||'Registrado via Cadastro de Notas',
          })
          if(vErr) throw vErr
          await supabase.from('veiculos').update({km_atual: kmFim}).eq('id',notaForm.veiculo_id)
          setVeiculosDB(vs=>vs.map(v=>v.id===notaForm.veiculo_id?{...v,km_atual:kmFim}:v))

          // Despesas lançadas durante a viagem (gasolina, pedágio, almoço etc.) — uma por item
          for(const item of notaForm.itensViagem){
            const valorItem = parseFloat(item.valor)
            if(!(valorItem>0)) continue
            const {error:iErr} = await supabase.from('despesas').insert({
              piloto_id:profile.id, piloto_nome:profile.nome||profile.email,
              categoria:item.categoria, valor:valorItem, data:notaForm.data,
              ordem_servico:osDigitada||null, relatorio_id, observacao:'Lançado durante viagem', foto_url,
              veiculo_id:notaForm.veiculo_id,
              forma_pagamento:notaForm.forma_pagamento||null,
              cartao:notaForm.forma_pagamento==='Cartão' ? (notaForm.cartao||null) : null,
              tipo_combustivel:item.categoria==='Combustível' ? (item.tipo_combustivel||null) : null,
            })
            if(iErr) throw iErr
          }
        }

        // Uma nota pode gerar as duas coisas: a viagem em si e as despesas do caminho.
        if(temViagem) registrar('viagem_registrada',
          veiculosDB.find(v=>v.id===notaForm.veiculo_id)?.placa || null,
          { meta: { km: (parseFloat(notaForm.km_final)||0)-(parseFloat(notaForm.km_inicial)||0) } })
        if(temDespesa) registrar('despesa_lancada', notaForm.categoria || 'Vários itens da viagem')
        showToast(relatorio_id?'✅ Registrado e vinculado ao voo!':'✅ Registrado!')
      }
      setNotaForm({categoria:'',valor:'',data:hojeISO(),ordem_servico:'',observacao:'',veiculo_id:'',km_inicial:'',km_final:'',itensViagem:[],forma_pagamento:'',cartao:'',tipo_combustivel:'',combustivel_valores:{},chave_acesso:''})
      setOsModo('lista')
      setNotaFotoPreview(null); setNotaFotoFile(null); setNotaQr(null); setNotaOcr(null); setNotaSefaz(null)
      leituraNotaRef.current++
      loadNotas()
    } catch(e){ showToast('Erro: '+e.message,'error') } finally { setNotaSaving(false) }
  }

  function openFlight(rel){
    if(rel.id!==relId && !guardarVooAtualNaFila()) return
    // Voo que está na fila do aparelho: a versão guardada é mais nova que a do banco. Ele volta
    // a ser o voo atual, pendente — a sincronização normal sobe.
    const naFila = listarVoosNaFila().find(v=>v.id===rel.id && v.payload)
    if(naFila){
      rel = {...rel, ...naFila.payload}
      removerVooDaFila(rel.id); setVoosNaFila(listarVoosNaFila())
      lastExtraData.current = {status:naFila.payload.status}; setPendingSync(true)
    }
    relIdRef.current = rel.id
    // Liberado pelo gestor pra correção: o "início ajustado" segura o fim gravado do voo
    // (fimDoVoo) e desliga as leituras automáticas de clima — senão, aberto dias depois, o voo
    // ganharia o fim de agora e leituras de clima de dias que não voou.
    const corrigir = !!rel.correcao_liberada
    modoCorrecaoRef.current = corrigir; setModoCorrecao(corrigir)
    setForm(corrigir ? { ...initForm(rel), inicio_retroativo: true } : initForm(rel)); setRelId(rel.id); setOsAtual(rel.ordem_servico||null)
    // Bordadura salva > 0 só acontece quando o motivo escolhido foi "Bordadura" — reconstrói a
    // seleção pra o piloto reabrir o voo já vendo o motivo marcado, não em branco.
    const naoAplicDet = Array.isArray(rel.nao_aplicada_detalhe) ? rel.nao_aplicada_detalhe : []
    setMotivoNaoAplicada(parseFloat(rel.bordadura)>0 ? 'Bordadura' : (naoAplicDet[0]?.motivo||''))
    setMotivoNaoAplicadaPorTalhao({
      ...Object.fromEntries((rel.bordadura_detalhe||[]).filter(d=>parseFloat(d?.bordadura)>0).map(d=>[d.talhao,'Bordadura'])),
      ...Object.fromEntries(naoAplicDet.filter(d=>d?.talhao).map(d=>[d.talhao,d.motivo])),
    })
    const st = corrigir ? 'paused' : rel.status==='finalizado'?'finished':rel.status==='em_operacao'?'running':rel.status==='pausado'?'paused':rel.status==='pausado_dia'?'paused_day':'idle'
    setOpState(st)
    setObsFotos([null,null,null]); setObsFotoFiles([null,null,null])
    setFotoMapa(null); setFotoMapaFile(null)
    setStorageFotoMapa(rel.foto_mapa_url||null)
    setStorageObsFotos(rel.obs_fotos_urls||[null,null,null])
    registrar('voo_retomado', [rel.fazenda, rel.localizacao].filter(Boolean).join(' · '),
      { cliente: rel.cliente, meta: { status: rel.status, correcao: corrigir } })
    setView('form')
    setWizardStep(corrigir ? 1 : 4)
    showToast(corrigir ? '✏️ Voo liberado pra correção: ajuste o que precisar e finalize de novo' : st==='paused_day'?'🌙 Voo retomado do dia anterior!':'✏️ Voo carregado')
  }

  // Retomar um Finalizado Parcial abre o voo do DIA: um relatório novo, ligado ao parcial pelo
  // `continuacao_de`, só com o que for aplicado hoje (Rodolfo, 10/11/2026 — a Bracell quer a
  // produção por dia; o retomado somava tudo, e o relatório do 2º dia saía com o talhão
  // inteiro). O parcial fica como o relatório do dia dele. Saldo do talhão, baixa de estoque e
  // clima já são por relatório: o voo novo nasce com o saldo e desconta só o que ele fizer.
  function continuarParcial(){
    const anteriorId = relIdRef.current || relId
    if(!anteriorId) return
    const f0 = form
    const norm = s => (s||'').trim().toLowerCase().replace(/\s+/g,' ')
    const fz = fazendasDB.find(x=>norm(x.cliente)===norm(clienteVal) && norm(x.nome)===norm(f0.fazenda))
    const talhoesFaz = fz ? talhoesDB.filter(t=>t.fazenda_id===fz.id) : []
    const nomes = (f0.talhao||'').split(',').map(x=>x.trim()).filter(Boolean)
    // O parcial entra na conta mesmo que a lista do aparelho ainda não tenha ele.
    const lista = relatoriosFinalizadosOrg.some(r=>r.id===anteriorId) ? relatoriosFinalizadosOrg
      : [...relatoriosFinalizadosOrg, montarPayload({status:'pausado_dia'})]
    const saldos = {}
    let semCadastro = !nomes.length
    nomes.forEach(nome=>{
      const t = talhoesFaz.find(x=>x.nome===nome)
      const prog = fz && t ? progressoDoTalhao(fz,t,talhoesFaz,lista) : null
      if(!prog) { semCadastro = true; return }
      saldos[nome] = +Math.max(0,prog.falta).toFixed(2)
    })
    // Sem cadastro do talhão: o que faltava neste voo (escopo menos o percorrido).
    const abertos = semCadastro ? nomes : nomes.filter(n=>saldos[n]>0.05)
    const saldo = semCadastro ? Math.max(0,(parseFloat(f0.area_ha)||0)-(parseFloat(f0.area_feita)||0))
      : abertos.reduce((a,n)=>a+saldos[n],0)
    if(!abertos.length || saldo<=0.05){ showToast('Este talhão já está completo — não sobrou área pra hoje.','error'); return }
    if(!guardarVooAtualNaFila()) return
    const tamanho = abertos.reduce((a,n)=>a+(parseFloat(talhoesFaz.find(x=>x.nome===n)?.area_ha)||0),0)
    const nomesAbertos = abertos.join(', ')
    relIdRef.current=null
    try{localStorage.removeItem(LS_KEY)}catch{}
    setForm({...initForm(),
      cultura:f0.cultura, cliente:f0.cliente, clienteOutro:f0.clienteOutro, fazenda:f0.fazenda,
      produto:f0.produto, produtos:f0.produtos, tipo_servico:f0.tipo_servico, compartilhado:f0.compartilhado,
      drone:f0.drone, droneOutro:f0.droneOutro, tamanho_gota:f0.tamanho_gota,
      velocidade_drone:f0.velocidade_drone, altura:f0.altura,
      faixa_i:f0.faixa_i, faixa_f:f0.faixa_i, vazao_i:f0.vazao_i, vazao_f:f0.vazao_i,
      gps_lat:f0.gps_lat, gps_lng:f0.gps_lng,
      talhao:nomesAbertos, localizacao:nomesAbertos, area_ha:String(+saldo.toFixed(2)),
      area_talhao_total: tamanho>0 ? +tamanho.toFixed(2) : 0,
      saldoPorTalhao: Object.fromEntries(abertos.filter(n=>n in saldos).map(n=>[n,saldos[n]])),
      continuacao_de: anteriorId })
    marcarParcialContinuado(anteriorId)
    setOpState('idle');setRelId(null);setOsAtual(null);setSaveStatus(null);setPendingSync(false)
    modoCorrecaoRef.current=false; setModoCorrecao(false)
    setMotivoNaoAplicada('');setMotivoNaoAplicadaPorTalhao({})
    setObsFotos([null,null,null]);setObsFotoFiles([null,null,null])
    setFotoMapa(null);setFotoMapaFile(null)
    setStorageFotoMapa(null);setStorageObsFotos([null,null,null])
    setKmlFiles([])
    // Começa pelas condições: o clima de hoje é outro.
    setWizardStep(3)
    showToast(`🌅 Voo de hoje: ${fmtHa(saldo)} ha que faltam. Registre o clima e inicie.`)
  }
  // Parcial já continuado num voo do dia sai da lista de abertos. Guardado no aparelho também,
  // pra sumir na hora e sem sinal — o servidor confirma pelo `continuacao_de` do voo novo.
  function parciaisContinuados(){ try { return JSON.parse(localStorage.getItem('orofly_parciais_continuados')||'[]') } catch { return [] } }
  function marcarParcialContinuado(id){
    try { localStorage.setItem('orofly_parciais_continuados', JSON.stringify([...new Set([...parciaisContinuados(), id])].slice(-200))) } catch {}
    setFlightsAbertos(fs=>fs.filter(f=>f.id!==id))
  }

  // Todos os voos desse piloto ainda em aberto (rodando, pausado ou parcial) — consultado direto
  // no servidor porque pode ter mais de um (ex: um parcial esquecido de outro dia + um rodando agora),
  // e o estado local só sabe do último que passou por esse aparelho.
  async function carregarFlightsAbertos(){
    if(!profile?.id) return
    // O voo inteiro (e não só as colunas da lista): guardado no aparelho, ele abre sem sinal —
    // é o parcial de ontem que o piloto retoma no talhão, onde quase nunca tem sinal.
    const ABERTOS = ['em_operacao','pausado','pausado_dia']
    try {
      const {data,error} = await comPrazo(supabase.from('relatorios').select('*')
        .eq('piloto_id',profile.id).or(`status.in.(${ABERTOS.join(',')}),correcao_liberada.is.true`).order('created_at',{ascending:false}), 15000)
      if(error) throw error
      // Parcial que já tem voo do dia (continuacao_de) não está mais em aberto.
      const idsParciais = (data||[]).filter(r=>r.status==='pausado_dia').map(r=>r.id)
      let continuados = parciaisContinuados()
      if(idsParciais.length){
        const { data: filhos, error: e2 } = await supabase.from('relatorios').select('continuacao_de').in('continuacao_de', idsParciais)
        if(!e2) continuados = [...continuados, ...(filhos||[]).map(f=>f.continuacao_de)]
      }
      const abertos = (data||[]).filter(r=>r.correcao_liberada || !(r.status==='pausado_dia' && continuados.includes(r.id)))
      setFlightsAbertos(abertos); saveCache('orofly_cache_voos_abertos',abertos)
    } catch(e) {
      // Sem sinal: os abertos guardados, com o que mudou no aparelho por cima (um parcial
      // retomado e finalizado aqui já não está em aberto).
      const continuados = parciaisContinuados()
      setFlightsAbertos(comVoosDoAparelho(loadCache('orofly_cache_voos_abertos').filter(r=>r.piloto_id===profile.id))
        .filter(r=>r.correcao_liberada || ABERTOS.includes(r.id===relId ? statusAtual() : r.status))
        .filter(r=>r.correcao_liberada || !(r.status==='pausado_dia' && continuados.includes(r.id))))
    }
  }
  useEffect(()=>{ carregarFlightsAbertos() },[profile?.id,opState]) // eslint-disable-line

  // Puxar-para-atualizar na Home — evita ter que sair/entrar no app pra ver dados
  // recém-salvos (ex: acabou de finalizar um voo de teste e quer ver o resumo atualizar).
  const ptrContainerRef = useRef(null)
  const ptrStartY = useRef(null)
  const ptrDistRef = useRef(0)
  const [ptrPull,setPtrPull] = useState(0)
  const [ptrRefreshing,setPtrRefreshing] = useState(false)
  const handlePullRefresh = useCallback(async () => {
    const tasks = [loadFlights(), carregarFlightsAbertos()]
    if (tempoLat && tempoLng) tasks.push(buscarPrevisao(tempoLat, tempoLng, tempoLocal||'Sua localização (GPS)'))
    await Promise.all(tasks)
  }, [tempoLat, tempoLng, tempoLocal]) // eslint-disable-line
  useEffect(() => {
    const el = ptrContainerRef.current
    if (!el) return
    function onTouchStart(e){
      if (ptrRefreshing || window.scrollY>0) { ptrStartY.current=null; return }
      ptrStartY.current = e.touches[0].clientY
    }
    function onTouchMove(e){
      if (ptrStartY.current==null) return
      const dy = e.touches[0].clientY - ptrStartY.current
      if (dy>0 && window.scrollY<=0) {
        e.preventDefault()
        const capped = Math.min(dy*0.5, 80)
        ptrDistRef.current = capped
        setPtrPull(capped)
      } else if (dy<=0) {
        ptrStartY.current=null; ptrDistRef.current=0; setPtrPull(0)
      }
    }
    async function onTouchEnd(){
      if (ptrStartY.current==null) return
      ptrStartY.current=null
      if (ptrDistRef.current>55) {
        setPtrRefreshing(true); setPtrPull(55)
        try { await handlePullRefresh() } finally { setPtrRefreshing(false); setPtrPull(0); ptrDistRef.current=0 }
      } else { setPtrPull(0); ptrDistRef.current=0 }
    }
    el.addEventListener('touchstart', onTouchStart, {passive:true})
    el.addEventListener('touchmove', onTouchMove, {passive:false})
    el.addEventListener('touchend', onTouchEnd, {passive:true})
    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
    }
  }, [handlePullRefresh, ptrRefreshing, view])

  async function abrirVooAberto(id){
    if(id===relId){ setContinuarModalOpen(false); setView('form'); setWizardStep(4); return }
    if(!id){ showToast('Voo sem identificador — não consegui abrir.','error'); return }
    try {
      // O cliente do Supabase NÃO lança exceção em erro de query: retorna {data:null,error}.
      // Sem ler o `error` aqui, qualquer falha (RLS, rede, linha apagada) virava clique morto —
      // nada acontecia na tela e o piloto ficava clicando sem entender. Agora sempre há resposta.
      showToast('⏳ Abrindo voo...')
      let data=null, error=null
      try { ({data,error} = await comPrazo(supabase.from('relatorios').select('*').eq('id',id).maybeSingle(), 15000)) } catch(e) { error=e }
      if(error && !ehFalhaDeRede(error)){ showToast('Não consegui abrir o voo: '+error.message,'error'); return }
      // Sem sinal: abre a cópia guardada no aparelho.
      const local = error ? vooGuardado(id) : null
      const voo = data || local
      if(!voo){ showToast(error ? '📴 Sem sinal, e esse voo não está guardado no aparelho.' : 'Voo não encontrado — pode ter sido excluído.','error'); return }
      setContinuarModalOpen(false); openFlight(voo)
      if(local) showToast('📴 Sem sinal — voo aberto da cópia guardada no aparelho')
    } catch(e){ showToast('Erro ao abrir voo: '+(e?.message||e),'error') }
  }

  async function deletarRascunho(rel) {
    try {
      const { error } = await supabase.from('relatorios').delete().eq('id', rel.id)
      if (error) throw error
      setFlights(fs=>fs.filter(f=>f.id!==rel.id))
      removerVooDaFila(rel.id); setVoosNaFila(listarVoosNaFila())
      if (relId===rel.id) limpar(true,{descartar:true})
      showToast('🗑️ Rascunho excluído')
    } catch(e) { showToast('Erro ao excluir: '+e.message,'error') }
  }

  async function deletarTodosRascunhos() {
    const ids = flights.filter(f=>f.status==='rascunho').map(f=>f.id)
    if(ids.length===0) return
    try {
      const { error } = await supabase.from('relatorios').delete().in('id', ids)
      if (error) throw error
      setFlights(fs=>fs.filter(f=>!ids.includes(f.id)))
      ids.forEach(id=>removerVooDaFila(id)); setVoosNaFila(listarVoosNaFila())
      if (ids.includes(relId)) limpar(true,{descartar:true})
      showToast(`🗑️ ${ids.length} rascunho(s) excluído(s)`)
    } catch(e) { showToast('Erro ao excluir: '+e.message,'error') }
  }

  // Voos marcados como teste, em qualquer status (rascunho/parcial/finalizado) — não conta
  // pra produção, então dá pra limpar tudo de uma vez sem afetar dados reais.
  async function deletarTodosTestes() {
    const ids = flights.filter(f=>f.teste).map(f=>f.id)
    if(ids.length===0) return
    try {
      const { error } = await supabase.from('relatorios').delete().in('id', ids)
      if (error) throw error
      setFlights(fs=>fs.filter(f=>!ids.includes(f.id)))
      ids.forEach(id=>removerVooDaFila(id)); setVoosNaFila(listarVoosNaFila())
      if (ids.includes(relId)) limpar(true,{descartar:true})
      showToast(`🧪 ${ids.length} voo(s) de teste excluído(s)`)
    } catch(e) { showToast('Erro ao excluir: '+e.message,'error') }
  }

  async function handleContinuarVoo(){
    // Sempre abre a lista na hora, mesmo com 1 voo só ou nenhum — nada de auto-navegar
    // por trás, pra ficar previsível: clicou, aparece a pergunta "qual voo?".
    setContinuarLoading(true)
    setContinuarModalOpen(true)
    await carregarFlightsAbertos()
    setContinuarLoading(false)
  }

  function tentarSair(){
    if(opState==='running'||opState==='paused') setExitConfirm(true)
    else setConfirmDialog({message:'Sair da sua conta?', onConfirm:signOut})
  }

  // Precisa ficar disponível em toda tela que tem botão "Sair" (não só no wizard) — antes só
  // existia lá, então clicar Sair na Home/Relatórios/Notas/Tempo/Agenda com voo em andamento
  // não fazia nada visível (o aviso simplesmente não tinha onde renderizar).
  const ExitConfirmModal = () => !exitConfirm ? null : (
    <div style={s.modalOverlay} onClick={()=>setExitConfirm(false)}>
      <div style={{...s.modal,paddingBottom:base(32)}} onClick={e=>e.stopPropagation()}>
        <div style={s.modalTitle}>⚠️ Operação em andamento</div>
        <p style={{fontSize:14,color:theme.textMuted,marginBottom:20,lineHeight:1.6}}>Você tem uma operação em andamento. Os dados estão salvos. Deseja sair?</p>
        <div style={{display:'flex',gap:10}}>
          <button style={{...s.shareBtn,background:theme.bg,color:theme.textMuted,flex:1}} onClick={()=>setExitConfirm(false)}>Cancelar</button>
          <button style={{...s.shareBtn,background:theme.dangerText,flex:1}} onClick={()=>{setExitConfirm(false);signOut()}}>Sair</button>
        </div>
      </div>
    </div>
  )

  // Substitui window.confirm — dentro do preview embutido (iframe) o confirm() nativo é
  // bloqueado silenciosamente e retorna false sem o usuário ver nada, fazendo o botão
  // parecer quebrado. Esse modal funciona em qualquer contexto (preview, app, navegador).
  const ConfirmDialogModal = () => !confirmDialog ? null : (
    <div style={s.modalOverlay} onClick={()=>setConfirmDialog(null)}>
      <div style={{...s.modal,paddingBottom:base(32)}} onClick={e=>e.stopPropagation()}>
        <div style={s.modalTitle}>⚠️ Confirmar</div>
        <p style={{fontSize:14,color:theme.textMuted,marginBottom:20,lineHeight:1.6}}>{confirmDialog.message}</p>
        <div style={{display:'flex',gap:10}}>
          <button style={{...s.shareBtn,background:theme.bg,color:theme.textMuted,flex:1}} onClick={()=>setConfirmDialog(null)}>Cancelar</button>
          <button style={{...s.shareBtn,background:theme.dangerText,flex:1}} onClick={()=>{const fn=confirmDialog.onConfirm;setConfirmDialog(null);fn()}}>Confirmar</button>
        </div>
      </div>
    </div>
  )

  // Sai do fluxo de voo pra Home — salva o progresso primeiro se já tem algo preenchido,
  // pra não perder dados do piloto (diferente de "Limpar"/"Novo Voo", que descartam).
  async function sairDoFluxoVoo(){
    if(form.cliente || form.fazenda || opState!=='idle') await saveToSupabase({status:statusAtual()})
    setView('home')
  }

  // Botão de saída rápida do fluxo, disponível nos 5 passos ao lado dos demais — salva o
  // progresso (sairDoFluxoVoo) antes de voltar pra Home, então nunca perde dado preenchido.
  const HomeExitBtn = () => (
    <button type="button" style={{...sw.btnG,background:theme.bg,color:theme.textMuted,flex:'0 0 42px',padding:'11px 4px',fontSize:16}} onClick={sairDoFluxoVoo}>🏠</button>
  )

  // `descartar`: o voo foi excluído — não vai pra fila, e as fotos guardadas saem do aparelho.
  function limpar(silent=false,{descartar=false}={}){
    if(descartar) apagarFotosDoVoo(relId)
    else if(!guardarVooAtualNaFila()) return
    else if(opState==='idle') apagarFotosDoVoo(relId) // rascunho que nem começou
    relIdRef.current=null
    try{localStorage.removeItem(LS_KEY)}catch{}
    setForm({...initForm(), velocidade_drone:wizardDefaults.velocidadeDrone, altura:wizardDefaults.altura, faixa_i:wizardDefaults.faixa, faixa_f:wizardDefaults.faixa})
    setOpState('idle');setRelId(null);setOsAtual(null);setSaveStatus(null);setPendingSync(false)
    modoCorrecaoRef.current=false; setModoCorrecao(false)
    setMotivoNaoAplicada('');setMotivoNaoAplicadaPorTalhao({})
    setObsFotos([null,null,null]);setObsFotoFiles([null,null,null])
    setFotoMapa(null);setFotoMapaFile(null)
    setStorageFotoMapa(null);setStorageObsFotos([null,null,null])
    setKmlFiles([])
    setWizardStep(1)
    if(!silent) showToast('🗑️ Formulário limpo')
    return true
  }

  const opLabel={idle:'Nova operação',running:'🟢 Em operação',paused:'🟡 Pausado',paused_day:'🌙 Finalizado Parcial',finished:'🔴 Finalizado'}[opState]
  // Status correto para salvar sem rebaixar voo finalizado para rascunho
  const statusAtual = () => opState==='finished'?'finalizado':opState==='running'?'em_operacao':opState==='paused'?'pausado':opState==='paused_day'?'pausado_dia':'rascunho'

  const vooAtualPendente = pendingSync && !!relId && (opState==='finished'||opState==='paused_day')

  // O voo como está no aparelho, no formato da linha do banco — pro PDF e o formulário Nardini
  // saírem sem sinal.
  const relDoAparelho = (extra) => ({ ...montarPayload(extra), created_at:new Date().toISOString(),
    obs_fotos_urls:storageObsFotos, foto_mapa_url:storageFotoMapa })

  // VIEW VOOS ANTERIORES
  // Labels e ícones dos steps
  const STEPS = [
    {n:1, label:'Identificação'},
    {n:2, label:'Aplicação'},
    {n:3, label:'Condições'},
    {n:4, label:'Ação'},
    {n:5, label:'Relatório'},
  ]

  const sw = {
    wrap:{maxWidth:480,margin:'0 auto',minHeight:'100vh',display:'flex',flexDirection:'column',background:theme.card,fontFamily:"'Poppins',sans-serif"},
    header:{background:'linear-gradient(135deg,#00A86B 0%,#00875A 100%)',paddingTop:topo(14)},
    logoRow:{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:12,padding:'0 18px'},
    logoTxt:{fontFamily:"'Poppins',sans-serif",fontSize:19,fontWeight:700,color:'#fff',display:'flex',alignItems:'center',gap:8},
    stepsWrap:{padding:'0 18px 14px'},
    stepsRow:{display:'flex',alignItems:'center'},
    stepCirc:{width:28,height:28,borderRadius:'50%',display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:700,flexShrink:0,transition:'all .2s'},
    stepDone:{background:theme.card,color:'#00A86B'},
    stepActive:{background:'#ffb020',color:'#3a2a00',boxShadow:'0 0 0 5px rgba(255,176,32,0.28)',transform:'scale(1.08)'},
    stepNext:{background:'rgba(255,255,255,0.2)',color:'rgba(255,255,255,0.65)'},
    stepLine:{flex:1,height:2,background:'rgba(255,255,255,0.25)'},
    stepLineDone:{flex:1,height:2,background:theme.card},
    stepLabelRow:{display:'flex',justifyContent:'space-between',marginTop:4},
    stepLbl:{fontSize:9,color:'rgba(255,255,255,0.6)',flex:1,textAlign:'center'},
    stepLblActive:{fontSize:9,color:'#fff',flex:1,textAlign:'center',fontWeight:700},
    body:{flex:1,overflowY:'auto',padding:'20px 18px 8px'},
    pageTitle:{fontSize:20,fontWeight:700,color:theme.text,marginBottom:4,fontFamily:"'Poppins',sans-serif"},
    pageSub:{fontSize:12,color:theme.textFaint2,marginBottom:20},
    fw:{marginBottom:14},
    fl:{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:5,display:'block',fontFamily:"'Poppins',sans-serif"},
    fi:{width:'100%',border:'1px solid #e0ece5',borderRadius:10,padding:'12px 14px',fontSize:14,color:theme.text,outline:'none',background:theme.card,boxSizing:'border-box',fontFamily:"'Poppins',sans-serif"},
    fs:{width:'100%',border:'1px solid #e0ece5',borderRadius:10,padding:'12px 14px',fontSize:14,color:theme.text,outline:'none',background:theme.card,boxSizing:'border-box',fontFamily:"'Poppins',sans-serif",appearance:'none'},
    btnBar:{padding:'10px 18px 20px',background:theme.card,borderTop:'1px solid #f0f0f0',boxSizing:'border-box'},
    btnG:{width:'100%',background:'#00A86B',color:'#fff',border:'none',borderRadius:100,padding:'11px',fontSize:13,fontWeight:700,cursor:'pointer',fontFamily:"'Poppins',sans-serif",display:'flex',alignItems:'center',justifyContent:'center',gap:8,boxShadow:'0 6px 18px rgba(14,159,110,0.35)'},
    timerWrap:{display:'flex',flexDirection:'column',alignItems:'center',padding:'16px 0 10px'},
    statusBadge:(st)=>({display:'inline-flex',alignItems:'center',gap:6,padding:'6px 14px',borderRadius:20,fontSize:12,fontWeight:600,background:st==='running'?theme.successBg:st==='paused'?theme.warningBg:'#f5f5f5',color:st==='running'?'#00A86B':st==='paused'?theme.warningText:'#888'}),
  }

  const WHeader = () => (
    <div style={sw.header}>
      <div style={sw.logoRow}>
        <div style={sw.logoTxt}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
          Orofly
        </div>
        <div style={{display:'flex',gap:6}}>
          {onSwitchMode&&<button style={{background:'#ffb020',border:'none',color:theme.text,borderRadius:16,padding:'5px 10px',fontSize:12,cursor:'pointer',fontWeight:600}} onClick={onSwitchMode}>⚙️</button>}
          <button style={{background:'rgba(255,255,255,0.15)',border:'none',color:'#fff',borderRadius:16,padding:'5px 10px',fontSize:12,cursor:'pointer'}} onClick={()=>setView('home')}>🏠</button>
          <button style={{background:'rgba(255,255,255,0.15)',border:'none',color:'#fff',borderRadius:16,padding:'5px 10px',fontSize:12,cursor:'pointer'}} onClick={()=>{loadFlights();setView('flights')}}>📋</button>
          <button style={{background:'rgba(255,255,255,0.15)',border:'none',color:'#fff',borderRadius:16,padding:'5px 10px',fontSize:12,cursor:'pointer'}} onClick={tentarSair}>Sair</button>
        </div>
      </div>
      {osAtual&&(
        <div style={{padding:'0 18px 10px',display:'flex',alignItems:'center',gap:6}}>
          <span style={{background:'rgba(255,255,255,0.16)',color:'#fff',fontFamily:'ui-monospace,monospace',fontSize:11,fontWeight:600,padding:'3px 10px',borderRadius:20}}>📋 OS {osAtual}</span>
        </div>
      )}
      {pendingSync&&(
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,background:'#5a3d0a',padding:'6px 12px',fontSize:11,color:'#ffb020'}}>
          <span>📴 Sem sincronizar — será enviado automaticamente com sinal</span>
          <button style={{background:'rgba(255,255,255,0.15)',border:'none',color:'#ffb020',borderRadius:14,padding:'3px 9px',fontSize:11,cursor:'pointer',whiteSpace:'nowrap'}}
            onClick={()=>saveToSupabase(lastExtraData.current||{},false)}>🔄 Tentar agora</button>
        </div>
      )}
      <div style={sw.stepsWrap}>
        <div style={sw.stepsRow}>
          {STEPS.map((st,i)=>(
            <React.Fragment key={i}>
              {i>0&&<div style={wizardStep>i?sw.stepLineDone:sw.stepLine}/>}
              <div
                style={{...sw.stepCirc,...(wizardStep>st.n?sw.stepDone:wizardStep===st.n?sw.stepActive:sw.stepNext),cursor:'pointer'}}
                onClick={()=>setWizardStep(st.n)}>
                {wizardStep>st.n?'✓':st.n}
              </div>
            </React.Fragment>
          ))}
        </div>
        <div style={sw.stepLabelRow}>
          {STEPS.map((st,i)=>(
            <span key={i} style={{...wizardStep===st.n?sw.stepLblActive:sw.stepLbl,cursor:'pointer'}} onClick={()=>setWizardStep(st.n)}>{st.label}</span>
          ))}
        </div>
      </div>
    </div>
  )

  // "Qual voo continuar?" — usado na Home (aba Voos com voo em aberto) e no formulário. Antes
  // só existia na tela do formulário: na Home, tocar em Voos com voo em aberto não mostrava nada.
  const ModalContinuarVoo = () => !continuarModalOpen ? null : (
      <div style={s.modalOverlay} onClick={()=>setContinuarModalOpen(false)}>
        <div style={s.modal} onClick={e=>e.stopPropagation()}>
          <div style={s.modalTitle}>Qual voo continuar? <button style={s.modalClose} onClick={()=>setContinuarModalOpen(false)}>✕</button></div>
          {continuarLoading ? (
            <p style={{fontSize:13,color:theme.textFaint2,textAlign:'center',padding:'20px 0'}}>⏳ Buscando voos em aberto...</p>
          ) : flightsAbertos.length===0 ? (
            <p style={{fontSize:13,color:theme.textFaint2,textAlign:'center',padding:'20px 0'}}>Nenhum voo em aberto no momento.</p>
          ) : (
            <>
              <p style={{fontSize:13,color:theme.textMuted,marginBottom:14,lineHeight:1.5}}>Você tem {flightsAbertos.length} voo{flightsAbertos.length>1?'s':''} em aberto.</p>
              {flightsAbertos.map(rel=>(
                <div key={rel.id} onClick={()=>abrirVooAberto(rel.id)} style={{background:'#f7fbf8',borderRadius:14,padding:'12px 14px',marginBottom:8,cursor:'pointer',border:'1px solid #e8eee8'}}>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                    <div style={{fontSize:14,fontWeight:700,color:theme.text}}>{rel.cliente||'—'} — {rel.fazenda||'—'}</div>
                    {rel.correcao_liberada
                      ? <span style={{fontSize:10,fontWeight:700,color:'#1D4ED8',background:'#EFF6FF',borderRadius:20,padding:'3px 9px',whiteSpace:'nowrap',marginLeft:8}}>✏️ Corrigir</span>
                      : <span style={{fontSize:10,fontWeight:700,color:'#00A86B',background:theme.successBg,borderRadius:20,padding:'3px 9px',whiteSpace:'nowrap',marginLeft:8}}>{STATUS_LABEL[rel.status]||rel.status}</span>}
                  </div>
                  {rel.correcao_liberada&&<div style={{fontSize:11.5,color:'#1D4ED8',marginTop:3,fontWeight:600}}>O gestor liberou pra você corrigir{rel.correcao_liberada_por?` (${rel.correcao_liberada_por})`:''}</div>}
                  {rel.localizacao&&<div style={{fontSize:12,color:theme.textFaint2,marginTop:2}}>Talhão {rel.localizacao}</div>}
                  <div style={{fontSize:11,color:theme.textFaint2,marginTop:2}}>{new Date(rel.dt_inicio||rel.created_at).toLocaleDateString('pt-BR')}</div>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
  )

  const BottomNav = () => {
    const temVooAberto = flightsAbertos.length>0
    return (
    <div style={{position:'fixed',left:0,right:0,bottom:0,maxWidth:480,margin:'0 auto',background:theme.card,borderTop:`1px solid ${theme.cardBorder}`,padding:'10px 10px calc(env(safe-area-inset-bottom,0px) + 10px)',display:'flex',justifyContent:'space-around',zIndex:50,boxShadow:'0 -8px 24px rgba(11,18,16,0.06)'}}>
      <div onClick={()=>setView('home')} style={{display:'flex',flexDirection:'column',alignItems:'center',gap:3,cursor:'pointer',color:view==='home'?'#00A86B':'#a9beb1',minWidth:52}}>
        <PhHouse size={22} weight={view==='home'?'fill':'regular'}/>
        <span style={{fontSize:10,fontWeight:700}}>Início</span>
      </div>
      <div onClick={temVooAberto?handleContinuarVoo:()=>{loadFlights();setView('flights')}} style={{display:'flex',flexDirection:'column',alignItems:'center',gap:3,cursor:'pointer',color:view==='flights'?'#00A86B':'#a9beb1',minWidth:52,position:'relative'}}>
        <PhDrone size={22} weight={view==='flights'?'fill':'regular'}/>
        <span style={{fontSize:10,fontWeight:700}}>Voos</span>
        {temVooAberto&&<span style={{position:'absolute',top:-3,right:10,width:8,height:8,borderRadius:'50%',background:'#00A86B',border:'2px solid #fff'}}/>}
      </div>
      <div onClick={()=>{loadNotas();setView('gestao')}} style={{display:'flex',flexDirection:'column',alignItems:'center',gap:3,cursor:'pointer',color:view==='gestao'?'#00A86B':'#a9beb1',minWidth:52}}>
        <PhGear size={22} weight={view==='gestao'?'fill':'regular'}/>
        <span style={{fontSize:10,fontWeight:700}}>Gestão</span>
      </div>
      <div onClick={()=>{loadAgenda();setView('agenda')}} style={{display:'flex',flexDirection:'column',alignItems:'center',gap:3,cursor:'pointer',color:view==='agenda'?'#00A86B':'#a9beb1',minWidth:52,position:'relative'}}>
        <PhCalendarBlank size={22} weight={view==='agenda'?'fill':'regular'}/>
        <span style={{fontSize:10,fontWeight:700}}>Agenda</span>
        {minhaAgenda.filter(a=>a.status==='pendente').length>0&&<span style={{position:'absolute',top:-3,right:8,background:theme.dangerText,color:'#fff',fontSize:9,fontWeight:700,borderRadius:20,minWidth:14,height:14,display:'flex',alignItems:'center',justifyContent:'center',padding:'0 3px',border:'2px solid #fff'}}>{minhaAgenda.filter(a=>a.status==='pendente').length}</span>}
      </div>
    </div>
  )}

  if(view==='home') {
    const draftAtivo = opState!=='idle' && opState!=='finished'
    const hoje = new Date()
    const mesmoDia = d => d && new Date(d).toDateString()===hoje.toDateString()
    const finalizados = flights.filter(r=>r.status==='finalizado')
    // Resumo usa janela de 7 dias (não só "hoje") — um único dia quase sempre fica vazio,
    // já que o piloto não voa todo santo dia na mesma fazenda.
    const inicio7d = new Date(hoje); inicio7d.setDate(inicio7d.getDate()-6); inicio7d.setHours(0,0,0,0)
    const voos7d = finalizados.filter(r=>{ const d=new Date(r.dt_inicio||r.created_at); return d>=inicio7d })
    const area7d = voos7d.reduce((a,r)=>a+areaLiquida(r),0)
    const talhoes7d = new Set(voos7d.flatMap(r=>(r.localizacao||'').split(',').map(s=>s.trim()).filter(Boolean))).size
    const primeiroNome = (profile?.nome||'').split(' ')[0] || 'Piloto'
    const iniciais = (profile?.nome||'P').split(' ').slice(0,2).map(w=>w[0]).join('').toUpperCase()
    const minutos7d = voos7d.reduce((a,r)=>{ if(!r.dt_inicio||!r.dt_fim) return a; return a+Math.max(0,Math.round((new Date(r.dt_fim)-new Date(r.dt_inicio))/60000)) },0)
    const horas7d = minutos7d/60
    const horaAtual = hoje.getHours()
    const saudacao = horaAtual<12 ? 'Bom dia' : horaAtual<18 ? 'Boa tarde' : 'Boa noite'
    const condDia = tempoDias?.[0]
    // O card mostra a condição de AGORA, não a pior hora do dia inteiro — usando
    // precipitation_probability_max (que é o pico do dia, geralmente de madrugada) o
    // card acusava "chuvoso" com céu limpo só porque ia chover às 4h da manhã.
    const pad2 = n => String(n).padStart(2,'0')
    const horaKeyAgora = `${hoje.getFullYear()}-${pad2(hoje.getMonth()+1)}-${pad2(hoje.getDate())}T${pad2(hoje.getHours())}:00`
    const idxAgora = tempoHorario?.time ? tempoHorario.time.indexOf(horaKeyAgora) : -1
    const chuvaAgora = idxAgora>=0 && tempoHorario.precipitation_probability?.[idxAgora]!=null ? tempoHorario.precipitation_probability[idxAgora] : condDia?.chuvaProb
    const ventoAgora = idxAgora>=0 && tempoHorario.windspeed_10m?.[idxAgora]!=null ? tempoHorario.windspeed_10m[idxAgora] : condDia?.ventoMax

    // Assistente da Home — visual/demonstrativo por enquanto: respostas fixas geradas a
    // partir de dados reais que o app já tem (clima, agenda, resumo de voos), não é um LLM
    // de verdade ainda. A ideia é mostrar o caminho antes de plugar uma IA de fato.
    const AI_CHIPS = ['🌦️ Previsão de hoje','📊 Meu resumo da semana','📅 Próximo voo agendado','💡 Vale a pena voar agora?']
    function gerarRespostaAi(pergunta) {
      const q = pergunta.toLowerCase()
      if(q.includes('previs')||q.includes('clima')||q.includes('tempo')||q.includes('chuva')||q.includes('vento')||q.includes('temperatura')||q.includes('temp')||q.includes('grau')||q.includes('calor')||q.includes('frio')){
        if(!condDia) return 'Ainda não consegui carregar a previsão — dá uma olhada na aba Clima 🌦️'
        return `Hoje em ${tempoLocal||'sua região'}: ${Math.round(condDia.tempMax)}°/${Math.round(condDia.tempMin)}°C, ${Math.round(chuvaAgora||0)}% de chance de chuva e vento de ${Math.round(ventoAgora||0)} km/h agora. ${(chuvaAgora||0)>=60?'Chuva forte no radar — cuidado.':(ventoAgora||0)>=15?'Vento um pouco alto, fica de olho.':'Condição favorável pra aplicação! ✅'}`
      }
      if(q.includes('resumo')||q.includes('semana')||q.includes('área')||q.includes('area')||q.includes('produtividade')){
        return `Nos últimos 7 dias você fez ${voos7d.length} voo${voos7d.length===1?'':'s'}, cobrindo ${area7d.toFixed(1)} ha em ${talhoes7d} talhõe${talhoes7d===1?'':'s'}${horas7d>0?`, com ${horas7d.toFixed(1)}h de operação`:''}. ${voos7d.length===0?'Bora começar a semana! 🚁':'Mandou bem! 💪'}`
      }
      if(q.includes('voo')||q.includes('agenda')||q.includes('próximo')||q.includes('proximo')){
        const proximo = minhaAgenda.filter(a=>a.status==='pendente').sort((a,b)=>new Date(a.data_prevista)-new Date(b.data_prevista))[0]
        if(!proximo) return 'Você não tem nenhum voo agendado pelo admin no momento. Pode iniciar um voo avulso quando quiser 👍'
        return `Seu próximo voo agendado é em ${proximo.cliente} — ${proximo.fazenda}, no dia ${new Date(proximo.data_prevista+'T12:00:00').toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'2-digit'})}${proximo.produto?`. Produto: ${proximo.produto}`:''}${proximo.veiculo_id?`. 🚗 Carro já reservado.`:''}`
      }
      if(q.includes('vale a pena')||q.includes('posso voar')||q.includes('aplicar')){
        if(!condDia) return 'Preciso da previsão do tempo carregada pra responder isso — abre a aba Clima 🌦️'
        const favoravel = (chuvaAgora||0)<25 && (ventoAgora||0)<15
        return favoravel ? '✅ Pelas condições atuais (pouca chuva, vento tranquilo), tá favorável pra aplicar. Confirma o Delta T na aba Clima antes de começar.' : '⚠️ Condição não tá ideal agora (chuva ou vento alto) — eu esperaria um pouco ou conferia a previsão por hora na aba Clima.'
      }
      return 'Ainda tô aprendendo esse tipo de pergunta 🤓 — por enquanto respondo bem sobre previsão do tempo, seu resumo da semana e próximo voo agendado. Em breve isso vira uma IA de verdade!'
    }
    function enviarPerguntaAi(texto) {
      const pergunta = texto.trim()
      if(!pergunta) return
      setAiMessages(m=>[...(m||[]),{de:'piloto',texto:pergunta}])
      setAiInput('')
      setAiDigitando(true)
      setTimeout(()=>{
        setAiMessages(m=>[...(m||[]),{de:'ia',texto:gerarRespostaAi(pergunta)}])
        setAiDigitando(false)
      }, 500+Math.random()*500)
    }
    return (
      <div ref={ptrContainerRef} style={{...s.wrap,position:'relative'}}>
        <div style={{position:'absolute',top:0,left:0,right:0,display:'flex',justifyContent:'center',height:0,overflow:'visible',zIndex:5,pointerEvents:'none'}}>
          <div style={{marginTop:topo(10),width:30,height:30,borderRadius:'50%',background:theme.card,boxShadow:'0 2px 8px rgba(11,18,16,0.18)',display:'flex',alignItems:'center',justifyContent:'center',opacity:ptrPull>4||ptrRefreshing?1:0,transform:`translateY(${Math.max(ptrPull,ptrRefreshing?55:0)-30}px)`,transition:ptrRefreshing?'none':'opacity .15s'}}>
            <RefreshCw size={15} color="#00A86B" className={ptrRefreshing?'of-ptr-spin':''} style={{transform:ptrRefreshing?'none':`rotate(${ptrPull*3}deg)`}}/>
          </div>
        </div>
        <style>{`@keyframes of-ptr-spin{to{transform:rotate(360deg)}} .of-ptr-spin{animation:of-ptr-spin .7s linear infinite}`}</style>
        <div style={{background:theme.card,borderBottom:`1px solid ${theme.divider}`,padding:'calc(env(safe-area-inset-top,0px) + 16px) 18px 20px'}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
            <div style={{display:'flex',alignItems:'center',gap:8}}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#00A86B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
              <span style={{fontFamily:"'Poppins',sans-serif",fontSize:19,fontWeight:700,color:theme.text}}>Orofly<span style={{color:'#00A86B'}}>.</span></span>
            </div>
            <div style={{display:'flex',alignItems:'center',gap:6}}>
              {onSwitchMode&&<button style={{background:theme.bg,border:'none',color:theme.textMuted,borderRadius:20,padding:'6px 9px',fontSize:12,cursor:'pointer'}} onClick={onSwitchMode}>⚙️</button>}
              <button style={{background:theme.bg,border:'none',color:theme.textMuted,borderRadius:20,padding:'6px 9px',fontSize:12,cursor:'pointer'}} onClick={tentarSair}>Sair</button>
              <div onClick={()=>setShowPerfil(true)} style={{width:44,height:44,borderRadius:'50%',background:theme.successBg,border:'2px solid #00A86B',display:'flex',alignItems:'center',justifyContent:'center',fontFamily:"'Poppins',sans-serif",fontWeight:700,color:'#00A86B',fontSize:15,flexShrink:0,cursor:'pointer',overflow:'hidden'}}>
                {avatarUrl?<img src={avatarUrl} alt="avatar" style={{width:'100%',height:'100%',objectFit:'cover'}}/>:iniciais}
              </div>
            </div>
          </div>
          {tempoLocal && (
            <div style={{display:'flex',alignItems:'center',gap:5,fontSize:11,color:theme.textFaint2,fontWeight:600,marginTop:14}}>
              <MapPin size={12}/> {tempoLocal}{tempoGuardadaEm && <span style={{fontWeight:500}}> · 📴 previsão de {new Date(tempoGuardadaEm).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</span>}
            </div>
          )}
          <div style={{position:'relative',display:'flex',alignItems:'stretch',marginTop:8,border:`1px solid ${theme.divider2}`,borderRadius:18,overflow:'hidden',minHeight:106}}>
            {condDia ? (() => {
              const chuvoso = chuvaAgora>=60, nublado = chuvaAgora>=25
              // Sem fotos noturnas de verdade ainda (só temos sunny/cloudy/rainy tiradas de
              // dia) — à noite reaproveita a foto mais próxima e escurece com um overlay
              // azulado + ícone de lua, em vez de mostrar uma foto de dia com "23h" do lado.
              const horaAgora = new Date().getHours()
              const noite = horaAgora<6 || horaAgora>=18
              const bgFoto = chuvoso?'weather-rainy.jpg':nublado?'weather-cloudy.jpg':'weather-sunny.jpg'
              const overlayDia = 'linear-gradient(90deg, rgba(255,255,255,0.94) 0%, rgba(255,255,255,0.8) 34%, rgba(255,255,255,0.28) 60%, rgba(255,255,255,0.05) 78%)'
              const overlayNoite = 'linear-gradient(90deg, rgba(13,20,30,0.92) 0%, rgba(13,20,30,0.82) 34%, rgba(15,25,38,0.5) 60%, rgba(20,30,45,0.22) 78%)'
              return (
              <>
                <img src={`${process.env.PUBLIC_URL||''}/${bgFoto}`} alt="Drone pulverizando lavoura" style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover',display:'block',filter:noite?'brightness(0.55) saturate(0.7)':'none'}}/>
                <div style={{position:'absolute',inset:0,background:noite?overlayNoite:overlayDia}}/>
                <div style={{position:'relative',flex:1,padding:'14px 6px 14px 16px',display:'flex',flexDirection:'column',justifyContent:'center',gap:11,minWidth:0}}>
                  <div style={{display:'flex',alignItems:'center',gap:10}}>
                    {(() => {
                      const WIcon = chuvoso?CloudRain:nublado?(noite?CloudMoon:Cloud):(noite?Moon:Sun)
                      const wc = chuvoso?(noite?'#7fa3f2':'#2f6fed'):nublado?(noite?'#c3d4e8':theme.textFaint):(noite?'#e8ecf5':theme.warningText)
                      return <WIcon size={30} color={wc} strokeWidth={1.8} fill={!chuvoso&&!nublado?(noite?'#e8ecf5':'#fde68a'):'none'}/>
                    })()}
                    <div>
                      <div><span style={{fontFamily:"'Poppins',sans-serif",fontWeight:800,fontSize:25,color:noite?'#fff':theme.text}}>{Math.round(condDia.tempMax)}°</span><span style={{fontSize:13,color:noite?'#a9beb1':theme.textFaint,fontWeight:700}}> / {Math.round(condDia.tempMin)}°</span></div>
                      <div style={{fontSize:11,color:noite?'#cfe0d6':theme.textMuted,fontWeight:600,marginTop:1}}>{chuvoso?'Chuvoso':nublado?'Parcialmente nublado':'Ensolarado'}{noite?' (Noite)':''}</div>
                    </div>
                  </div>
                  <div style={{display:'flex',gap:7}}>
                    <div style={{display:'flex',alignItems:'center',gap:6,background:theme.card,border:`1px solid ${theme.divider2}`,borderRadius:20,padding:'4px 10px 4px 4px',boxShadow:'0 1px 4px rgba(11,18,16,0.08)'}}>
                      <span style={{width:20,height:20,borderRadius:'50%',background:'#eef2f5',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}><Wind size={11} color={theme.textMuted}/></span>
                      <span style={{fontSize:10.5,fontWeight:700,color:'#33473d',whiteSpace:'nowrap'}}>{Math.round(ventoAgora)} km/h</span>
                    </div>
                    <div style={{display:'flex',alignItems:'center',gap:6,background:theme.card,border:`1px solid ${theme.divider2}`,borderRadius:20,padding:'4px 10px 4px 4px',boxShadow:'0 1px 4px rgba(11,18,16,0.08)'}}>
                      <span style={{width:20,height:20,borderRadius:'50%',background:'#e6f1fb',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}><Droplets size={11} color="#2f6fed"/></span>
                      <span style={{fontSize:10.5,fontWeight:700,color:'#33473d'}}>{Math.round(chuvaAgora)}%</span>
                    </div>
                  </div>
                </div>
              </>
              )
            })() : (
              <div style={{flex:1,display:'flex',alignItems:'center',gap:10,padding:'14px 16px'}}>
                <CloudSun size={22} color="#8fac9c"/>
                <span style={{fontSize:12,color:theme.textMuted,fontWeight:600}}>Buscando previsão do tempo...</span>
                <span style={{marginLeft:'auto',color:'#a9beb1',fontSize:15}}>›</span>
              </div>
            )}
          </div>
          <div style={{marginTop:16}}>
            <div style={{fontSize:24,fontWeight:700,color:theme.text,fontFamily:"'Poppins',sans-serif"}}>{saudacao}, {primeiroNome}</div>
          </div>
        </div>

        <div style={{padding:'14px 16px 100px',flex:1,display:'flex',flexDirection:'column',gap:14}}>
          {/* Voo em andamento — só quando algo está realmente rodando/pausado agora. Um voo
              Finalizado Parcial (opState==='paused_day') não está "em andamento" de verdade —
              fica parado esperando ser retomado, e é acessado pela aba Voos, não por esse
              banner de destaque. */}
          {draftAtivo && opState!=='paused_day' && (
            <div style={{background:'linear-gradient(135deg,#00A86B,#00875A)',borderRadius:22,padding:18,color:'#fff',cursor:'pointer',boxShadow:'0 10px 26px rgba(14,159,110,0.35)',position:'relative',overflow:'hidden'}} onClick={()=>{setView('form');setWizardStep(4)}}>
              <span style={{position:'absolute',right:-10,bottom:-14,fontSize:64,opacity:.15}}>🚁</span>
              <div style={{fontSize:11,fontWeight:700,opacity:.85,letterSpacing:.5}}>{opState==='paused'?'🟡 VOO PAUSADO':'🟢 VOO EM ANDAMENTO'}</div>
              <div style={{fontSize:17,fontWeight:700,marginTop:4,fontFamily:"'Poppins',sans-serif"}}>{form.cliente||'—'} — {form.fazenda||'—'}</div>
              {osAtual&&<div style={{fontSize:10,fontFamily:'ui-monospace,monospace',opacity:.8,marginTop:2}}>OS {osAtual}</div>}
              <div style={{fontSize:12,opacity:.9,marginTop:6,display:'flex',alignItems:'center',gap:6}}>▶️ Continuar voo <span style={{marginLeft:'auto'}}>›</span></div>
            </div>
          )}

          {/* Voos que não subiram (sem sinal): ficam no aparelho e sobem sozinhos. O voo atual
              finalizado também entra — rodando ou pausado ele já tem o cartão verde acima, mas
              finalizado e com o app reaberto ele não aparecia em lugar nenhum. */}
          {(voosNaFila.length>0 || vooAtualPendente || filaIncidentes.length>0) && (()=>{
            const voos = voosNaFila.length + (vooAtualPendente?1:0)
            const total = voos + filaIncidentes.length
            return (
            <div style={{background:theme.warningBg,border:`1px solid ${theme.warningText||'#c98a1c'}`,borderRadius:16,padding:'12px 14px'}}>
              <div style={{fontSize:11,fontWeight:800,letterSpacing:.3,color:theme.warningText2||theme.warningText}}>
                📥 {total===voos ? (total===1 ? '1 VOO GUARDADO NO APARELHO' : `${total} VOOS GUARDADOS NO APARELHO`)
                  : (total===1 ? '1 REGISTRO GUARDADO NO APARELHO' : `${total} REGISTROS GUARDADOS NO APARELHO`)}
              </div>
              <div style={{fontSize:11,color:theme.textMuted,marginTop:3,lineHeight:1.45}}>
                {vooAtualPendente && (
                  <div style={{cursor:'pointer'}} onClick={()=>{setView('form');setWizardStep(5)}}>
                    🚁 {[form.fazenda, form.talhao||form.localizacao].filter(Boolean).join(' · ')||'Voo atual'} <span style={{color:'#00A86B',fontWeight:700}}>· abrir ›</span>
                  </div>
                )}
                {voosNaFila.map(v=>{
                  const nome=[v.payload?.fazenda||v.fazenda, v.payload?.localizacao||v.localizacao].filter(Boolean).join(' · ')||'Voo'
                  return <div key={v.id}>{v.soFotos?'📷 Fotos — ':'🚁 '}{nome}{v.erro?<span style={{color:theme.dangerText}}> · ⚠️ {v.erro}</span>:null}</div>
                })}
                {filaIncidentes.map(i=>(
                  <div key={i.id}>⚠️ Incidente — {i.incidente?.descricao?.slice(0,40)}{i.erro?<span style={{color:theme.dangerText}}> · ⚠️ {i.erro}</span>:null}</div>
                ))}
                Sobem sozinhos quando a internet voltar. Não desinstale o app antes disso.
              </div>
              <button style={{marginTop:8,background:theme.card,color:theme.text,border:`1px solid ${theme.cardBorder2}`,borderRadius:12,padding:'6px 12px',fontSize:12,fontWeight:600,cursor:'pointer'}}
                onClick={()=>{ sincronizarVoos(true); sincronizarIncidentes(); if(vooAtualPendente) saveToSupabase(lastExtraData.current||{},false) }}>🔄 Enviar agora</button>
            </div>
            )
          })()}

          {/* Ações rápidas — 6 atalhos compactos (estilo DJI) */}
          <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:'12px 5px'}}>
            {[
              [null,'icon-novo-voo.png',theme.successBg,'Novo voo','Iniciar operação',()=>{ limpar(true); setView('form') }],
              ['📋',null,'#e0ecfb','Notas',filaNotas.length?`${filaNotas.length} sem sinal, a enviar`:'Ver registros',()=>{loadNotas();loadOsOpcoes();setNotasAba('lancadas');setView('notas')}],
              ['🌤️',null,'#f3ecfb','Tempo','Previsão detalhada',()=>setView('tempo')],
              ['⚠️',null,theme.dangerBg,'Incidente',filaIncidentes.length?`${filaIncidentes.length} sem sinal, a enviar`:'Reportar ocorrência',()=>{loadOsOpcoes();loadMeusIncidentes();setView('incidente')}],
              [null,'icon-relatorios.png',theme.successBg,'Relatórios','Histórico e dados',()=>{loadFlights();setView('flights')}],
              ['🧪',null,'#f3ecfb','Calculadora','Calda e produtos',()=>setView('calculadora')],
              ['🛻',null,'#e0ecfb','Veículo','Checklist e abastecimento',()=>setView('veiculo')],
            ].map(([emoji,img,bg,label,sub,onClick])=>(
              <div key={label} onClick={onClick} style={{display:'flex',flexDirection:'column',alignItems:'center',gap:6,cursor:'pointer'}}>
                <span style={{width:46,height:46,borderRadius:14,background:bg,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,fontSize:24,lineHeight:1}}>
                  {img ? <img src={`${process.env.PUBLIC_URL||''}/${img}`} alt={label} style={{width:32,height:32,objectFit:'contain'}}/> : emoji}
                </span>
                <div style={{textAlign:'center'}}>
                  <div style={{fontSize:9.5,fontWeight:700,color:theme.text,lineHeight:1.15}}>{label}</div>
                  <div style={{fontSize:7.6,color:theme.textFaint,fontWeight:600,lineHeight:1.2,marginTop:1}}>{sub}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Promo — mapa da fazenda */}
          <div onClick={()=>setView('mapa')} style={{borderRadius:20,padding:'16px 18px',color:'#fff',position:'relative',overflow:'hidden',cursor:'pointer',minHeight:150,display:'flex',flexDirection:'column',justifyContent:'center',boxShadow:'0 10px 24px rgba(14,159,110,0.3)'}}>
            <img src={`${process.env.PUBLIC_URL||''}/mapa-fazenda-bg.jpg`} alt="Mapa da fazenda" style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover',display:'block'}}/>
            <div style={{position:'absolute',inset:0,background:'linear-gradient(90deg, rgba(9,38,26,0.92) 0%, rgba(9,38,26,0.8) 42%, rgba(9,38,26,0.25) 68%, rgba(9,38,26,0.05) 85%)'}}/>
            <div style={{position:'relative'}}>
              <div style={{fontSize:9,fontWeight:700,letterSpacing:.6,textTransform:'uppercase',opacity:.85}}>Mapa da fazenda</div>
              <div style={{fontFamily:"'Poppins',sans-serif",fontWeight:700,fontSize:13.5,marginTop:3,maxWidth:170,lineHeight:1.3}}>Sua posição ao vivo sobre o talhão</div>
              <div style={{fontSize:10.5,opacity:.9,marginTop:4,maxWidth:180,lineHeight:1.4}}>Veja se está dentro da área aplicada, em tempo real</div>
              <div style={{fontSize:11.5,fontWeight:700,marginTop:10,display:'flex',alignItems:'center',gap:4}}>Abrir mapa →</div>
            </div>
          </div>

          {/* Resumo dos últimos 7 dias — estilo 4 colunas (hero boxed + 3 stats) */}
          <div onClick={()=>{loadFlights();setView('flights')}} style={{background:theme.card,borderRadius:18,border:`1px solid ${theme.cardBorder}`,boxShadow:'0 6px 18px rgba(11,18,16,.05)',padding:'13px 16px',cursor:'pointer'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
              <span style={{fontFamily:"'Poppins',sans-serif",fontWeight:700,fontSize:13.5,color:theme.text}}>Resumo dos últimos 7 dias</span>
              <span style={{fontSize:11.5,fontWeight:700,color:'#00A86B',display:'flex',alignItems:'center',gap:3}}>{hoje.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})} <CalendarDays size={12}/></span>
            </div>
            <div style={{display:'flex',alignItems:'stretch',gap:0,marginTop:10}}>
              <div style={{background:'#f6faf7',border:`1px solid ${theme.divider2}`,borderRadius:12,padding:'9px 13px',display:'flex',flexDirection:'column',gap:2,flex:'0 0 auto',marginRight:10}}>
                <Sun size={16} color={theme.warningText}/>
                <span style={{fontFamily:"'Poppins',sans-serif",fontWeight:800,fontSize:21,color:theme.text,fontVariantNumeric:'tabular-nums'}}>{area7d.toFixed(area7d<10?1:0)}</span>
                <span style={{fontSize:9.5,color:theme.textFaint2,fontWeight:600,whiteSpace:'nowrap'}}>ha aplicados</span>
              </div>
              {[
                [IconDrone,voos7d.length,'voos'],
                [Clock,horas7d.toFixed(1)+'h','tempo total'],
                [MapPin,talhoes7d,'talhões'],
              ].map(([Icon,value,label])=>(
                <div key={label} style={{flex:1,borderLeft:'1px solid #eef2ef',padding:'2px 10px',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:3,textAlign:'center'}}>
                  <Icon size={14} color="#00A86B"/>
                  <span style={{fontFamily:"'Poppins',sans-serif",fontWeight:700,fontSize:14,color:theme.text,fontVariantNumeric:'tabular-nums'}}>{value}</span>
                  <span style={{fontSize:9,color:theme.textFaint,fontWeight:600}}>{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Últimos relatórios finalizados */}
          {finalizados.length>0 && (()=>{
            const ultimos = [...finalizados].sort((a,b)=>new Date(b.dt_inicio||b.created_at)-new Date(a.dt_inicio||a.created_at)).slice(0,2)
            return (
              <div>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:10}}>
                  <span style={{fontFamily:"'Poppins',sans-serif",fontWeight:700,fontSize:13.5,color:theme.text}}>Últimos relatórios</span>
                  <span onClick={()=>{loadFlights();setView('flights')}} style={{fontSize:11,fontWeight:700,color:'#00A86B',cursor:'pointer'}}>Ver todos ›</span>
                </div>
                <div style={{display:'flex',gap:10}}>
                  {ultimos.map((rel)=>{
                    const dt = rel.dt_inicio ? new Date(rel.dt_inicio) : null
                    return (
                    <div key={rel.id} onClick={()=>openFlight(rel)} style={{flex:1,background:theme.card,border:`1px solid ${theme.divider2}`,borderRadius:16,padding:'12px 13px',position:'relative',cursor:'pointer',boxShadow:'0 4px 14px rgba(11,18,16,0.05)'}}>
                      <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:6}}>
                        <span style={{fontFamily:"'Poppins',sans-serif",fontWeight:700,fontSize:12,color:theme.text}}>{rel.fazenda||'—'}</span>
                        <span style={{fontSize:7.5,fontWeight:700,color:'#00A86B',background:theme.successBg,borderRadius:8,padding:'3px 6px',textTransform:'uppercase',letterSpacing:.02,whiteSpace:'nowrap'}}>Finalizado</span>
                      </div>
                      <div style={{fontSize:9.5,color:theme.textFaint,fontWeight:600,marginTop:3}}>{dt?`${dt.toLocaleDateString('pt-BR')} · ${dt.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}`:'—'}</div>
                      <div style={{fontSize:8.7,color:theme.textFaint,fontWeight:600,marginTop:9,textTransform:'uppercase',letterSpacing:.02}}>Área aplicada</div>
                      <div style={{display:'flex',alignItems:'flex-end',justifyContent:'space-between',marginTop:2}}>
                        <span style={{fontFamily:"'Poppins',sans-serif",fontWeight:800,fontSize:16,color:'#00A86B'}}>{rel.area_ha?`${fmtHa(areaLiquida(rel))} ha`:'—'}</span>
                        <span style={{width:24,height:24,borderRadius:8,background:theme.bg,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}><FileBarChart2 size={13} color="#00A86B"/></span>
                      </div>
                    </div>
                    )
                  })}
                </div>
              </div>
            )
          })()}

          {/* Voos compartilhados pendentes */}
          {voosCompartilhados.length>0&&(
            <div style={{background:'#fffbea',border:'2px solid #ffb020',borderRadius:14,padding:14}}>
              <div style={{fontFamily:"'Poppins',sans-serif",fontSize:13,fontWeight:700,color:'#7a5c00',marginBottom:10}}>🤝 Voos Disponíveis ({voosCompartilhados.length})</div>
              {voosCompartilhados.map(v=>(
                <div key={v.id} style={{background:theme.card,borderRadius:10,padding:'10px 12px',marginBottom:8,border:'1px solid #f0d070'}}>
                  <div style={{fontWeight:700,fontSize:13,color:theme.text}}>{v.cliente} — {v.fazenda}</div>
                  <div style={{fontSize:11,color:theme.textMuted,marginTop:2}}>Piloto: {v.piloto_nome}</div>
                  <button style={{marginTop:8,background:'#ffb020',color:'#3a2a00',border:'none',borderRadius:16,padding:'6px 14px',fontSize:12,fontWeight:700,cursor:'pointer',width:'100%'}}
                    onClick={()=>{ setTrechoModal(v); setTrechoForm(initTrechoForm()); setView('form') }}>➕ Adicionar meu trecho</button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Botão flutuante do Assistente Orofly */}
        {!aiChatOpen && (
          <button onClick={()=>{ setAiChatOpen(true); if(aiMessages===null) setAiMessages([{de:'ia',texto:`Oi, ${primeiroNome}! 👋 Sou o Assistente Orofly (beta) — posso te ajudar com previsão do tempo, seu resumo de voos e agenda. O que você quer saber?`}]) }}
            style={{position:'fixed',right:direita(16),bottom:base(86),zIndex:60,width:56,height:56,borderRadius:'50%',background:'linear-gradient(135deg,#00A86B,#00875A)',border:'none',boxShadow:'0 8px 20px rgba(0,168,107,0.4)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:26,cursor:'pointer'}}>
            🤖
          </button>
        )}

        {/* Painel de chat — visual/demonstrativo: respostas geradas a partir de dados reais
            do app (regras fixas), ainda não é um LLM de verdade. Serve pra validar a
            experiência antes de plugar uma IA de fato. */}
        {aiChatOpen && (
          <div style={{position:'fixed',inset:0,zIndex:70,background:'rgba(11,18,16,0.35)',display:'flex',alignItems:'flex-end'}} onClick={()=>setAiChatOpen(false)}>
            <div onClick={e=>e.stopPropagation()} style={{background:theme.card,width:'100%',maxHeight:'78vh',borderRadius:'24px 24px 0 0',display:'flex',flexDirection:'column',boxShadow:'0 -8px 30px rgba(11,18,16,0.2)'}}>
              <div style={{display:'flex',alignItems:'center',gap:10,padding:'16px 18px',borderBottom:`1px solid ${theme.divider}`}}>
                <div style={{width:38,height:38,borderRadius:'50%',background:'linear-gradient(135deg,#00A86B,#00875A)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:19,flexShrink:0}}>🤖</div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontWeight:700,fontSize:14,fontFamily:"'Poppins',sans-serif",color:theme.text}}>Assistente Orofly</div>
                  <div style={{fontSize:10.5,color:'#00A86B',fontWeight:700}}>● Beta — respostas baseadas nos seus dados</div>
                </div>
                <button onClick={()=>setAiChatOpen(false)} style={{background:theme.bg,border:'none',width:30,height:30,borderRadius:'50%',color:theme.textMuted,fontSize:15,cursor:'pointer'}}>✕</button>
              </div>

              <div style={{flex:1,overflowY:'auto',padding:'14px 16px',display:'flex',flexDirection:'column',gap:10,minHeight:180}}>
                {(aiMessages||[]).map((m,i)=>(
                  <div key={i} style={{alignSelf:m.de==='piloto'?'flex-end':'flex-start',maxWidth:'82%',background:m.de==='piloto'?'#00A86B':theme.bg,color:m.de==='piloto'?'#fff':theme.text,padding:'10px 14px',borderRadius:m.de==='piloto'?'16px 16px 4px 16px':'16px 16px 16px 4px',fontSize:13,lineHeight:1.45}}>
                    {m.texto}
                  </div>
                ))}
                {aiDigitando && (
                  <div style={{alignSelf:'flex-start',background:theme.bg,color:theme.textFaint,padding:'10px 14px',borderRadius:'16px 16px 16px 4px',fontSize:13}}>digitando...</div>
                )}
              </div>

              <div style={{display:'flex',gap:6,padding:'0 16px 10px',overflowX:'auto'}}>
                {AI_CHIPS.map(c=>(
                  <button key={c} onClick={()=>enviarPerguntaAi(c)} style={{flexShrink:0,background:theme.successBg,color:'#00875A',border:'none',borderRadius:20,padding:'7px 12px',fontSize:11.5,fontWeight:600,cursor:'pointer',whiteSpace:'nowrap'}}>{c}</button>
                ))}
              </div>

              <div style={{display:'flex',gap:8,padding:'10px 16px calc(env(safe-area-inset-bottom,0px) + 14px)',borderTop:`1px solid ${theme.divider}`}}>
                <input value={aiInput} onChange={e=>setAiInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter') enviarPerguntaAi(aiInput)}}
                  placeholder="Pergunte algo..." style={{flex:1,border:`1px solid ${theme.cardBorder2}`,borderRadius:20,padding:'10px 16px',fontSize:13,outline:'none'}}/>
                <button onClick={()=>enviarPerguntaAi(aiInput)} style={{background:'#00A86B',color:'#fff',border:'none',borderRadius:'50%',width:40,height:40,fontSize:16,cursor:'pointer',flexShrink:0}}>➤</button>
              </div>
            </div>
          </div>
        )}

        <ModalContinuarVoo/>
        <BottomNav/>
        {toast&&<div style={s.toast}>{toast}</div>}
        {showPerfil&&<ProfileModal profile={profile} onClose={()=>setShowPerfil(false)} onSaved={async()=>{await refreshProfile();setShowPerfil(false);showToast('✅ Perfil atualizado!')}}/>}
        <ExitConfirmModal/>
        <ConfirmDialogModal/>
      </div>
    )
  }

  if(view==='flights') return (
    <div style={{...s.wrap,paddingBottom:base(80)}}>
      <div style={s.header}>
        <div style={s.headerInner}>
          <div style={s.logo}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#22c476" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg><span style={s.logoTxt}>Orofly<span style={s.dot}>.</span></span></div>
          <div style={{display:'flex',gap:6}}>
            {onSwitchMode&&<button style={s.switchBtn} onClick={onSwitchMode}>⚙️ Admin</button>}
            <button style={s.logoutBtn} onClick={tentarSair}>Sair</button>
          </div>
        </div>
        <div style={s.headerSub}>Meus Voos · {profile?.nome}</div>
      </div>
      <div style={{padding:16,flex:1,display:'flex',flexDirection:'column',gap:10}}>
        {(()=>{
          const hoje30 = new Date(); const d30 = new Date(hoje30); d30.setDate(d30.getDate()-30)
          const d60 = new Date(hoje30); d60.setDate(d60.getDate()-60)
          const dataVoo = r => new Date(r.dt_inicio||r.created_at)
          const finalizadosV = flights.filter(f=>f.status==='finalizado')
          const ult30 = finalizadosV.filter(r=>dataVoo(r)>=d30)
          const ant30 = finalizadosV.filter(r=>dataVoo(r)>=d60&&dataVoo(r)<d30)
          const areaUlt30 = ult30.reduce((a,r)=>a+areaLiquida(r),0)
          const areaAnt30 = ant30.reduce((a,r)=>a+areaLiquida(r),0)
          const delta = areaAnt30>0 ? Math.round(((areaUlt30-areaAnt30)/areaAnt30)*100) : null
          const dias7 = [...Array(7)].map((_,i)=>{
            const d = new Date(); d.setDate(d.getDate()-(6-i)); d.setHours(0,0,0,0)
            const dn = new Date(d); dn.setDate(dn.getDate()+1)
            const area = finalizadosV.filter(r=>{const dr=dataVoo(r);return dr>=d&&dr<dn}).reduce((a,r)=>a+areaLiquida(r),0)
            return { dia: d.toLocaleDateString('pt-BR',{day:'2-digit'}), area: +area.toFixed(1) }
          })
          if(finalizadosV.length===0) return null
          return (
            <>
              <div style={{background:theme.card,borderRadius:18,border:`1px solid ${theme.cardBorder}`,boxShadow:'0 6px 18px rgba(11,18,16,.05)',padding:'16px 18px'}}>
                <div style={{display:'flex',alignItems:'baseline',gap:8}}>
                  <span style={{fontFamily:"'Poppins',sans-serif",fontWeight:800,fontSize:30,color:theme.text,fontVariantNumeric:'tabular-nums'}}>{areaUlt30.toFixed(1)}</span>
                  <span style={{fontSize:12,fontWeight:700,color:theme.textFaint2}}>ha</span>
                </div>
                <div style={{fontSize:12,color:theme.textMuted,marginTop:4}}>
                  aplicados nos últimos 30 dias{delta!==null && <> · <span style={{color:delta>=0?'#00A86B':theme.dangerText,fontWeight:700}}>{delta>=0?'▲':'▼'} {Math.abs(delta)}% vs. período anterior</span></>}
                </div>
              </div>
              <div style={{background:theme.card,borderRadius:18,border:`1px solid ${theme.cardBorder}`,boxShadow:'0 6px 18px rgba(11,18,16,.05)',padding:'16px 18px 8px'}}>
                <div style={{fontFamily:"'Poppins',sans-serif",fontWeight:700,fontSize:12.5,color:theme.text,marginBottom:6}}>Área aplicada por dia</div>
                <ResponsiveContainer width="100%" height={110}>
                  <BarChart data={dias7} margin={{top:8,right:0,left:0,bottom:0}}>
                    <XAxis dataKey="dia" tick={{fontSize:9,fill:'#a9beb1'}} axisLine={false} tickLine={false}/>
                    <Tooltip formatter={v=>[`${v} ha`,'Área']} contentStyle={{borderRadius:10,border:`1px solid ${theme.cardBorder}`,fontSize:12}}/>
                    <Bar dataKey="area" radius={[5,5,2,2]}>
                      {dias7.map((d,i)=>(<Cell key={i} fill={d.area>0?'#00A86B':theme.divider2}/>))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )
        })()}
        <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}>
          <button style={{...s.nowBtn,padding:'10px 16px',fontSize:13}} onClick={()=>setView('home')}>← Voltar</button>
          {flights.some(f=>f.status==='rascunho')&&(
            <button style={{...s.nowBtn,padding:'10px 16px',fontSize:13,background:theme.dangerBg,color:theme.dangerText}}
              onClick={()=>setConfirmDialog({message:'Excluir TODOS os rascunhos? Essa ação não pode ser desfeita.',onConfirm:deletarTodosRascunhos})}>
              🗑️ Excluir todos os rascunhos
            </button>
          )}
          {flights.some(f=>f.teste)&&(
            <button style={{...s.nowBtn,padding:'10px 16px',fontSize:13,background:theme.warningBg,color:theme.warningText2}}
              onClick={()=>setConfirmDialog({message:'Excluir TODOS os voos marcados como teste (qualquer status)? Essa ação não pode ser desfeita.',onConfirm:deletarTodosTestes})}>
              🧪 Excluir todos os testes
            </button>
          )}
        </div>
        {loadingFlights?<div style={{textAlign:'center',color:theme.textMuted,padding:40}}>Carregando...</div>
        :flights.length===0?<div style={{textAlign:'center',color:theme.textMuted,padding:40}}>Nenhum voo registrado</div>
        :flights.map(rel=>(
          <div key={rel.id} style={{background:theme.card,borderRadius:18,border:`1px solid ${theme.cardBorder2}`,padding:'14px 16px',cursor:'pointer',boxShadow:'0 4px 14px rgba(11,18,16,0.05)'}} onClick={()=>openFlight(rel)}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start'}}>
              <div>
                <div style={{fontWeight:600,fontSize:14,color:theme.text,fontFamily:"'Poppins',sans-serif",display:'flex',alignItems:'center',gap:6}}>
                  {rel.cliente||'—'}
                  {rel.teste&&<span style={{fontSize:9,fontWeight:700,color:theme.warningText2,background:theme.warningBg,padding:'2px 7px',borderRadius:20}}>🧪 TESTE</span>}
                </div>
                <div style={{fontSize:12,color:theme.textMuted,marginTop:2}}>{rel.fazenda}{rel.area_ha?` · ${rel.area_ha}ha`:''} · {rel.drone}</div>
              </div>
              <div style={{textAlign:'right',display:'flex',alignItems:'flex-start',gap:8}}>
                <div>
                  <div style={{fontSize:12,fontWeight:600,color:{em_operacao:'#00A86B',pausado:theme.warningText,finalizado:'#2f6fed',sos:theme.dangerText}[rel.status]||theme.textMuted}}>{STATUS_LABEL[rel.status]||rel.status}</div>
                  <div style={{fontSize:11,color:theme.textMuted,marginTop:2}}>{new Date(rel.created_at).toLocaleDateString('pt-BR')}</div>
                </div>
                {rel.status==='rascunho'&&(
                  <button title="Excluir rascunho" style={{background:theme.dangerBg,color:theme.dangerText,border:'none',borderRadius:10,width:26,height:26,fontSize:13,cursor:'pointer',flexShrink:0}}
                    onClick={e=>{e.stopPropagation();setConfirmDialog({message:`Excluir o rascunho de ${rel.cliente||'—'} — ${rel.fazenda||'—'}?`,onConfirm:()=>deletarRascunho(rel)})}}>🗑️</button>
                )}
              </div>
            </div>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginTop:6}}>
              <span style={{fontSize:12,color:'#aaa'}}>Toque para abrir ✏️</span>
              {rel.ordem_servico&&<span style={{fontSize:10,fontFamily:'ui-monospace,monospace',fontWeight:600,color:'#00A86B',background:theme.successBg,padding:'2px 8px',borderRadius:20}}>OS {rel.ordem_servico}</span>}
            </div>
          </div>
        ))}
      </div>
      <BottomNav/>
      {toast&&<div style={s.toast}>{toast}</div>}
      <ExitConfirmModal/>
      <ConfirmDialogModal/>
    </div>
  )

  if(view==='mapa') {
    // Lista todas as fazendas (não só as que já têm mapa) — senão o piloto nunca
    // consegue chegar no botão de cadastrar/enviar mapa de uma fazenda nova.
    const fazendasComMapa = fazendasDB
    const vooAberto = flightsAbertos[0]
    const hojeStr = new Date().toDateString()
    const agendaHoje = minhaAgenda.find(a=>a.status==='pendente' && new Date(a.data_prevista+'T12:00:00').toDateString()===hojeStr)
    const defaultFz = fazendasComMapa.find(f=>vooAberto&&f.cliente===vooAberto.cliente&&f.nome===vooAberto.fazenda)
      || fazendasComMapa.find(f=>agendaHoje&&f.cliente===agendaHoje.cliente&&f.nome===agendaHoje.fazenda)
      || fazendasComMapa[0]
    const fzSel = fazendasComMapa.find(f=>f.id===mapaTabFazendaId) || defaultFz
    return (
      <div style={{...s.wrap,paddingBottom:base(90)}}>
        <div style={s.header}>
          <div style={s.headerInner}>
            <div style={s.logo}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#22c476" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg><span style={s.logoTxt}>Orofly<span style={s.dot}>.</span></span></div>
            <div style={{display:'flex',gap:6}}>
              {onSwitchMode&&<button style={s.switchBtn} onClick={onSwitchMode}>⚙️ Admin</button>}
              <button style={s.logoutBtn} onClick={tentarSair}>Sair</button>
            </div>
          </div>
          <div style={s.headerSub}>🗺️ Mapa da Fazenda</div>
        </div>
        <div style={{padding:16,display:'flex',flexDirection:'column',gap:12}}>
          <button type="button" style={{...s.nowBtn,padding:'10px 16px',fontSize:13,alignSelf:'flex-start'}} onClick={()=>setView('home')}>← Voltar</button>
          <div style={{display:'flex',gap:4,background:'#eef3ee',borderRadius:12,padding:4}}>
            <button onClick={()=>setMapaModo('fazenda')}
              style={{flex:1,padding:'9px 4px',borderRadius:9,border:'none',fontSize:11.5,fontWeight:700,cursor:'pointer',
                background:mapaModo==='fazenda'?'#fff':'transparent',color:mapaModo==='fazenda'?theme.text:theme.textFaint2,
                boxShadow:mapaModo==='fazenda'?'0 1px 4px rgba(0,0,0,.12)':'none'}}>📁 Fazenda</button>
            <button onClick={()=>setMapaModo('avulso')}
              style={{flex:1,padding:'9px 4px',borderRadius:9,border:'none',fontSize:11.5,fontWeight:700,cursor:'pointer',
                background:mapaModo==='avulso'?'#fff':'transparent',color:mapaModo==='avulso'?theme.text:theme.textFaint2,
                boxShadow:mapaModo==='avulso'?'0 1px 4px rgba(0,0,0,.12)':'none'}}>📄 Avulso</button>
            <button onClick={()=>{ setMapaModo('salvos'); carregarMapasAvulsosSalvos() }}
              style={{flex:1,padding:'9px 4px',borderRadius:9,border:'none',fontSize:11.5,fontWeight:700,cursor:'pointer',
                background:mapaModo==='salvos'?'#fff':'transparent',color:mapaModo==='salvos'?theme.text:theme.textFaint2,
                boxShadow:mapaModo==='salvos'?'0 1px 4px rgba(0,0,0,.12)':'none'}}>🗂️ Salvos</button>
          </div>

          {mapaModo==='fazenda' ? (
            fazendasComMapa.length===0 ? (
              <div style={{textAlign:'center',color:theme.textMuted,padding:'40px 20px',background:theme.card,borderRadius:20,border:`1px solid ${theme.cardBorder}`}}>
                Nenhuma fazenda cadastrada ainda.
              </div>
            ) : (
              <>
                <div>
                  <label style={{fontSize:10,fontWeight:700,color:theme.textFaint2,letterSpacing:.5,marginBottom:5,display:'block',fontFamily:"'Poppins',sans-serif"}}>FAZENDA</label>
                  <select style={{width:'100%',border:'1px solid #e0ece5',borderRadius:10,padding:'12px 14px',fontSize:14,color:theme.text,outline:'none',background:theme.card,boxSizing:'border-box',fontFamily:"'Poppins',sans-serif",appearance:'none'}}
                    value={fzSel?.id||''} onChange={e=>setMapaTabFazendaId(e.target.value)}>
                    {fazendasComMapa.map(f=>(<option key={f.id} value={f.id}>{f.nome} — {f.cliente}{!f.mapa_pdf_path?' (sem mapa)':''}</option>))}
                  </select>
                </div>
                {fzSel && (
                  <div style={{background:'linear-gradient(135deg,#00A86B,#00875A)',borderRadius:22,padding:20,color:'#fff',boxShadow:'0 10px 26px rgba(14,159,110,0.3)',position:'relative',overflow:'hidden',cursor:'pointer'}}
                    onClick={()=>setMapaViewerOpen(true)}>
                    <span style={{position:'absolute',right:-10,bottom:-14,fontSize:76,opacity:.15}}>🗺️</span>
                    <div style={{fontSize:11,fontWeight:700,opacity:.85,letterSpacing:.5}}>{fzSel.mapa_pdf_path?'MAPA GEORREFERENCIADO':'SEM MAPA AINDA'}</div>
                    <div style={{fontSize:19,fontWeight:700,marginTop:5,fontFamily:"'Poppins',sans-serif"}}>{fzSel.nome}</div>
                    <div style={{fontSize:12,opacity:.85,marginTop:2}}>{fzSel.cliente}</div>
                    <div style={{fontSize:13,opacity:.95,marginTop:14,display:'flex',alignItems:'center',gap:6}}><Navigation size={15}/> {fzSel.mapa_pdf_path?'Ver sua posição ao vivo':'Enviar mapa (PDF) dessa fazenda'} <span style={{marginLeft:'auto'}}>›</span></div>
                  </div>
                )}
                {vooAberto && fzSel && vooAberto.cliente===fzSel.cliente && vooAberto.fazenda===fzSel.nome && (
                  <div style={{background:theme.successBg,borderRadius:14,padding:'10px 13px',fontSize:12,color:'#00A86B',fontWeight:600,display:'flex',alignItems:'center',gap:6}}>
                    🟢 Você tem um voo em andamento nessa fazenda
                  </div>
                )}
                {/* Documentos pra fiscalização (solicitação de voo, piloto, aeronave): abrem aqui e
                    ficam guardados no aparelho. */}
                {fzSel && <DocumentosFazenda supabase={supabase} fazenda={fzSel} guardarSozinho />}
              </>
            )
          ) : mapaModo==='avulso' ? (
            <>
              <input ref={avulsoFileInputRef} type="file" accept="application/pdf,.pdf,image/jpeg,image/png,.jpg,.jpeg,.png" style={{display:'none'}} onChange={handleEscolherPdfAvulso}/>
              <div style={{background:theme.card,borderRadius:20,border:`1px solid ${theme.cardBorder}`,padding:20,textAlign:'center'}}>
                <div style={{fontSize:36,marginBottom:8}}>📄</div>
                <div style={{fontSize:13,color:theme.textMuted,marginBottom:16}}>Abra qualquer PDF ou foto/print (JPG, PNG) de mapa direto do celular (baixado do WhatsApp, e-mail, câmera etc), sem precisar vincular a uma fazenda cadastrada.</div>
                <label style={{display:'flex',alignItems:'center',gap:8,fontSize:12.5,color:'#26362d',justifyContent:'center',marginBottom:16,cursor:'pointer'}}>
                  <input type="checkbox" checked={avulsoSalvarOffline} onChange={e=>setAvulsoSalvarOffline(e.target.checked)} style={{width:16,height:16}}/>
                  Salvar mapa offline no dispositivo
                </label>
                <button onClick={()=>avulsoFileInputRef.current?.click()}
                  style={{width:'100%',background:'#00A86B',color:'#fff',border:'none',borderRadius:12,padding:'11px',fontSize:13,fontWeight:600,cursor:'pointer'}}>
                  📤 Selecionar PDF, foto ou imagem
                </button>
              </div>
            </>
          ) : (
            mapasAvulsosSalvos===null ? (
              <div style={{fontSize:13,color:theme.textFaint2,textAlign:'center',padding:'40px 20px',background:theme.card,borderRadius:20,border:`1px solid ${theme.cardBorder}`}}>Carregando...</div>
            ) : mapasAvulsosSalvos.length===0 ? (
              <div style={{fontSize:13,color:theme.textFaint2,textAlign:'center',padding:'40px 20px',background:theme.card,borderRadius:20,border:`1px solid ${theme.cardBorder}`}}>
                Nenhum mapa salvo offline ainda.<br/>Marque "Salvar mapa offline" ao abrir um PDF Avulso pra ele aparecer aqui.
              </div>
            ) : (
              <div style={{display:'flex',flexDirection:'column',gap:8}}>
                {mapasAvulsosSalvos.map(m=>(
                  <div key={m.id} style={{display:'flex',alignItems:'center',gap:10,background:theme.card,borderRadius:14,border:`1px solid ${theme.cardBorder}`,padding:'12px 14px'}}>
                    <div style={{flex:1,minWidth:0,cursor:'pointer'}}
                      onClick={()=>{ setAvulsoAtual({nome:m.nome,id:m.id}); setMapaViewerOpen(true) }}>
                      <div style={{fontSize:13,fontWeight:600,color:'#26362d',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>📄 {m.nome}</div>
                      <div style={{fontSize:11,color:theme.textFaint2,marginTop:2}}>{(m.tamanho/1024/1024)>=1 ? (m.tamanho/1024/1024).toFixed(1)+' MB' : Math.round(m.tamanho/1024)+' KB'}</div>
                    </div>
                    <button onClick={async()=>{ await excluirMapaAvulso(m.id); carregarMapasAvulsosSalvos() }}
                      style={{background:theme.dangerBg,color:theme.dangerText,border:'none',borderRadius:10,padding:'9px 11px',fontSize:12,fontWeight:600,cursor:'pointer',flexShrink:0}}>🗑️</button>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
        <BottomNav/>
        {toast&&<div style={s.toast}>{toast}</div>}
        <ExitConfirmModal/>
        <ConfirmDialogModal/>
        {mapaViewerOpen && mapaModo==='fazenda' && fzSel && <MapaFazendaViewer supabase={supabase} fazenda={fzSel} onClose={()=>setMapaViewerOpen(false)}/>}
        {mapaViewerOpen && mapaModo!=='fazenda' && avulsoAtual && <MapaFazendaViewer supabase={supabase} avulso={avulsoAtual} onClose={()=>{setMapaViewerOpen(false);setAvulsoAtual(null)}}/>}
      </div>
    )
  }

  if(view==='gestao') {
    const hojeG = new Date()
    const notasFiltradas = minhasNotas.filter(n=>{
      const d = dataLocal(n.data)
      if(gestaoPeriodo==='tudo') return true
      if(gestaoPeriodo==='30'){ const d30=new Date(hojeG); d30.setDate(d30.getDate()-30); return d>=d30 }
      return d.getMonth()===hojeG.getMonth() && d.getFullYear()===hojeG.getFullYear()
    })
    const totalGestao = notasFiltradas.reduce((a,n)=>a+(parseFloat(n.valor)||0),0)
    const porCategoria = {}
    notasFiltradas.forEach(n=>{ porCategoria[n.categoria] = (porCategoria[n.categoria]||0) + (parseFloat(n.valor)||0) })
    const categoriasOrdenadas = Object.entries(porCategoria).sort((a,b)=>b[1]-a[1])
    return (
      <div style={{...s.wrap,paddingBottom:base(90)}}>
        <div style={s.header}>
          <div style={s.headerInner}>
            <div style={s.logo}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#22c476" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg><span style={s.logoTxt}>Orofly<span style={s.dot}>.</span></span></div>
            <div style={{display:'flex',gap:6}}>
              {onSwitchMode&&<button style={s.switchBtn} onClick={onSwitchMode}>⚙️ Admin</button>}
              <button style={s.logoutBtn} onClick={tentarSair}>Sair</button>
            </div>
          </div>
          <div style={s.headerSub}>📊 Gestão · Resumo financeiro</div>
        </div>

        <div style={{padding:16,display:'flex',flexDirection:'column',gap:14}}>
          <div style={{display:'flex',gap:8}}>
            {[['mes','Este mês'],['30','30 dias'],['tudo','Tudo']].map(([v,lbl])=>(
              <button key={v} style={{background:gestaoPeriodo===v?'#00A86B':theme.bg,color:gestaoPeriodo===v?'#fff':theme.textMuted,border:'none',borderRadius:20,padding:'7px 14px',fontSize:12,fontWeight:700,cursor:'pointer'}}
                onClick={()=>setGestaoPeriodo(v)}>{lbl}</button>
            ))}
          </div>

          <div style={{background:theme.card,borderRadius:18,border:`1px solid ${theme.cardBorder}`,boxShadow:'0 6px 18px rgba(11,18,16,.05)',padding:18}}>
            <div style={{fontSize:11,fontWeight:700,color:theme.textFaint2,letterSpacing:.5,textTransform:'uppercase'}}>Total gasto</div>
            <div style={{fontFamily:"'Poppins',sans-serif",fontWeight:800,fontSize:32,color:theme.text,marginTop:4,fontVariantNumeric:'tabular-nums'}}>R$ {totalGestao.toFixed(2)}</div>
            <div style={{fontSize:12,color:theme.textMuted,marginTop:2}}>{notasFiltradas.length} nota{notasFiltradas.length!==1?'s':''} lançada{notasFiltradas.length!==1?'s':''}</div>
          </div>

          <div>
            <div style={{fontSize:13,fontWeight:700,color:theme.text,marginBottom:10,fontFamily:"'Poppins',sans-serif"}}>Por categoria</div>
            {loadingNotas ? (
              <div style={{textAlign:'center',color:theme.textMuted,padding:24}}>Carregando...</div>
            ) : categoriasOrdenadas.length===0 ? (
              <div style={{textAlign:'center',color:theme.textMuted,padding:24,background:theme.card,borderRadius:16,border:`1px solid ${theme.cardBorder}`,fontSize:13}}>Nenhuma nota nesse período</div>
            ) : categoriasOrdenadas.map(([cat,total])=>{
              const ic = iconeCategoria(cat)
              const pct = totalGestao>0 ? (total/totalGestao)*100 : 0
              return (
                <div key={cat} style={{background:theme.card,borderRadius:14,border:`1px solid ${theme.cardBorder}`,padding:'12px 14px',marginBottom:8}}>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                    <span style={{fontSize:13,fontWeight:600,color:theme.text}}>{ic} {cat}</span>
                    <span style={{fontSize:13,fontWeight:700,color:'#00A86B',fontFamily:"'Poppins',sans-serif"}}>R$ {total.toFixed(2)}</span>
                  </div>
                  <div style={{height:6,background:theme.divider,borderRadius:20,overflow:'hidden',marginTop:8}}>
                    <div style={{height:'100%',width:`${pct}%`,background:'#00A86B',borderRadius:20}}/>
                  </div>
                </div>
              )
            })}
          </div>

          <button style={{background:theme.bg,color:'#00A86B',border:'none',borderRadius:16,padding:'12px 16px',fontSize:13,fontWeight:700,cursor:'pointer'}}
            onClick={()=>{loadOsOpcoes();setNotasAba('nova');setView('notas')}}>🧾 Lançar nova nota</button>
        </div>
        <BottomNav/>
        {toast&&<div style={s.toast}>{toast}</div>}
        <ExitConfirmModal/>
        <ConfirmDialogModal/>
      </div>
    )
  }

  // Checklist de saída e abastecimento (Gestão → Frota, 14/11/2026).
  if(view==='veiculo') return <VeiculoPiloto supabase={supabase} profile={profile} veiculos={veiculosDB} theme={theme} showToast={showToast} onVoltar={()=>setView('home')} />

  if(view==='notas') return (
    <div style={{...s.wrap,paddingBottom:base(90)}}>
      <div style={s.header}>
        <div style={s.headerInner}>
          <div style={s.logo}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#22c476" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg><span style={s.logoTxt}>Orofly<span style={s.dot}>.</span></span></div>
          <div style={{display:'flex',gap:6}}>
            {onSwitchMode&&<button style={s.switchBtn} onClick={onSwitchMode}>⚙️ Admin</button>}
            <button style={s.logoutBtn} onClick={tentarSair}>Sair</button>
          </div>
        </div>
        <div style={s.headerSub}>🧾 Cadastro de Notas</div>
      </div>

      <div style={{padding:16,display:'flex',flexDirection:'column',gap:14}}>
        {/* Duas abas, como no modelo: lançar e consultar não disputam mais a mesma rolagem —
            antes a lista ficava no fim da tela, embaixo do formulário inteiro. */}
        <div style={{display:'flex',background:theme.card,border:`1px solid ${theme.cardBorder}`,borderRadius:16,padding:4,gap:4}}>
          {[['nova','Nova Despesa'],['lancadas','Notas lançadas']].map(([v,lbl])=>(
            <button key={v} onClick={()=>setNotasAba(v)}
              style={{flex:1,background:notasAba===v?theme.successBg:'transparent',color:notasAba===v?'#138A55':theme.textMuted,
                border:'none',borderRadius:12,padding:'10px 8px',fontSize:13,fontWeight:notasAba===v?700:600,cursor:'pointer'}}>
              {lbl}{v==='lancadas' && filaNotas.length>0 ? ` · ${filaNotas.length} 📥` : ''}
            </button>
          ))}
        </div>

        <button style={{...s.nowBtn,padding:'10px 16px',fontSize:13,alignSelf:'flex-start'}} onClick={()=>setView('home')}>← Voltar</button>

        {notasAba==='nova' && (<>
        {/* Viagem × despesa: só faz sentido com a aba Viagem ligada — sem ela, a barra
            mostrava um botão "Despesa" sozinho. */}
        {ABA_VIAGEM_ATIVA && veiculosDB.length>0 && (
          <div style={{display:'flex',background:theme.divider,borderRadius:16,padding:4,gap:4}}>
            {ABA_VIAGEM_ATIVA && (
              <button style={{flex:1,background:notaTab==='viagem'?'#fff':'transparent',color:notaTab==='viagem'?theme.text:theme.textMuted,border:'none',borderRadius:12,padding:'10px 8px',fontSize:13,fontWeight:700,cursor:'pointer',boxShadow:notaTab==='viagem'?'0 2px 8px rgba(11,18,16,0.08)':'none'}}
                onClick={()=>setNotaTab('viagem')}>🚗 Viagem</button>
            )}
            <button style={{flex:1,background:notaTab==='despesa'?'#fff':'transparent',color:notaTab==='despesa'?theme.text:theme.textMuted,border:'none',borderRadius:12,padding:'10px 8px',fontSize:13,fontWeight:700,cursor:'pointer',boxShadow:notaTab==='despesa'?'0 2px 8px rgba(11,18,16,0.08)':'none'}}
              onClick={()=>setNotaTab('despesa')}>🧾 Despesa</button>
          </div>
        )}

        <div style={{background:theme.card,borderRadius:20,border:`1px solid ${theme.cardBorder}`,padding:16,boxShadow:'0 6px 20px rgba(11,18,16,0.05)'}}>
          {/* Foto da nota */}
          <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:6,fontFamily:"'Poppins',sans-serif"}}>FOTO DA NOTA</div>
          {/* Atalho do QR no topo. "sem internet" em vez de "com IA" porque é a verdade e
              é o que importa pro piloto: a leitura é feita no próprio aparelho, de graça,
              no meio do talhão onde não tem sinal. */}
          {!notaFotoPreview && (
            <button onClick={async()=>{
                const f = await abrirCamera()
                if (f) handleNotaFoto(f)
                else if (!cameraNativaDisponivel()) document.getElementById('nota-camera')?.click()
              }}
              style={{width:'100%',display:'flex',alignItems:'center',gap:11,marginBottom:12,textAlign:'left',
                background:theme.successBg,border:'1px solid #00A86B',borderRadius:16,padding:'12px 13px',cursor:'pointer'}}>
              <span style={{fontSize:24,lineHeight:1}}>🔳</span>
              <span style={{flex:1,minWidth:0}}>
                <span style={{display:'block',fontSize:13,fontWeight:800,color:'#00A86B'}}>Ler QR Code da nota</span>
                <span style={{display:'block',fontSize:11,color:theme.textMuted,marginTop:2,lineHeight:1.4}}>
                  Fotografe a nota com o QR à mostra — funciona sem internet
                </span>
              </span>
              <span style={{color:'#00A86B',fontSize:17,flexShrink:0}}>›</span>
            </button>
          )}

          {notaFotoPreview ? (
            <div style={{position:'relative',marginBottom:14}}>
              {String(notaFotoPreview).startsWith('pdf:') ? (
                <div style={{background:theme.bg,border:`1px solid ${theme.cardBorder2}`,borderRadius:14,padding:'22px 14px',textAlign:'center'}}>
                  <div style={{fontSize:30}}>📄</div>
                  <div style={{fontSize:12.5,color:theme.text,fontWeight:600,marginTop:6,wordBreak:'break-all'}}>{String(notaFotoPreview).slice(4)}</div>
                  <div style={{fontSize:10.5,color:theme.textFaint2,marginTop:3}}>PDF anexado</div>
                </div>
              ) : (
              // `contain`, não `cover`: com cover a prévia CORTAVA a nota na tela e dava a
              // impressão de que o app tinha cortado a foto — inclusive o QR sumia da
              // vista, mesmo estando inteiro no arquivo guardado.
              <img src={notaFotoPreview} alt="nota" style={{width:'100%',maxHeight:300,objectFit:'contain',background:theme.bg,borderRadius:14,display:'block'}}/>
              )}
              <button style={{position:'absolute',top:8,right:8,background:'rgba(11,18,16,0.65)',color:'#fff',border:'none',borderRadius:20,width:28,height:28,cursor:'pointer'}}
                onClick={()=>{setNotaFotoPreview(null);setNotaFotoFile(null);setNotaQr(null);setNotaOcr(null);setNotaFotoOriginal(null)
                  // Descarta o que ainda estiver lendo desta foto.
                  setNotaSefaz(null); setNotaLendoQr(false); setNotaOcrPct(null); leituraNotaRef.current++
                  soltarDadosDaFoto()}}>✕</button>
              {/* Discreto de propósito: o caminho normal é a foto entrar e pronto. */}
              {notaFotoOriginal && !String(notaFotoPreview).startsWith('pdf:') && (
                <button onClick={editarFotoNota}
                  style={{position:'absolute',left:8,bottom:8,background:'rgba(11,18,16,0.65)',color:'#fff',
                    border:'none',borderRadius:16,padding:'5px 11px',fontSize:11,fontWeight:600,cursor:'pointer'}}>
                  ✏️ Editar ou recortar
                </button>
              )}
            </div>
          ) : (
            // Área tracejada do modelo, mas com os três atalhos DENTRO: no celular, abrir
            // a câmera num toque é mais rápido que cair num seletor de arquivo.
            <div style={{border:`1.5px dashed ${theme.cardBorder2}`,borderRadius:16,padding:'13px 11px',marginBottom:14,background:theme.bg}}>
              <div style={{textAlign:'center',marginBottom:10}}>
                <div style={{fontSize:12.5,fontWeight:700,color:theme.textMuted}}>📎 Anexar comprovante</div>
                <div style={{fontSize:10.5,color:theme.textFaint2,marginTop:2}}>Opcional · foto ou PDF</div>
              </div>
              <div style={{display:'flex',gap:8}}>
                <button style={{flex:1,background:theme.successBg,color:'#00A86B',border:'none',borderRadius:12,padding:'11px 6px',fontSize:12,fontWeight:700,cursor:'pointer'}}
                  onClick={async()=>{
                    const f = await abrirCamera()
                    if (f) handleNotaFoto(f)
                    else if (!cameraNativaDisponivel()) document.getElementById('nota-camera')?.click()
                  }}>📸 Câmera</button>
                <button style={{flex:1,background:'#e6f1fb',color:'#2f6fed',border:'none',borderRadius:12,padding:'11px 6px',fontSize:12,fontWeight:700,cursor:'pointer'}}
                  onClick={async()=>{
                    const f = await abrirGaleria()
                    if (f) handleNotaFoto(f)
                    else if (!cameraNativaDisponivel()) document.getElementById('nota-galeria')?.click()
                  }}>🖼️ Galeria</button>
                <button style={{flex:1,background:theme.card,color:theme.textMuted,border:`1px solid ${theme.cardBorder2}`,borderRadius:12,padding:'11px 6px',fontSize:12,fontWeight:700,cursor:'pointer'}}
                  onClick={()=>document.getElementById('nota-pdf')?.click()}>📄 PDF</button>
              </div>
            </div>
          )}
          <input id="nota-camera" type="file" accept="image/*" capture="environment" style={{display:'none'}} onChange={e=>handleNotaFoto(e.target.files[0])}/>
          <input id="nota-galeria" type="file" accept="image/*" style={{display:'none'}} onChange={e=>handleNotaFoto(e.target.files[0])}/>
          <input id="nota-pdf" type="file" accept="application/pdf" style={{display:'none'}} onChange={e=>handleNotaFoto(e.target.files[0])}/>

          {notaLendoQr && (
            <div style={{fontSize:11.5,color:theme.textFaint2,marginBottom:14}}>🔎 Procurando o QR Code da nota...</div>
          )}
          {notaQr?.ok && (()=>{
            // Já lancei essa nota? Confere pela chave entre as últimas notas do piloto.
            // É uma checagem parcial de propósito — enquanto a chave não tiver coluna
            // própria, ela mora na observação e só dá pra olhar o que está carregado.
            // Inclui as guardadas sem sinal: lançar a mesma nota de novo enquanto a primeira
            // espera a internet seria duplicata do mesmo jeito.
            const naFila = filaNotas.find(i=>i.despesa.chave_acesso && i.despesa.chave_acesso===notaQr.chave)
            const jaLancada = minhasNotas.find(n=>n.chave_acesso===notaQr.chave || (n.observacao||'').includes(notaQr.chave))
              || (naFila && {data:naFila.despesa.data, valor:naFila.despesa.valor})
            // O QR atual não traz o dia; quando a SEFAZ responde, o dia vem dela.
            const diaEmissao = notaQr.dataEmissao || (notaSefaz?.ok ? notaSefaz.data : null)
            const temDia = !!diaEmissao
            const foraDoMes = !temDia && notaForm.data && !notaForm.data.startsWith(notaQr.mesEmissao)
            return (
              <div style={{background:theme.successBg,border:'1px solid #00A86B',borderRadius:14,padding:'11px 12px',marginBottom:14}}>
                <div style={{fontSize:11,fontWeight:800,color:'#00A86B',letterSpacing:.3,marginBottom:6}}>
                  ✅ LI O QR DESTA NOTA
                </div>
                <div style={{fontSize:11.5,color:theme.text,lineHeight:1.6}}>
                  <div>{notaQr.modelo==='65'?'Cupom fiscal':'Nota fiscal'} nº <b>{notaQr.numero}</b> · {notaQr.uf||'—'}</div>
                  <div>CNPJ <b>{notaQr.cnpjFormatado}</b></div>
                  <div>Emitida em <b>{temDia ? diaEmissao.split('-').reverse().join('/') : `${String(notaQr.mes).padStart(2,'0')}/${notaQr.ano}`}</b>{!temDia && ' (o QR não informa o dia)'}</div>
                  {notaQr.valor>0 && <div>Valor <b>R$ {notaQr.valor.toFixed(2).replace('.',',')}</b></div>}
                </div>
                {jaLancada && (
                  <div style={{marginTop:8,padding:'7px 9px',borderRadius:9,background:theme.warningBg,color:theme.warningText2||theme.warningText,fontSize:11.5,fontWeight:600,lineHeight:1.45}}>
                    ⚠️ Essa nota já foi lançada em {String(jaLancada.data||'').split('-').reverse().join('/')}
                    {jaLancada.valor?` (R$ ${Number(jaLancada.valor).toFixed(2).replace('.',',')})`:''}. Confere antes de lançar de novo.
                  </div>
                )}
                {foraDoMes && (
                  <div style={{marginTop:8,fontSize:11,color:theme.textFaint2,lineHeight:1.45}}>
                    A data preenchida está fora de {String(notaQr.mes).padStart(2,'0')}/{notaQr.ano}, que é quando a nota foi emitida.
                  </div>
                )}
                <button onClick={()=>{
                  const marca = `${notaQr.modelo==='65'?'NFC-e':'NFe'} nº ${notaQr.numero} · CNPJ ${notaQr.cnpjFormatado}`
                  setNotaForm(f=>({...f,
                    // A chave ganhou coluna própria: a trava de nota repetida passa a valer
                    // pra equipe toda, e não só pras notas carregadas nesta tela.
                    chave_acesso: notaQr.chave,
                    // Só preenche o que a nota REALMENTE informou. O QR versão 2 (o
                    // obrigatório hoje) não traz dia nem valor — inventar um dia a partir
                    // do mês seria dado errado numa prestação de contas.
                    data: notaQr.dataEmissao || f.data,
                    valor: notaQr.valor>0 ? String(notaQr.valor) : f.valor,
                    observacao: (f.observacao||'').includes(marca) ? f.observacao
                      : [f.observacao, marca].filter(Boolean).join('\n'),
                  }))
                  showToast('✅ Dados da nota preenchidos')
                }}
                  style={{width:'100%',marginTop:9,background:'#00A86B',color:'#fff',border:'none',borderRadius:11,padding:'9px',fontSize:12.5,fontWeight:700,cursor:'pointer'}}>
                  Usar estes dados
                </button>
              </div>
            )
          })()}
          {notaQr && !notaQr.ok && (
            <div style={{background:theme.bg,border:`1px solid ${theme.cardBorder2}`,borderRadius:12,padding:'9px 11px',marginBottom:14,fontSize:11.5,color:theme.textFaint2,lineHeight:1.45}}>
              {notaQr.motivo === 'não achei QR Code nessa foto' ? (
                <>
                  <b>Não achei o QR Code.</b> O quadradinho precisa aparecer <b>inteiro</b> na
                  foto, com os quatro cantos e sem dobra por cima — cupom amassado deforma o
                  código. Estique a nota e tire outra foto de perto, ou use a leitura do texto
                  aqui embaixo.
                </>
              ) : `Não deu pra usar o QR: ${notaQr.motivo}.`}
            </div>
          )}

          {/* Conferência na SEFAZ pela chave. Quando dá certo, é o valor oficial da nota e
              as caixas da leitura do texto (palpite) nem aparecem. */}
          {notaSefaz?.carregando && (
            <div style={{fontSize:11.5,color:theme.textFaint2,marginBottom:14}}>🔎 Conferindo a nota na SEFAZ...</div>
          )}
          {notaSefaz?.ok && (
            <div style={{background:notaSefaz.cancelada?theme.warningBg:theme.successBg,
              border:`1px solid ${notaSefaz.cancelada?(theme.warningText||'#c98a1c'):'#00A86B'}`,borderRadius:14,padding:'11px 12px',marginBottom:14}}>
              <div style={{fontSize:11,fontWeight:800,letterSpacing:.3,marginBottom:6,
                color:notaSefaz.cancelada?(theme.warningText2||theme.warningText):'#00A86B'}}>
                {notaSefaz.cancelada ? '⚠️ NOTA CANCELADA NA SEFAZ' : '✅ CONFERIDO NA SEFAZ'}
              </div>
              <div style={{fontSize:11.5,color:theme.text,lineHeight:1.6}}>
                {notaSefaz.emitente && <div>{notaSefaz.emitente}</div>}
                <div>Valor <b>R$ {notaSefaz.valor.toFixed(2).replace('.',',')}</b>
                  {notaSefaz.data && <> · emitida em <b>{notaSefaz.data.split('-').reverse().join('/')}</b></>}</div>
              </div>
              <div style={{fontSize:10.5,color:theme.textFaint2,marginTop:6,lineHeight:1.4}}>
                {notaSefaz.cancelada
                  ? 'O emissor cancelou esta nota: ela não vale como comprovante.'
                  : 'Valor e data preenchidos com o que está registrado na nota.'}
              </div>
            </div>
          )}
          {notaSefaz?.ok===false && (
            <div style={{fontSize:11,color:theme.textFaint2,marginBottom:12,lineHeight:1.45}}>
              Não deu pra conferir na SEFAZ ({notaSefaz.motivo}) — sigo pela leitura da foto.
            </div>
          )}

          {/* Leitura do texto impresso. Fica sob botão porque custa segundos e, na
              primeira vez, baixa o modelo de OCR — decisão do piloto, não do app. */}
          {notaFotoFile && !notaOcr && notaOcrPct===null && !notaSefaz?.ok && !notaSefaz?.carregando && (
            <button onClick={()=>lerTextoDaNota()}
              style={{width:'100%',background:theme.bg,color:theme.textMuted,border:`1px solid ${theme.cardBorder2}`,borderRadius:12,
                padding:'10px',fontSize:12.5,fontWeight:600,cursor:'pointer',marginBottom:14}}>
              🔎 Ler valor e data do texto da nota
            </button>
          )}
          {notaOcrPct!==null && (
            <div style={{marginBottom:14}}>
              <div style={{fontSize:11.5,color:theme.textFaint2,marginBottom:5}}>Lendo o texto da nota... {notaOcrPct}%</div>
              <div style={{height:5,background:theme.divider,borderRadius:20,overflow:'hidden'}}>
                <div style={{height:'100%',width:`${notaOcrPct}%`,background:'#00A86B',borderRadius:20,transition:'width .3s'}}/>
              </div>
            </div>
          )}
          {!notaSefaz?.ok && notaOcr?.ok && (notaOcr.valor>0 || notaOcr.data) && (()=>{
            // Quando o valor veio de fonte duvidosa (subtotal, ou deduzido), o aviso precisa
            // ser mais forte que o "confira" de sempre — o piloto tem que olhar esse número.
            const ressalva = (notaOcr.avisos||[]).find(a=>/SUBTOTAL|deduzido|segurança/i.test(a))
            return (
              <div style={{background: ressalva?theme.warningBg:theme.successBg,
                border:`1px solid ${ressalva?(theme.warningText||'#c98a1c'):'#00A86B'}`,
                borderRadius:12,padding:'10px 11px',marginBottom:14,fontSize:11.5,lineHeight:1.55,
                color: ressalva?(theme.warningText2||theme.warningText):theme.text}}>
                {ressalva ? '⚠️' : '✍️'} Preenchi {[notaOcr.valor>0?'o valor':null, notaOcr.data?'a data':null].filter(Boolean).join(' e ')} pela
                leitura da nota. <b>Confira antes de salvar</b> — os campos continuam editáveis.
                {ressalva && <div style={{marginTop:5,fontWeight:700}}>Atenção: {ressalva}.</div>}
              </div>
            )
          })()}
          {!notaSefaz?.ok && notaOcr && (()=>{
            const achou = [notaOcr.valor>0?'valor':null, notaOcr.data?'data':null, notaOcr.chave?'chave':null].filter(Boolean)
            if (!achou.length) return (
              <div style={{background:theme.bg,border:`1px solid ${theme.cardBorder2}`,borderRadius:12,padding:'9px 11px',marginBottom:14,fontSize:11.5,color:theme.textFaint2,lineHeight:1.45}}>
                Não consegui tirar nada do texto{notaOcr.avisos?.length?` (${notaOcr.avisos[0]})`:''}. Preencha na mão — a foto foi guardada do mesmo jeito.
              </div>
            )
            return (
              <div style={{background:theme.successBg,border:'1px solid #00A86B',borderRadius:14,padding:'11px 12px',marginBottom:14}}>
                <div style={{fontSize:11,fontWeight:800,color:'#00A86B',letterSpacing:.3,marginBottom:6}}>🔎 LI DO TEXTO DA NOTA</div>
                <div style={{fontSize:11.5,color:theme.text,lineHeight:1.6}}>
                  {notaOcr.valor>0 && <div>Valor <b>R$ {notaOcr.valor.toFixed(2).replace('.',',')}</b></div>}
                  {notaOcr.data && <div>Data <b>{notaOcr.data.split('-').reverse().join('/')}</b></div>}
                  {notaOcr.chave && <div>CNPJ <b>{notaOcr.cnpjFormatado}</b> · nota nº <b>{notaOcr.numero}</b></div>}
                </div>
                <div style={{fontSize:10.5,color:theme.textFaint2,marginTop:6,lineHeight:1.4}}>
                  Leitura automática erra às vezes — confira antes de salvar.
                </div>
                <button onClick={()=>{
                  setNotaForm(f=>({...f,
                    valor: notaOcr.valor>0 ? String(notaOcr.valor) : f.valor,
                    data: notaOcr.data || f.data,
                    chave_acesso: notaOcr.chave || f.chave_acesso,
                    observacao: notaOcr.chave && !(f.observacao||'').includes(String(notaOcr.numero))
                      ? [f.observacao, `NFe nº ${notaOcr.numero} · CNPJ ${notaOcr.cnpjFormatado}`].filter(Boolean).join('\n')
                      : f.observacao,
                  }))
                  showToast('✅ Preenchido — confira o valor')
                }}
                  style={{width:'100%',marginTop:9,background:'#00A86B',color:'#fff',border:'none',borderRadius:11,padding:'9px',fontSize:12.5,fontWeight:700,cursor:'pointer'}}>
                  Usar ({achou.join(' e ')})
                </button>
              </div>
            )
          })()}

          {(notaTab==='despesa' || veiculosDB.length===0) && (
            <>
              {/* Categoria */}
              <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:6,fontFamily:"'Poppins',sans-serif"}}>CATEGORIA</div>
              {/* Grade de 4 colunas com o ícone em cima do nome. Em 2 colunas o nome
                  cabia ao lado do ícone; em 4 não cabe, então empilha — é também o que
                  deixa o alvo do dedo maior, que é o que importa no campo. */}
              <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:7,marginBottom:14}}>
                {CATEGORIA_DESPESA_OPTS.map(([cat,ic])=>{
                  const sel = notaForm.categoria===cat
                  return (
                    <button key={cat} type="button"
                      style={{background: sel?'#00A86B':theme.bg, color: sel?'#fff':theme.text,
                        border:`1px solid ${sel?'#00A86B':theme.cardBorder2}`, borderRadius:14, padding:'10px 3px',
                        cursor:'pointer', display:'flex', flexDirection:'column', alignItems:'center', gap:4, minWidth:0}}
                      onClick={()=>setNotaForm(f=>({...f,categoria:cat}))}>
                      <span style={{fontSize:19,lineHeight:1}}>{ic}</span>
                      <span style={{fontSize:9.5,fontWeight:700,lineHeight:1.15,textAlign:'center',
                        overflowWrap:'anywhere',hyphens:'auto'}}>{cat}</span>
                    </button>
                  )
                })}
              </div>

              {/* Valor + data */}
              <div style={{display:'flex',gap:10,marginBottom:14}}>
                <div style={{flex:1}}>
                  <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:6,fontFamily:"'Poppins',sans-serif"}}>VALOR (R$)</div>
                  <input type="number" style={sw.fi} placeholder="0,00" value={notaForm.valor} onChange={e=>setNotaForm(f=>({...f,valor:e.target.value}))}/>
                </div>
                <div style={{flex:1}}>
                  <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:6,fontFamily:"'Poppins',sans-serif"}}>DATA</div>
                  <input type="date" style={sw.fi} value={notaForm.data} onChange={e=>setNotaForm(f=>({...f,data:e.target.value}))}/>
                </div>
              </div>
            </>
          )}

          {/* Veículo / Viagem — aba dedicada */}
          {notaTab==='viagem' && veiculosDB.length>0 && (
            <div style={{marginBottom:14}}>
              <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:6,fontFamily:"'Poppins',sans-serif"}}>VEÍCULO</div>
              <select style={{...sw.fs,marginBottom:8}} value={notaForm.veiculo_id}
                onChange={e=>{
                  const v = veiculosDB.find(x=>x.id===e.target.value)
                  setNotaForm(f=>({...f,veiculo_id:e.target.value,km_inicial:v?String(v.km_atual||0):''}))
                }}>
                <option value="">Selecione o veículo...</option>
                {veiculosDB.map(v=><option key={v.id} value={v.id}>{v.placa} — {v.marca} {v.modelo}</option>)}
              </select>
              {notaForm.veiculo_id && (
                <div style={{display:'flex',gap:10,marginBottom:4}}>
                  <div style={{flex:1}}>
                    <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:6,fontFamily:"'Poppins',sans-serif"}}>KM INICIAL</div>
                    <input type="number" style={sw.fi} placeholder="0" value={notaForm.km_inicial} onChange={e=>setNotaForm(f=>({...f,km_inicial:e.target.value}))}/>
                  </div>
                  <div style={{flex:1}}>
                    <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:6,fontFamily:"'Poppins',sans-serif"}}>KM FINAL</div>
                    <input type="number" style={sw.fi} placeholder="0" value={notaForm.km_final} onChange={e=>setNotaForm(f=>({...f,km_final:e.target.value}))}/>
                  </div>
                </div>
              )}
              {notaForm.veiculo_id && (
                <div style={{marginBottom:10}}>
                  <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:6,fontFamily:"'Poppins',sans-serif"}}>GASTOS DESSA VIAGEM (OPCIONAL)</div>
                  <div style={{display:'flex',flexWrap:'wrap',gap:6,marginBottom:8}}>
                    {CATEGORIA_DESPESA_OPTS.map(([cat,ic])=>(
                      <button key={cat} type="button" style={{background:theme.bg,color:theme.text,border:'none',borderRadius:14,padding:'8px 12px',fontSize:12,fontWeight:600,cursor:'pointer',display:'flex',alignItems:'center',gap:5}}
                        onClick={()=>addItemViagem(cat)}>+ {ic} {cat}</button>
                    ))}
                  </div>
                  {notaForm.itensViagem.map(item=>{
                    const ic = iconeCategoria(item.categoria)
                    return (
                      <div key={item.id} style={{marginBottom:8}}>
                        <div style={{display:'flex',gap:8,alignItems:'center'}}>
                          <div style={{flex:'0 0 auto',fontSize:12,fontWeight:600,color:theme.text,whiteSpace:'nowrap'}}>{ic} {item.categoria}</div>
                          <input type="number" style={{...sw.fi,flex:1}} placeholder="Valor (R$)" value={item.valor} onChange={e=>updateItemViagem(item.id,e.target.value)}/>
                          <button type="button" style={{background:'#fdecec',color:theme.dangerText,border:'none',borderRadius:12,width:34,height:34,flexShrink:0,cursor:'pointer'}} onClick={()=>removeItemViagem(item.id)}>🗑️</button>
                        </div>
                        {item.categoria==='Gasolina' && notaForm.km_inicial!=='' && notaForm.km_final!=='' && (
                          <div style={{fontSize:11,color:theme.textFaint2,marginTop:3}}>🔢 Km {notaForm.km_inicial} → {notaForm.km_final}</div>
                        )}
                      </div>
                    )
                  })}
                  <div style={{fontSize:11,color:theme.textFaint2,marginTop:2}}>Cada item lançado aqui já fica vinculado a essa viagem (veículo/OS) automaticamente.</div>
                </div>
              )}
              <div style={{marginTop:4}}>
                <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:6,fontFamily:"'Poppins',sans-serif"}}>DATA</div>
                <input type="date" style={sw.fi} value={notaForm.data} onChange={e=>setNotaForm(f=>({...f,data:e.target.value}))}/>
              </div>
            </div>
          )}

          {/* Ordem de serviço */}
          <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:6,fontFamily:"'Poppins',sans-serif"}}>ORDEM DE SERVIÇO (OPCIONAL)</div>
          {osModo==='lista' ? (
            <select style={{...sw.fs,marginBottom:4}} value={notaForm.ordem_servico}
              onChange={e=>{
                if(e.target.value==='__outro__'){ setOsModo('outro'); setNotaForm(f=>({...f,ordem_servico:''})); return }
                // Se essa OS veio de um agendamento com carro já definido pelo admin, associa
                // automaticamente — o piloto não precisa lembrar/escolher de novo.
                const agAssociado = minhaAgenda.find(a=>a.ordem_servico===e.target.value && a.veiculo_id)
                setNotaForm(f=>({...f,ordem_servico:e.target.value,veiculo_id:agAssociado?agAssociado.veiculo_id:f.veiculo_id}))
              }}>
              <option value="">Nenhuma / não vincular a um voo</option>
              {osOpcoes.map(r=>(
                <option key={r.id} value={r.ordem_servico}>OS {r.ordem_servico} — {r.cliente||'—'} / {r.fazenda||'—'}{onSwitchMode?` · ${r.piloto_nome||'—'}`:''} ({new Date(r.dt_inicio||r.created_at).toLocaleDateString('pt-BR')})</option>
              ))}
              <option value="__outro__">🔎 Outra OS (digitar manualmente)...</option>
            </select>
          ) : (
            <div style={{display:'flex',gap:8,marginBottom:4}}>
              <input style={{...sw.fi,flex:1}} placeholder="Ex: 132134b" value={notaForm.ordem_servico} onChange={e=>setNotaForm(f=>({...f,ordem_servico:e.target.value}))}/>
              <button type="button" style={{background:theme.bg,color:theme.textMuted,border:'none',borderRadius:14,padding:'0 14px',fontSize:12,fontWeight:600,cursor:'pointer'}} onClick={()=>{setOsModo('lista');setNotaForm(f=>({...f,ordem_servico:''}))}}>📋 Lista</button>
            </div>
          )}
          <div style={{fontSize:11,color:theme.textFaint2,marginBottom:14}}>{onSwitchMode?'Voos recentes de todos os pilotos aparecem na lista':'Voos recentes seus aparecem na lista'} — ou digite a OS manualmente</div>

          {/* Tipo de combustível — só aparece quando a categoria é Combustível. O mesmo
              abastecimento leva diesel pra camionete e gasolina pro gerador ou pro drone,
              e sem separar não dá pra saber quanto cada um consome. */}
          {/* Pode marcar mais de um: no mesmo cupom vai diesel pra picape e gasolina pro
              gerador (pedido do Pastor). Grava "Diesel + Gasolina" no mesmo campo. */}
          {notaForm.categoria==='Combustível' && (()=>{
            const marcados = tiposDoCombustivel(notaForm.tipo_combustivel)
            return (
            <>
              <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:6,fontFamily:"'Poppins',sans-serif"}}>TIPO DE COMBUSTÍVEL</div>
              <div style={{display:'flex',gap:7,marginBottom:6,flexWrap:'wrap'}}>
                {TIPOS_COMBUSTIVEL.map(t=>{
                  const marcado = marcados.includes(t)
                  return (
                    <button key={t} onClick={()=>setNotaForm(f=>{
                        const atuais = tiposDoCombustivel(f.tipo_combustivel)
                        return {...f, tipo_combustivel: juntarCombustiveis(atuais.includes(t) ? atuais.filter(x=>x!==t) : [...atuais, t])}
                      })}
                      style={{flex:'1 1 70px',background: marcado?'#00A86B':theme.card,
                        color: marcado?'#fff':theme.textMuted,
                        border:`1px solid ${marcado?'#00A86B':theme.cardBorder2}`,
                        borderRadius:12,padding:'10px 6px',fontSize:12,fontWeight:700,cursor:'pointer'}}>{t}</button>
                  )
                })}
              </div>
              <div style={{fontSize:11,color:theme.textFaint2,marginBottom:marcados.length>1?10:14}}>Pode marcar mais de um — ex.: diesel na picape e gasolina no gerador.</div>
              {/* Com mais de um tipo, quanto foi de cada — o Pastor precisa saber quanto cada
                  um consome. A soma tem que bater com o valor da nota (ver conferirDivisao). */}
              {marcados.length>1 && (()=>{
                const lerV = t => parseFloat(String(t ?? '').replace(',', '.'))
                const digitados = notaForm.combustivel_valores || {}
                const soma = Math.round(marcados.reduce((a,t)=>a+(lerV(digitados[t])||0),0)*100)/100
                const total = lerV(notaForm.valor)
                const vazios = marcados.filter(t=>!(lerV(digitados[t])>0))
                const falta = total>0 ? Math.round((total-soma)*100)/100 : null
                const reais = v => 'R$ '+v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})
                return (
                  <div style={{background:theme.bg,border:`1px solid ${theme.cardBorder2}`,borderRadius:14,padding:'10px 12px 12px',marginBottom:14}}>
                    <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:8,fontFamily:"'Poppins',sans-serif"}}>QUANTO FOI DE CADA?</div>
                    {marcados.map(t=>(
                      <div key={t} style={{display:'flex',alignItems:'center',gap:10,marginBottom:8}}>
                        <div style={{width:74,fontSize:13,fontWeight:600,color:theme.text,flexShrink:0}}>{t}</div>
                        <input type="number" inputMode="decimal" style={sw.fi} placeholder="0,00" value={digitados[t]||''}
                          onChange={e=>{ const v = e.target.value; setNotaForm(f=>({...f,combustivel_valores:{...(f.combustivel_valores||{}),[t]:v}})) }}/>
                      </div>
                    ))}
                    {total>0 ? (
                      Math.abs(falta)<0.01
                        ? <div style={{fontSize:11.5,fontWeight:600,color:'#00875A'}}>✓ Soma {reais(soma)} — bate com o valor da nota</div>
                        : falta>0
                          ? <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}>
                              <span style={{fontSize:11.5,fontWeight:600,color:theme.warningText2||theme.warningText}}>Faltam {reais(falta)} pra fechar {reais(total)}</span>
                              {/* Um campo vazio só: o resto é dele — um toque em vez de fazer a conta. */}
                              {vazios.length===1 && (
                                <button onClick={()=>setNotaForm(f=>({...f,combustivel_valores:{...(f.combustivel_valores||{}),[vazios[0]]:falta.toFixed(2)}}))}
                                  style={{background:theme.card,color:'#00A86B',border:'1px solid #00A86B',borderRadius:9,padding:'5px 9px',fontSize:11,fontWeight:700,cursor:'pointer'}}>
                                  Usar {reais(falta)} em {vazios[0]}
                                </button>
                              )}
                            </div>
                          : <div style={{fontSize:11.5,fontWeight:600,color:theme.dangerText}}>Passou {reais(-falta)} do valor da nota ({reais(total)})</div>
                    ) : (
                      <div style={{fontSize:11.5,color:theme.textMuted}}>Sem o valor da nota, ele vai ser a soma: {reais(soma)}</div>
                    )}
                  </div>
                )
              })()}
            </>
            )
          })()}

          {/* Forma de pagamento. O piloto paga na hora, com cartão da empresa — isto não é
              "a pagar", é o registro de COMO saiu, pro financeiro bater com a fatura. */}
          <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:6,fontFamily:"'Poppins',sans-serif"}}>FORMA DE PAGAMENTO</div>
          <div style={{display:'flex',gap:7,marginBottom:notaForm.forma_pagamento==='Cartão'?10:14}}>
            {[['Pix','💠'],['Cartão','💳'],['Dinheiro','💵'],['Boleto','🧾']].map(([fp,ic])=>(
              <button key={fp} onClick={()=>setNotaForm(f=>({...f,forma_pagamento: f.forma_pagamento===fp?'':fp, cartao: fp==='Cartão'?f.cartao:''}))}
                style={{flex:1,background: notaForm.forma_pagamento===fp?'#00A86B':theme.card,
                  color: notaForm.forma_pagamento===fp?'#fff':theme.textMuted,
                  border:`1px solid ${notaForm.forma_pagamento===fp?'#00A86B':theme.cardBorder2}`,
                  borderRadius:12,padding:'10px 4px',fontSize:11.5,fontWeight:700,cursor:'pointer'}}>
                <div style={{fontSize:15}}>{ic}</div>{fp}
              </button>
            ))}
          </div>
          {notaForm.forma_pagamento==='Cartão' && (()=>{
            // Sugere os cartões que o próprio piloto já usou, em vez de exigir um cadastro
            // novo: a lista se forma sozinha com o uso e evita digitar errado toda vez.
            const jaUsados = [...new Set(minhasNotas.map(n=>n.cartao).filter(Boolean))]
            return (
              <>
                <input list="cartoes-usados" style={{...sw.fi,marginBottom:jaUsados.length?6:14}} placeholder="Qual cartão? Ex: Final 4321, Cartão do Wallace"
                  value={notaForm.cartao} onChange={e=>setNotaForm(f=>({...f,cartao:e.target.value}))}/>
                <datalist id="cartoes-usados">{jaUsados.map(c=><option key={c} value={c}/>)}</datalist>
                {jaUsados.length>0 && (
                  <div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:14}}>
                    {jaUsados.slice(0,4).map(c=>(
                      <button key={c} onClick={()=>setNotaForm(f=>({...f,cartao:c}))}
                        style={{background:theme.bg,color:theme.textMuted,border:`1px solid ${theme.cardBorder2}`,borderRadius:20,
                          padding:'5px 11px',fontSize:11,fontWeight:600,cursor:'pointer'}}>{c}</button>
                    ))}
                  </div>
                )}
              </>
            )
          })()}

          {/* Observação */}
          <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:6,fontFamily:"'Poppins',sans-serif"}}>OBSERVAÇÃO (OPCIONAL)</div>
          <input style={{...sw.fi,marginBottom:16}} placeholder="Ex: almoço com equipe" value={notaForm.observacao} onChange={e=>setNotaForm(f=>({...f,observacao:e.target.value}))}/>

          <button style={{...sw.btnG,opacity:notaSaving?.7:1}} disabled={notaSaving} onClick={salvarNota}>
            {notaSaving?'Salvando...':(notaForm.categoria||notaForm.valor)?'💾 Salvar Nota':'💾 Salvar'}
          </button>
        </div>

        </>)}

        {/* Notas lançadas — no modelo que o Ricardo mandou (04/10/2026): resumo do mês, gráfico
            de gastos por mês, categorias com cor, período e a lista. */}
        {notasAba==='lancadas' && (()=>{
          // Mês da nota pela data da despesa; nota sem data cai no mês em que foi lançada
          // (sem isso ela só apareceria em "Todos os meses").
          const chaveMes = n => {
            const x = n.data ? dataLocal(n.data) : n.created_at ? new Date(n.created_at) : null
            return x && !isNaN(x) ? isoLocal(x).slice(0,7) : ''
          }
          const nomeMes = k => {
            const [a,m] = k.split('-').map(Number)
            const t = new Date(a, m-1, 1).toLocaleDateString('pt-BR',{month:'long',year:'numeric'})
            return t.charAt(0).toUpperCase() + t.slice(1)
          }
          const mesAtual = hojeISO().slice(0,7)
          // Meses que têm nota, mais o corrente — mesmo vazio, é o que o piloto procura primeiro.
          const meses = [...new Set([mesAtual, ...minhasNotas.map(chaveMes).filter(Boolean)])].sort().reverse()
          const doPeriodo = minhasNotas.filter(n => notaMes==='todos' || chaveMes(n)===notaMes)
          const notasVisiveis = doPeriodo.filter(n=>notaFiltroCat==='todas' || n.categoria===notaFiltroCat)
          const totalVisivel = notasVisiveis.reduce((a,n)=>a+(parseFloat(n.valor)||0),0)
          // Só mostra chip de categoria que realmente aparece no período — lista de 8
          // botões num celular, com 6 deles zerados, é ruído.
          const catsNoPeriodo = [...new Set(doPeriodo.map(n=>n.categoria).filter(Boolean))]
          const nMes = v => v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})
          const VERDE = '#16A05D', VERDE_BARRA = '#3DC285', LARANJA = '#FA7B52'
          const subtitulo = n => n.observacao || (n.ordem_servico ? `OS ${n.ordem_servico}` : '')
            || (n.veiculo_id ? `🚗 ${veiculosDB.find(v=>v.id===n.veiculo_id)?.placa||''}` : '') || n.forma_pagamento || ''
          const iconeCalendario = (cor, t = 15) => (
            <svg width={t} height={t} viewBox="0 0 24 24" fill="none" stroke={cor} strokeWidth="2.1" strokeLinecap="round" style={{flexShrink:0}}>
              <rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>
            </svg>
          )
          const seta = (cor, t = 15) => (
            <svg width={t} height={t} viewBox="0 0 24 24" fill="none" stroke={cor} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6"/></svg>
          )
          // Selo da conferência do financeiro — o "Pago"/"Pendente" do modelo (o banco não
          // guarda pagamento; a conferência é o que existe, e o Ricardo aprovou assim).
          const selo = conferido => (
            <span style={{display:'inline-flex',alignItems:'center',gap:4,fontSize:11,fontWeight:600,borderRadius:20,padding:'3px 9px 3px 5px',whiteSpace:'nowrap',
              background: conferido ? '#E3F7EC' : '#FFF1E4', color: conferido ? '#138A55' : '#D9700A'}}>
              {conferido
                ? <svg width="14" height="14" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill={VERDE}/><path d="M7 12.4l3.3 3.3L17 9" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
                : <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#F08A1C" strokeWidth="2.4" strokeLinecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M12 7v5.3l3.3 2"/></svg>}
              {conferido ? 'Conferido' : 'A conferir'}
            </span>
          )

          // Gráfico: os últimos N meses até o atual, com o que o financeiro já conferiu (verde)
          // e o que ainda falta conferir (laranja). O modelo tinha "Recebido × Gasto", mas o
          // banco não guarda dinheiro recebido pelo piloto — por isso as duas cores contam a
          // conferência, o mesmo critério do selo de cada nota.
          const ABREV = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']
          const [anoAtual, numMesAtual] = mesAtual.split('-').map(Number)
          const grafico = Array.from({length:notaGrafMeses}, (_, i) => {
            const d = new Date(anoAtual, numMesAtual - 1 - (notaGrafMeses - 1 - i), 1)
            const k = isoLocal(d).slice(0,7)
            const doMes = minhasNotas.filter(n => chaveMes(n) === k)
            const soma = l => l.reduce((a,n)=>a+(parseFloat(n.valor)||0),0)
            return { k, rotulo: ABREV[d.getMonth()], conferido: soma(doMes.filter(n=>n.conferido)), aConferir: soma(doMes.filter(n=>!n.conferido)) }
          })
          const maior = Math.max(0, ...grafico.flatMap(g => [g.conferido, g.aConferir]))
          // Escala redonda em três faixas (0 · 1.000 · 2.000 · 3.000), como no modelo.
          const passo = (() => {
            if (maior <= 0) return 1
            const bruto = maior / 3, pot = 10 ** Math.floor(Math.log10(bruto)), m = bruto / pot
            return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * pot
          })()
          const ALTURA = 112, FOLGA = 18     // px das barras; folga em cima pro número da maior
          // Com 12 meses não cabe número em toda barra num celular: fica só no mês escolhido.
          const comNumero = g => notaGrafMeses <= 6 || g.k === notaMes
          const nBarra = v => Math.round(v).toLocaleString('pt-BR')
          const tamValor = nMes(totalVisivel).length > 8 ? 16 : nMes(totalVisivel).length > 6 ? 18 : 21
          return (
        <div>
          <div style={{display:'flex',alignItems:'center',gap:6,fontSize:12.5,color:theme.textMuted,fontWeight:600}}>
            <svg width="16" height="16" viewBox="0 0 24 24" style={{flexShrink:0}}>
              <path d="M5 6.5 15.6 3.3l1.2 3.2" fill="none" stroke={theme.textMuted} strokeWidth="2" strokeLinejoin="round"/>
              <rect x="2.5" y="6.5" width="19" height="14" rx="2.6" fill={theme.textMuted}/>
              <rect x="14.6" y="11.3" width="7" height="4.4" rx="1.6" fill={theme.card}/>
            </svg>
            Financeiro
          </div>
          <div style={{fontSize:24,fontWeight:800,color:theme.text,fontFamily:"'Poppins',sans-serif",margin:'2px 0 12px'}}>Notas lançadas</div>

          {/* Lançadas sem sinal: ficam no aparelho e sobem sozinhas quando a internet voltar.
              Ficam fora do total abaixo de propósito — ainda não estão no sistema. */}
          {filaNotas.length>0 && (
            <div style={{background:theme.warningBg,border:`1px solid ${theme.warningText||'#c98a1c'}`,borderRadius:16,padding:'12px 14px',marginBottom:14}}>
              <div style={{fontSize:11,fontWeight:800,letterSpacing:.3,color:theme.warningText2||theme.warningText}}>
                📥 {filaNotas.length===1 ? '1 NOTA GUARDADA NO APARELHO' : `${filaNotas.length} NOTAS GUARDADAS NO APARELHO`}
              </div>
              <div style={{fontSize:11,color:theme.textMuted,marginTop:3,lineHeight:1.45}}>
                Sobem sozinhas quando a internet voltar. Não desinstale o app antes disso.
              </div>
              {filaNotas.map(i=>(
                <div key={i.id} style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,marginTop:9,paddingTop:9,borderTop:`1px solid ${theme.cardBorder2}`}}>
                  <div style={{minWidth:0}}>
                    <div style={{fontWeight:600,fontSize:12.5,color:theme.text}}>
                      {iconeCategoria(i.despesa.categoria)} {i.despesa.categoria} · R$ {Number(i.despesa.valor).toFixed(2)}
                    </div>
                    <div style={{fontSize:10.5,color:theme.textFaint2,marginTop:1}}>
                      {fmtData(i.despesa.data)}{i.foto?' · com foto':''}{i.erro?'':' · aguardando sinal'}
                    </div>
                    {i.erro && <div style={{fontSize:10.5,fontWeight:600,marginTop:2,color:theme.warningText2||theme.warningText}}>Não subiu: {i.erro}</div>}
                  </div>
                  {i.erro && (
                    <div style={{display:'flex',flexDirection:'column',gap:4,flexShrink:0}}>
                      <button onClick={async()=>{ await guardarNaFila({...i, erro:null}); await atualizarFila(); sincronizarFila() }}
                        style={{background:theme.card,color:'#00A86B',border:'1px solid #00A86B',borderRadius:9,padding:'5px 9px',fontSize:10.5,fontWeight:700,cursor:'pointer'}}>Tentar de novo</button>
                      <button onClick={()=>setConfirmDialog({
                          message:`Descartar a nota de ${i.despesa.categoria} (R$ ${Number(i.despesa.valor).toFixed(2)})? Ela não chegou ao sistema e vai ser apagada do aparelho.`,
                          onConfirm: async()=>{ await removerDaFila(i.id); await atualizarFila() }})}
                        style={{background:theme.card,color:theme.textMuted,border:`1px solid ${theme.cardBorder2}`,borderRadius:9,padding:'5px 9px',fontSize:10.5,fontWeight:700,cursor:'pointer'}}>Descartar</button>
                    </div>
                  )}
                </div>
              ))}
              {filaNotas.some(i=>!i.erro) && (
                <button onClick={()=>{ if(!navigator.onLine){ showToast('Ainda sem internet — a nota sobe sozinha quando o sinal voltar') } else sincronizarFila() }}
                  style={{width:'100%',marginTop:10,background:'#00A86B',color:'#fff',border:'none',borderRadius:11,padding:'9px',fontSize:12.5,fontWeight:700,cursor:'pointer'}}>
                  Enviar agora
                </button>
              )}
            </div>
          )}

          {/* Resumo do mês. O lado esquerdo parte de 140 px (o rótulo pode quebrar, o valor
              não), o que deixa o mês do lado até em celular de 360 px; mais estreito que isso,
              o mês desce pra linha de baixo. */}
          <div style={{background:'#EFFAF4',border:'1px solid #CBEBD9',borderRadius:20,padding:'14px 12px',marginBottom:12,
            display:'flex',alignItems:'center',flexWrap:'wrap',columnGap:8,rowGap:10}}>
            <div style={{display:'flex',alignItems:'center',gap:8,flex:'1 1 140px',minWidth:0}}>
              <span style={{width:42,height:42,borderRadius:'50%',background:'#D3F1E1',display:'inline-flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                <svg width="22" height="22" viewBox="0 0 24 24">
                  <path d="M11.5 12.5V4A8.5 8.5 0 1 0 20 12.5Z" fill={VERDE}/>
                  <path d="M12.9 11.1V2.6A8.5 8.5 0 0 1 21.4 11.1Z" fill={VERDE} opacity=".72"/>
                </svg>
              </span>
              <div style={{minWidth:0}}>
                <div style={{fontSize:11,color:theme.textMuted,fontWeight:500,lineHeight:1.3}}>
                  {notaFiltroCat!=='todas' ? `${notaFiltroCat} em R$` : notaMes==='todos' ? 'Total em R$' : 'Total do mês em R$'}
                </div>
                <div style={{fontSize:tamValor,fontWeight:800,color:VERDE,fontFamily:"'Poppins',sans-serif",lineHeight:1.2,whiteSpace:'nowrap'}}>
                  <span style={{fontSize:Math.round(tamValor*.64)}}>R$ </span>{nMes(totalVisivel)}
                </div>
              </div>
            </div>
            <div style={{display:'flex',alignItems:'center',gap:6,borderLeft:'1px solid #CBEBD9',paddingLeft:9,flex:'0 0 auto'}}>
              {iconeCalendario(VERDE,18)}
              <div>
                <div style={{fontSize:12,fontWeight:600,color:theme.text,whiteSpace:'nowrap'}}>{notaMes==='todos' ? 'Todos os meses' : nomeMes(notaMes)}</div>
                <div style={{fontSize:11,color:theme.textMuted,marginTop:1,whiteSpace:'nowrap'}}>
                  {notasVisiveis.length} {notasVisiveis.length===1?'nota lançada':'notas lançadas'}
                </div>
              </div>
            </div>
          </div>

          {/* Gastos por mês. Tocar num mês escolhe o período lá embaixo. */}
          <div style={{background:theme.card,border:`1px solid ${theme.cardBorder}`,borderRadius:20,padding:'14px 14px 10px',marginBottom:12,boxShadow:'0 2px 10px rgba(11,18,16,.04)'}}>
            <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8}}>
              <div style={{fontSize:15,fontWeight:700,color:theme.text,fontFamily:"'Poppins',sans-serif"}}>Gastos por mês</div>
              <div style={{position:'relative',flexShrink:0}}>
                <select value={notaGrafMeses} onChange={e=>setNotaGrafMeses(Number(e.target.value))}
                  style={{appearance:'none',WebkitAppearance:'none',border:'none',background:'transparent',color:theme.textMuted,
                    fontSize:12,fontWeight:600,padding:'4px 20px 4px 4px',cursor:'pointer',outline:'none'}}>
                  {[3,6,12].map(n=><option key={n} value={n}>Últimos {n} meses</option>)}
                </select>
                <span style={{position:'absolute',right:2,top:'50%',transform:'translateY(-50%)',pointerEvents:'none',display:'flex'}}>{seta(theme.textMuted,14)}</span>
              </div>
            </div>
            <div style={{display:'flex',gap:14,fontSize:11.5,color:theme.textMuted,margin:'4px 0 8px'}}>
              {[[VERDE_BARRA,'Conferido'],[LARANJA,'A conferir']].map(([c,l])=>(
                <span key={l} style={{display:'inline-flex',alignItems:'center',gap:6}}><span style={{width:9,height:9,borderRadius:'50%',background:c}}/>{l}</span>
              ))}
            </div>
            {maior<=0 ? (
              <div style={{textAlign:'center',fontSize:12.5,color:theme.textMuted,padding:'26px 0'}}>Nenhuma nota nos últimos {notaGrafMeses} meses</div>
            ) : (
              <div style={{display:'flex',gap:6}}>
                <div style={{position:'relative',width:30,height:ALTURA+FOLGA,flexShrink:0}}>
                  {[0,1,2,3].map(i=>(
                    <div key={i} style={{position:'absolute',right:0,bottom:i*ALTURA/3-6,fontSize:10,lineHeight:'12px',color:theme.textFaint2}}>
                      {(passo*i).toLocaleString('pt-BR',{maximumFractionDigits:1})}
                    </div>
                  ))}
                </div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{position:'relative',height:ALTURA+FOLGA}}>
                    {[0,1,2,3].map(i=>(
                      <div key={i} style={{position:'absolute',left:0,right:0,bottom:i*ALTURA/3,borderTop:`1px ${i===0?'solid':'dashed'} ${theme.cardBorder}`}}/>
                    ))}
                    <div style={{position:'absolute',inset:0,display:'flex'}}>
                      {grafico.map(g=>{
                        const escolhido = g.k===notaMes
                        const hC = g.conferido/(passo*3)*ALTURA, hA = g.aConferir/(passo*3)*ALTURA
                        // Números das duas barras na mesma altura se atropelam: o da mais alta sobe.
                        const perto = g.conferido>0 && g.aConferir>0 && Math.abs(hC-hA) < 13
                        const barra = (v, h, cor, sobe) => (
                          <div style={{width:'34%',maxWidth:24,height:'100%',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'flex-end'}}>
                            {v>0 && comNumero(g) && (
                              <div style={{fontSize:9.5,fontWeight:700,color:theme.text,whiteSpace:'nowrap',marginBottom:sobe?13:2}}>{nBarra(v)}</div>
                            )}
                            {v>0 && <div style={{width:'100%',height:Math.max(3,h),background:cor,borderRadius:'5px 5px 2px 2px'}}/>}
                          </div>
                        )
                        return (
                          <div key={g.k} onClick={()=>{ setNotaMes(g.k); setNotaFiltroCat('todas') }}
                            style={{flex:1,height:'100%',display:'flex',alignItems:'flex-end',justifyContent:'center',gap:3,cursor:'pointer',
                              borderRadius:8,background: escolhido ? 'rgba(22,160,93,.07)' : 'transparent'}}>
                            {barra(g.conferido, hC, VERDE_BARRA, perto && hC>=hA)}
                            {barra(g.aConferir, hA, LARANJA, perto && hA>hC)}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                  <div style={{display:'flex',marginTop:5}}>
                    {grafico.map(g=>(
                      <div key={g.k} onClick={()=>{ setNotaMes(g.k); setNotaFiltroCat('todas') }}
                        style={{flex:1,textAlign:'center',fontSize:11,cursor:'pointer',
                          fontWeight: g.k===notaMes ? 700 : 500, color: g.k===notaMes ? VERDE : theme.textMuted}}>{g.rotulo}</div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Categorias */}
          {catsNoPeriodo.length>0 && (
            <div style={{display:'flex',gap:8,overflowX:'auto',marginBottom:12,paddingBottom:3,scrollbarWidth:'none'}}>
              {['todas',...catsNoPeriodo].map(cat=>{
                const ativo = notaFiltroCat===cat
                return (
                  <button key={cat} onClick={()=>setNotaFiltroCat(cat)}
                    style={{display:'inline-flex',alignItems:'center',gap:8,background: ativo?VERDE:theme.card, color: ativo?'#fff':theme.text,
                      border:`1px solid ${ativo?VERDE:theme.cardBorder2}`, borderRadius:22, padding: cat==='todas'?'9px 20px':'5px 14px 5px 5px',
                      fontSize:12.5, fontWeight:600, cursor:'pointer', whiteSpace:'nowrap', flexShrink:0}}>
                    {cat!=='todas' && (
                      <span style={{width:26,height:26,borderRadius:8,background: ativo?'rgba(255,255,255,.22)':estiloCategoria(cat).fundo,
                        display:'inline-flex',alignItems:'center',justifyContent:'center'}}>
                        <IconeCategoria nome={cat} tam={16} cor={ativo?'#fff':undefined} fundo={ativo?'#49B581':undefined}/>
                      </span>
                    )}
                    {cat==='todas' ? 'Todas' : cat}
                  </button>
                )
              })}
            </div>
          )}

          {/* Período */}
          <div style={{background:theme.card,border:`1px solid ${theme.cardBorder}`,borderRadius:18,padding:'10px 12px 12px',marginBottom:12}}>
            <div style={{fontSize:10.5,fontWeight:700,color:theme.textFaint2,letterSpacing:.5,marginBottom:6}}>PERÍODO</div>
            <div style={{position:'relative'}}>
              <span style={{position:'absolute',left:12,top:'50%',transform:'translateY(-50%)',pointerEvents:'none',display:'flex'}}>{iconeCalendario(theme.text,17)}</span>
              <select value={notaMes} onChange={e=>{ setNotaMes(e.target.value); setNotaFiltroCat('todas') }}
                style={{width:'100%',appearance:'none',WebkitAppearance:'none',border:`1px solid ${theme.cardBorder2}`,borderRadius:12,
                  padding:'11px 36px 11px 38px',fontSize:13.5,fontWeight:600,background:theme.inputBg,color:theme.text,outline:'none',cursor:'pointer'}}>
                {meses.map(k=><option key={k} value={k}>{nomeMes(k)}</option>)}
                <option value="todos">Todos os meses</option>
              </select>
              <span style={{position:'absolute',right:12,top:'50%',transform:'translateY(-50%)',pointerEvents:'none',display:'flex'}}>{seta(theme.text,17)}</span>
            </div>
          </div>

          {/* Lista */}
          {loadingNotas?<div style={{textAlign:'center',color:theme.textMuted,padding:20}}>Carregando...</div>
          :minhasNotas.length===0?<div style={{textAlign:'center',color:theme.textMuted,padding:20,fontSize:13}}>Nenhuma nota cadastrada ainda</div>
          :notasVisiveis.length===0?<div style={{textAlign:'center',color:theme.textMuted,padding:20,fontSize:13,lineHeight:1.5}}>
            {notaMes==='todos' ? 'Nenhuma nota nessa categoria' : `Nenhuma nota em ${nomeMes(notaMes)}`}
            {/* Começo de mês com a lista vazia parece nota sumida — aponta onde estão. */}
            {notaMes!=='todos' && doPeriodo.length===0 && <div style={{fontSize:12,color:theme.textFaint2}}>As anteriores estão nos outros meses, em PERÍODO.</div>}
          </div>
          :notasVisiveis.map(n=>(
            <div key={n.id} style={{background:theme.card,borderRadius:18,border:`1px solid ${theme.cardBorder}`,padding:'12px 2px 12px 12px',marginBottom:10,
              display:'flex',alignItems:'center',gap:10,boxShadow:'0 2px 10px rgba(11,18,16,.04)'}}>
              <span style={{width:48,height:48,borderRadius:15,background:estiloCategoria(n.categoria).fundo,display:'inline-flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                <IconeCategoria nome={n.categoria} tam={24}/>
              </span>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontWeight:700,fontSize:14.5,color:theme.text}}>{n.categoria}</div>
                {subtitulo(n) && (
                  <div style={{fontSize:12,color:theme.textMuted,marginTop:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{subtitulo(n)}</div>
                )}
                <div style={{display:'flex',alignItems:'center',gap:5,fontSize:11.5,color:theme.textMuted,marginTop:4}}>
                  {iconeCalendario(theme.textMuted,13)}{fmtData(n.data)}
                </div>
              </div>
              <div style={{display:'flex',flexDirection:'column',alignItems:'flex-end',gap:6,flexShrink:0}}>
                <div style={{fontWeight:800,fontSize:15,color:theme.text,fontFamily:"'Poppins',sans-serif",whiteSpace:'nowrap'}}>R$ {nMes(parseFloat(n.valor)||0)}</div>
                {selo(n.conferido)}
              </div>
              <div style={{alignSelf:'stretch',width:1,background:theme.divider,margin:'6px 0',flexShrink:0}}/>
              <button onClick={()=>setNotaDetalhe(n)} aria-label="Detalhes da nota"
                style={{background:'none',border:'none',padding:'10px 7px',cursor:'pointer',display:'flex',flexShrink:0}}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill={theme.text}><circle cx="12" cy="5" r="2.1"/><circle cx="12" cy="12" r="2.1"/><circle cx="12" cy="19" r="2.1"/></svg>
              </button>
            </div>
          ))}

          {/* "+" do modelo: volta pra aba Nova Despesa. Mesmo lugar e tamanho do botão do
              assistente na tela inicial. A folga embaixo impede que ele cubra a última nota. */}
          <div style={{height:64}}/>
          <button onClick={()=>{ setNotasAba('nova'); window.scrollTo(0,0) }} aria-label="Lançar nova nota"
            style={{position:'fixed',right:direita(16),bottom:base(86),zIndex:60,width:56,height:56,borderRadius:'50%',background:'linear-gradient(135deg,#1DB46A,#138A55)',
              border:'none',boxShadow:'0 8px 20px rgba(22,160,93,0.4)',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
          </button>
        </div>
          )
        })()}
      </div>
      <BottomNav/>
      {toast&&<div style={s.toast}>{toast}</div>}
      <ExitConfirmModal/>
      <ConfirmDialogModal/>
      {/* Detalhes da nota lançada. Só leitura: corrigir ou excluir é com o gestor (RLS). */}
      {notaDetalhe && (
        <div style={s.modalOverlay} onClick={()=>setNotaDetalhe(null)}>
          <div style={{...s.modal,background:theme.card}} onClick={e=>e.stopPropagation()}>
            <div style={{display:'flex',alignItems:'center',gap:11,marginBottom:14}}>
              <span style={{width:46,height:46,borderRadius:14,background:estiloCategoria(notaDetalhe.categoria).fundo,display:'inline-flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                <IconeCategoria nome={notaDetalhe.categoria} tam={23}/>
              </span>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontWeight:700,fontSize:15,color:theme.text}}>{notaDetalhe.categoria}</div>
                <div style={{fontSize:12,color:theme.textMuted}}>{fmtData(notaDetalhe.data)}</div>
              </div>
              <div style={{fontWeight:800,fontSize:17,color:theme.text,fontFamily:"'Poppins',sans-serif"}}>
                R$ {(parseFloat(notaDetalhe.valor)||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})}
              </div>
            </div>
            {[
              ['Observação', notaDetalhe.observacao],
              ['Pagamento', notaDetalhe.forma_pagamento && (notaDetalhe.cartao ? `${notaDetalhe.forma_pagamento} · ${notaDetalhe.cartao}` : notaDetalhe.forma_pagamento)],
              ['Combustível', descreverCombustivel(notaDetalhe)],
              ['Ordem de serviço', notaDetalhe.ordem_servico],
              ['Conferência', notaDetalhe.conferido ? 'Conferida pelo financeiro' : 'Aguardando a conferência do financeiro'],
            ].filter(([,v])=>v).map(([k,v])=>(
              <div key={k} style={{display:'flex',justifyContent:'space-between',gap:12,padding:'8px 0',borderTop:`1px solid ${theme.divider}`,fontSize:12.5}}>
                <span style={{color:theme.textMuted}}>{k}</span>
                <span style={{color:theme.text,fontWeight:600,textAlign:'right'}}>{v}</span>
              </div>
            ))}
            {notaDetalhe.foto_url ? (/\.pdf$/i.test(notaDetalhe.foto_url)
              ? <div style={{marginTop:12,fontSize:12.5,color:theme.textMuted}}>📄 Comprovante em PDF anexado</div>
              : <div style={{marginTop:12,background:theme.bg,borderRadius:8}}><StorageFotoSlot supabase={supabase} path={notaDetalhe.foto_url} height={340} fit="contain"/></div>)
              : <div style={{marginTop:12,fontSize:12.5,color:theme.textFaint2}}>Sem comprovante anexado</div>}
            <button onClick={()=>setNotaDetalhe(null)}
              style={{width:'100%',marginTop:16,background:theme.bg,color:theme.text,border:`1px solid ${theme.cardBorder2}`,borderRadius:12,padding:12,fontSize:13.5,fontWeight:600,cursor:'pointer'}}>
              Fechar
            </button>
          </div>
        </div>
      )}
      {annotatorTarget && (
        <ImageAnnotator src={annotatorTarget.src}
          onSave={blob=>{ annotatorTarget.aplicar(blob); setAnnotatorTarget(null) }}
          onCancel={()=>setAnnotatorTarget(null)}/>
      )}
    </div>
  )

  if(view==='incidente') return (
    <div style={{...s.wrap,paddingBottom:base(90)}}>
      <div style={s.header}>
        <div style={s.headerInner}>
          <div style={s.logo}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#22c476" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg><span style={s.logoTxt}>Orofly<span style={s.dot}>.</span></span></div>
          <div style={{display:'flex',gap:6}}>
            {onSwitchMode&&<button style={s.switchBtn} onClick={onSwitchMode}>⚙️ Admin</button>}
            <button style={s.logoutBtn} onClick={tentarSair}>Sair</button>
          </div>
        </div>
        <div style={s.headerSub}>⚠️ Registrar Incidente</div>
      </div>

      <div style={{padding:16,display:'flex',flexDirection:'column',gap:14}}>
        <button style={{...s.nowBtn,padding:'10px 16px',fontSize:13,alignSelf:'flex-start'}} onClick={()=>setView('home')}>← Voltar</button>

        <div style={{background:theme.card,borderRadius:20,border:`1px solid ${theme.cardBorder}`,padding:16,boxShadow:'0 6px 20px rgba(11,18,16,0.05)'}}>
          <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:6,fontFamily:"'Poppins',sans-serif"}}>TIPO DE INCIDENTE</div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:14}}>
            {[['drone','🚁 Drone'],['veiculo','🚗 Veículo'],['pessoal','🤕 Pessoal'],['outro','❓ Outro']].map(([v,lbl])=>(
              <button key={v} type="button" style={{background:incidenteForm.tipo===v?theme.dangerText:theme.bg,color:incidenteForm.tipo===v?'#fff':theme.text,border:'none',borderRadius:16,padding:'12px 8px',fontSize:13,fontWeight:600,cursor:'pointer'}}
                onClick={()=>setIncidenteForm(f=>({...f,tipo:v}))}>{lbl}</button>
            ))}
          </div>

          <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:6,fontFamily:"'Poppins',sans-serif"}}>O QUE ACONTECEU</div>
          <textarea style={{...sw.fi,minHeight:90,marginBottom:14,resize:'vertical'}} placeholder="Descreva o incidente..." value={incidenteForm.descricao} onChange={e=>setIncidenteForm(f=>({...f,descricao:e.target.value}))}/>

          <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:6,fontFamily:"'Poppins',sans-serif"}}>OS DO VOO (OPCIONAL)</div>
          <select style={{...sw.fs,marginBottom:14}} value={incidenteForm.ordem_servico} onChange={e=>setIncidenteForm(f=>({...f,ordem_servico:e.target.value}))}>
            <option value="">Nenhuma / não relacionado a um voo</option>
            {osOpcoes.map(r=>(
              <option key={r.id} value={r.ordem_servico}>OS {r.ordem_servico} — {r.cliente||'—'} / {r.fazenda||'—'}</option>
            ))}
          </select>

          <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:6,fontFamily:"'Poppins',sans-serif"}}>FOTOS (OPCIONAL, ATÉ 2)</div>
          <div style={{display:'flex',gap:10,marginBottom:14}}>
            {[0,1].map(slot=>(
              <div key={slot} style={{flex:1}}>
                {incidenteFotos[slot] ? (
                  <div style={{position:'relative'}}>
                    <img src={incidenteFotos[slot]} alt={`incidente-${slot}`} style={{width:'100%',height:100,objectFit:'cover',borderRadius:14,display:'block'}}/>
                    <button style={{position:'absolute',top:4,right:4,background:'rgba(11,18,16,0.65)',color:'#fff',border:'none',borderRadius:20,width:22,height:22,cursor:'pointer',fontSize:11}}
                      onClick={()=>{setIncidenteFotos(a=>{const n=[...a];n[slot]=null;return n});setIncidenteFotoFiles(a=>{const n=[...a];n[slot]=null;return n})}}>✕</button>
                  </div>
                ) : (
                  <button style={{width:'100%',height:100,background:theme.bg,color:theme.textMuted,border:`1.5px dashed ${theme.cardBorder2}`,borderRadius:14,fontSize:12,cursor:'pointer'}}
                    onClick={()=>document.getElementById(`incidente-foto-${slot}`)?.click()}>📷 Adicionar</button>
                )}
                <input id={`incidente-foto-${slot}`} type="file" accept="image/*" style={{display:'none'}} onChange={e=>handleIncidenteFoto(slot,e.target.files[0])}/>
              </div>
            ))}
          </div>

          <label style={{display:'flex',alignItems:'center',gap:8,background:incidenteCompartilharLoc?theme.warningBg:'#f9fbfa',border:`1px solid ${incidenteCompartilharLoc?theme.warningText:theme.divider}`,borderRadius:10,padding:'10px 14px',marginBottom:14,cursor:'pointer'}}>
            <input type="checkbox" checked={incidenteCompartilharLoc} onChange={e=>setIncidenteCompartilharLoc(e.target.checked)} style={{width:16,height:16,accentColor:theme.warningText}}/>
            <span style={{fontSize:12,color:incidenteCompartilharLoc?theme.warningText2:theme.textMuted,fontWeight:600}}>📍 Compartilhar minha localização atual</span>
          </label>

          <button style={{...s.shareBtn,background:theme.dangerText,width:'100%',opacity:incidenteSaving?.7:1}} disabled={incidenteSaving} onClick={salvarIncidente}>{incidenteSaving?'Enviando...':'⚠️ Registrar Incidente'}</button>
        </div>

        {filaIncidentes.length>0 && (
          <div style={{background:theme.warningBg,border:`1px solid ${theme.warningText||'#c98a1c'}`,borderRadius:16,padding:'12px 14px',marginBottom:14}}>
            <div style={{fontSize:11,fontWeight:800,letterSpacing:.3,color:theme.warningText2||theme.warningText}}>
              📥 {filaIncidentes.length===1 ? '1 INCIDENTE GUARDADO NO APARELHO' : `${filaIncidentes.length} INCIDENTES GUARDADOS NO APARELHO`}
            </div>
            {filaIncidentes.map(i=>(
              <div key={i.id} style={{fontSize:12,color:theme.textMuted,marginTop:4}}>
                {{drone:'🚁 Drone',veiculo:'🚗 Veículo',pessoal:'🤕 Pessoal',outro:'❓ Outro'}[i.incidente?.tipo]||i.incidente?.tipo} — {i.incidente?.descricao?.slice(0,60)}
                {i.erro && <span style={{color:theme.dangerText}}> · ⚠️ {i.erro}</span>}
              </div>
            ))}
            <div style={{fontSize:11,color:theme.textMuted,marginTop:4}}>Sobem sozinhos quando a internet voltar. Não desinstale o app antes disso.</div>
          </div>
        )}

        {meusIncidentes.length>0 && (
          <div>
            <div style={{fontSize:12,fontWeight:700,color:theme.textMuted,marginBottom:8,fontFamily:"'Poppins',sans-serif"}}>MEUS INCIDENTES RECENTES</div>
            {meusIncidentes.map(inc=>(
              <div key={inc.id} style={{background:theme.card,borderRadius:16,border:`1px solid ${theme.cardBorder}`,padding:'12px 14px',marginBottom:8}}>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <span style={{fontSize:13,fontWeight:700}}>{{drone:'🚁 Drone',veiculo:'🚗 Veículo',pessoal:'🤕 Pessoal',outro:'❓ Outro'}[inc.tipo]||inc.tipo}</span>
                  <span style={{fontSize:10,fontWeight:700,padding:'2px 8px',borderRadius:20,background:inc.status==='resolvido'?theme.successBg:theme.warningBg,color:inc.status==='resolvido'?'#00A86B':theme.warningText2}}>{inc.status==='resolvido'?'Resolvido':'Aberto'}</span>
                </div>
                <div style={{fontSize:12,color:theme.textMuted,marginTop:4}}>{inc.descricao}</div>
                <div style={{fontSize:11,color:'#aaa',marginTop:4}}>{new Date(inc.created_at).toLocaleDateString('pt-BR')}{inc.ordem_servico?` · OS ${inc.ordem_servico}`:''}</div>
              </div>
            ))}
          </div>
        )}
      </div>
      <BottomNav/>
      {toast&&<div style={s.toast}>{toast}</div>}
      <ExitConfirmModal/>
      <ConfirmDialogModal/>
      {annotatorTarget && (
        <ImageAnnotator src={annotatorTarget.src}
          onSave={blob=>{ annotatorTarget.aplicar(blob); setAnnotatorTarget(null) }}
          onCancel={()=>setAnnotatorTarget(null)}/>
      )}
    </div>
  )

  if(view==='tempo') return (
    <div style={{...s.wrap,paddingBottom:base(90)}}>
      <div style={s.header}>
        <div style={s.headerInner}>
          <div style={s.logo}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#22c476" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg><span style={s.logoTxt}>Orofly<span style={s.dot}>.</span></span></div>
          <div style={{display:'flex',gap:6}}>
            {onSwitchMode&&<button style={s.switchBtn} onClick={onSwitchMode}>⚙️ Admin</button>}
            <button style={s.logoutBtn} onClick={tentarSair}>Sair</button>
          </div>
        </div>
        <div style={s.headerSub}>🌤️ Previsão do Tempo</div>
      </div>

      <div style={{padding:16,display:'flex',flexDirection:'column',gap:14}}>
        <button type="button" style={{...s.nowBtn,padding:'10px 16px',fontSize:13,alignSelf:'flex-start'}} onClick={()=>setView('home')}>← Voltar</button>

        {/* Barra de busca híbrida — sempre no topo, nunca troca de tela/rota. Aceita nome de
            cidade, CEP, "lat, lng" digitado/colado ou até um link do Google Maps colado.
            É um <form> de verdade (não só um input solto) com preventDefault no submit —
            no mobile o teclado virtual dispara "submit" ao tocar em Buscar/Ir, e sem isso
            o navegador tentava recarregar a página (o app parecia "voltar pra Home"). */}
        <form onSubmit={e=>{ e.preventDefault(); e.stopPropagation(); buscarPorTexto() }} style={{display:'flex',gap:8}}>
          <div style={{flex:1,position:'relative'}}>
            <input style={{...sw.fi,width:'100%',paddingRight:38}} placeholder="Buscar por cidade ou coordenadas"
              value={tempoBusca} onChange={e=>setTempoBusca(e.target.value)}
              enterKeyHint="search" inputMode="text"/>
            <button type="submit" aria-label="Buscar" disabled={tempoLoading}
              style={{position:'absolute',right:2,top:'50%',transform:'translateY(-50%)',background:'none',border:'none',cursor:'pointer',padding:8,color:theme.textMuted,display:'flex'}}>
              <Search size={18}/>
            </button>
          </div>
          <button type="button" aria-label="Usar GPS" disabled={tempoLoading} onClick={buscarPorGPS}
            style={{background:'#00A86B',color:'#fff',border:'none',borderRadius:16,padding:'0 16px',fontSize:13,fontWeight:700,cursor:'pointer',display:'flex',alignItems:'center',gap:6,whiteSpace:'nowrap',opacity:tempoLoading?.7:1,flexShrink:0}}>
            <Crosshair size={16}/> GPS
          </button>
        </form>

        {fazendasDB.some(fz=>fz.lat&&fz.lng) && (
          <select style={{...sw.fi,width:'100%'}} defaultValue="" disabled={tempoLoading}
            onChange={e=>{
              const fz = fazendasDB.find(f=>f.id===e.target.value)
              if(fz) buscarPrevisao(fz.lat,fz.lng,`${fz.nome} (${fz.cliente})`)
            }}>
            <option value="" disabled>Ou selecione uma fazenda cadastrada...</option>
            {fazendasDB.filter(fz=>fz.lat&&fz.lng).map(fz=>(
              <option key={fz.id} value={fz.id}>{fz.nome} — {fz.cliente}</option>
            ))}
          </select>
        )}

        {tempoErro && (
          <div style={{background:theme.dangerBg,color:theme.dangerText,borderRadius:12,padding:'10px 14px',fontSize:13}}>
            {tempoErro}
            {tempoErroDebug && (
              <div style={{marginTop:8,borderTop:`1px solid ${theme.dangerText}33`,paddingTop:8}}>
                <button type="button" onClick={()=>setTempoErroDebugAberto(v=>!v)}
                  style={{background:'none',border:'none',padding:0,color:theme.dangerText,fontSize:11,fontWeight:700,cursor:'pointer',textDecoration:'underline'}}>
                  {tempoErroDebugAberto ? '▾' : '▸'} Detalhes técnicos (debug)
                </button>
                {tempoErroDebugAberto && (
                  <pre style={{marginTop:6,background:'#00000014',borderRadius:8,padding:'8px 10px',fontSize:10.5,lineHeight:1.5,color:theme.dangerText,whiteSpace:'pre-wrap',wordBreak:'break-all',fontFamily:'monospace'}}>
{`Mensagem: ${tempoErroDebug.mensagem}
${tempoErroDebug.status!=null ? `Status HTTP: ${tempoErroDebug.status}\n` : ''}${tempoErroDebug.codigoGeo!=null ? `Código Geolocation: ${tempoErroDebug.codigoGeo} (1=permissão negada, 2=posição indisponível, 3=tempo esgotado)\n` : ''}URL: ${tempoErroDebug.url || '—'}
${tempoErroDebug.respostaTexto ? `Resposta bruta: ${tempoErroDebug.respostaTexto}\n` : ''}Plataforma: ${tempoErroDebug.plataforma}
Online (navigator.onLine): ${tempoErroDebug.online === null ? '—' : tempoErroDebug.online ? 'sim' : 'não'}
Quando: ${tempoErroDebug.quando}`}
                  </pre>
                )}
              </div>
            )}
          </div>
        )}

        {tempoLoading && !tempoDias && (
          <div style={{background:theme.card,borderRadius:20,border:`1px solid ${theme.cardBorder}`,padding:'36px 20px',textAlign:'center',color:theme.textMuted,fontSize:13,boxShadow:'0 6px 20px rgba(11,18,16,0.05)'}}>Buscando previsão...</div>
        )}

        {!tempoDias && !tempoLoading && (
          <div style={{background:theme.card,borderRadius:20,border:`1px solid ${theme.cardBorder}`,padding:'28px 20px',textAlign:'center',color:theme.textFaint2,fontSize:13,lineHeight:1.5,boxShadow:'0 6px 20px rgba(11,18,16,0.05)'}}>
            Digite o nome de uma cidade, CEP ou coordenadas acima, ou toque em <strong style={{color:theme.textMuted}}>GPS</strong> pra usar sua localização atual.
          </div>
        )}

        {tempoDias && (
          <>
            <div style={{fontSize:13,color:theme.textMuted,display:'flex',alignItems:'center',gap:6}}>
              📍 {tempoLocal}{tempoLoading && <span style={{fontSize:11,color:theme.textFaint2}}>· atualizando...</span>}
              {tempoGuardadaEm && <span style={{fontSize:11,color:theme.textFaint2}}>· 📴 sem sinal, previsão de {new Date(tempoGuardadaEm).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</span>}
            </div>

            {/* Card resumo — leitura atual (não a média do dia) */}
            {tempoDias[0] && (() => {
              const hoje = tempoDias[0]
              const pad2 = n => String(n).padStart(2,'0')
              const agora = new Date()
              const horaKeyAgora = `${agora.getFullYear()}-${pad2(agora.getMonth()+1)}-${pad2(agora.getDate())}T${pad2(agora.getHours())}:00`
              const idxAgora = tempoHorario?.time ? tempoHorario.time.indexOf(horaKeyAgora) : -1
              const temp = idxAgora>=0 && tempoHorario.temperature_2m?.[idxAgora]!=null ? Math.round(tempoHorario.temperature_2m[idxAgora]) : Math.round(hoje.tempMax)
              const chuvaAgora = idxAgora>=0 && tempoHorario.precipitation_probability?.[idxAgora]!=null ? tempoHorario.precipitation_probability[idxAgora] : hoje.chuvaProb
              const umidAgora = idxAgora>=0 && tempoHorario.relativehumidity_2m?.[idxAgora]!=null ? tempoHorario.relativehumidity_2m[idxAgora] : hoje.umidade
              const ventoAgora = idxAgora>=0 && tempoHorario.windspeed_10m?.[idxAgora]!=null ? tempoHorario.windspeed_10m[idxAgora] : hoje.ventoMax
              const dirAgora = cardinalDoVento(idxAgora>=0 && tempoHorario.winddirection_10m?.[idxAgora]!=null ? tempoHorario.winddirection_10m[idxAgora] : hoje.ventoDir)
              const chuvoso = chuvaAgora>=60, nublado = chuvaAgora>=25
              const WIcon = chuvoso?CloudRain:nublado?Cloud:Sun
              const wc = chuvoso?'#2f6fed':nublado?theme.textFaint:theme.warningText
              return (
                <div style={{background:theme.card,borderRadius:20,border:`1px solid ${theme.cardBorder}`,padding:'20px 22px',boxShadow:'0 6px 20px rgba(11,18,16,0.05)',display:'flex',alignItems:'center',justifyContent:'space-between',gap:16,flexWrap:'wrap'}}>
                  <div style={{display:'flex',alignItems:'center',gap:16}}>
                    <WIcon size={54} color={wc} strokeWidth={1.4} fill={!chuvoso&&!nublado?'#fde68a':'none'}/>
                    <div>
                      <div style={{fontFamily:"'Poppins',sans-serif",fontWeight:800,fontSize:42,color:theme.text,lineHeight:1}}>{temp}°C</div>
                      <div style={{fontSize:14,color:theme.textMuted,fontWeight:600,marginTop:5}}>{chuvoso?'Chuvoso':nublado?'Parcialmente nublado':'Ensolarado'}</div>
                    </div>
                  </div>
                  <div style={{display:'flex',flexDirection:'column',gap:10,fontSize:14,color:'#33473d',fontWeight:600}}>
                    <div style={{display:'flex',alignItems:'center',gap:8}}><CloudRain size={17} color="#00A86B" strokeWidth={1.8}/> Chuva: {Math.round(chuvaAgora)}%</div>
                    <div style={{display:'flex',alignItems:'center',gap:8}}><Droplets size={17} color="#00A86B" strokeWidth={1.8}/> Umidade: {umidAgora!=null?`${Math.round(umidAgora)}%`:'—'}</div>
                    <div style={{display:'flex',alignItems:'center',gap:8}}><Wind size={17} color="#00A86B" strokeWidth={1.8}/> Vento: {Math.round(ventoAgora)} km/h{dirAgora?` · ${dirAgora}`:''}</div>
                  </div>
                </div>
              )
            })()}

            {/* Abas */}
            <div style={{display:'flex',background:theme.card,borderRadius:16,border:`1px solid ${theme.cardBorder}`,padding:4,gap:2}}>
              {[
                {id:'temp',label:'Temperatura'},
                {id:'chuva',label:'Chuva'},
                {id:'vento',label:'Vento'},
                {id:'direcao',label:'Direção'},
                {id:'delta',label:'Delta T'},
              ].map(tab=>(
                <button key={tab.id} onClick={()=>setClimaTab(tab.id)}
                  style={{flex:'1 1 auto',border:'none',borderRadius:12,padding:'8px 2px',fontSize:12,whiteSpace:'nowrap',fontWeight:700,cursor:'pointer',fontFamily:"'Poppins',sans-serif",
                    background:climaTab===tab.id?theme.successBg:'transparent',color:climaTab===tab.id?'#00A86B':theme.textFaint}}>
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Gráfico por hora do dia selecionado — único gráfico da tela; troca de dia
                acontece pelos cards logo abaixo (sem view semanal, sem scroll lateral). */}
            {(() => {
              const diaAtivo = diaSelecionado || tempoDias[0].data
              if (!tempoHorario) return null
              const idxs = tempoHorario.time.map((t,i)=>i).filter(i=>tempoHorario.time[i].startsWith(diaAtivo))
              if (!idxs.length) return null
              const pontos = idxs.map(i=>({
                hora: tempoHorario.time[i].slice(11,16),
                temp: tempoHorario.temperature_2m?.[i]!=null?Math.round(tempoHorario.temperature_2m[i]):null,
                vento: tempoHorario.windspeed_10m?.[i]!=null?Math.round(tempoHorario.windspeed_10m[i]):null,
                rajada: tempoHorario.windgusts_10m?.[i]!=null?Math.round(tempoHorario.windgusts_10m[i]):null,
                chuva: tempoHorario.precipitation_probability?.[i]!=null?Math.round(tempoHorario.precipitation_probability[i]):null,
                delta: (tempoHorario.temperature_2m?.[i]!=null && tempoHorario.relativehumidity_2m?.[i]!=null) ? Number(calcDeltaT(tempoHorario.temperature_2m[i],tempoHorario.relativehumidity_2m[i])?.toFixed(1)) : null,
              }))
              const cor = {temp:theme.warningText,chuva:'#2f6fed',vento:'#2f6fed',delta:'#00A86B'}[climaTab]
              const dSel = tempoDias.find(d=>d.data===diaAtivo) || tempoDias[0]
              const iSel = tempoDias.indexOf(dSel)
              const labelDia = iSel===0?'Hoje':new Date(dSel.data+'T12:00:00').toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit'})
              // Aba Direção: bússola da hora escolhida e o dia de 2 em 2 horas. Direção em
              // linha de gráfico não serve — 350° e 10° são quase o mesmo vento e ficariam
              // nas duas pontas do eixo.
              if (climaTab==='direcao') {
                const pad2 = n => String(n).padStart(2,'0')
                const celulas = idxs.filter(i=>Number(tempoHorario.time[i].slice(11,13))%2===0).map(i=>({
                  hora: tempoHorario.time[i].slice(11,16),
                  dir: tempoHorario.winddirection_10m?.[i] ?? null,
                  vel: tempoHorario.windspeed_10m?.[i]!=null ? Math.round(tempoHorario.windspeed_10m[i]) : null,
                  raj: tempoHorario.windgusts_10m?.[i]!=null ? Math.round(tempoHorario.windgusts_10m[i]) : null,
                }))
                const temDirecao = celulas.some(c=>c.dir!=null)
                // Sem escolha: hoje, a hora cheia de agora — a mesma do resumo lá de cima, mesmo
                // sendo ímpar e fora da grade de 2 em 2; nos outros dias, meio-dia.
                const iAgora = iSel===0 ? idxs.find(i=>tempoHorario.time[i].slice(11,13)===pad2(new Date().getHours())) : undefined
                const agora = iAgora!=null ? {
                  hora: tempoHorario.time[iAgora].slice(11,16),
                  dir: tempoHorario.winddirection_10m?.[iAgora] ?? null,
                  vel: tempoHorario.windspeed_10m?.[iAgora]!=null ? Math.round(tempoHorario.windspeed_10m[iAgora]) : null,
                  raj: tempoHorario.windgusts_10m?.[iAgora]!=null ? Math.round(tempoHorario.windgusts_10m[iAgora]) : null,
                } : null
                const sel = celulas.find(c=>c.hora===climaDirHora) || agora || celulas.find(c=>c.hora==='12:00') || celulas[0]
                const de = cardinalDoVento(sel?.dir), para = cardinalDoVento(paraOndeSopra(sel?.dir))
                const classe = sel?.vel!=null ? classificarClimaParam('vento', sel.vel) : null
                const ehAgora = !!agora && sel===agora
                return (
                  <div style={{background:'#f9fbfa',borderRadius:16,padding:'12px 12px 10px',border:`1px solid ${theme.divider}`}}>
                    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                      <div style={{fontSize:10,fontWeight:700,color:theme.textFaint2}}>DIREÇÃO DO VENTO</div>
                      <div style={{fontSize:10,fontWeight:700,color:'#00A86B',textTransform:'capitalize'}}>{labelDia}</div>
                    </div>
                    {!temDirecao ? (
                      <div style={{fontSize:12.5,color:theme.textMuted,textAlign:'center',padding:'22px 6px'}}>A previsão deste local veio sem a direção do vento. Tente atualizar.</div>
                    ) : (<>
                      <div style={{display:'flex',alignItems:'center',gap:14,marginBottom:12}}>
                        <BussolaVento graus={sel?.dir} tam={112}/>
                        <div style={{minWidth:0}}>
                          <div style={{fontSize:11,color:theme.textMuted,fontWeight:600}}>{ehAgora?`Agora (${sel.hora.slice(0,2)}h)`:`Às ${sel?.hora.slice(0,2)}h`}</div>
                          <div style={{fontSize:18,fontWeight:800,color:theme.text,fontFamily:"'Poppins',sans-serif",lineHeight:1.2}}>{de?`Vento de ${NOME_CARDINAL[de]}`:'—'}</div>
                          <div style={{fontSize:12,color:theme.textMuted,marginTop:2}}>
                            {sel?.dir!=null?`${Math.round(sel.dir)}°`:''}{sel?.vel!=null?` · ${sel.vel} km/h`:''}{sel?.raj!=null?` · rajada ${sel.raj}`:''}
                          </div>
                          {para && <div style={{fontSize:12,fontWeight:700,color:'#2f6fed',marginTop:6}}>Deriva para {NOME_CARDINAL[para]}</div>}
                          {classe && <span style={{display:'inline-block',marginTop:6,fontSize:10.5,fontWeight:700,color:classe.cor,background:classe.bg,borderRadius:20,padding:'2px 8px'}}>{classe.icon} {classe.label}</span>}
                        </div>
                      </div>
                      <div style={{display:'grid',gridTemplateColumns:'repeat(6,1fr)',gap:5}}>
                        {celulas.map(cel=>{
                          const ativo = cel.hora===sel?.hora
                          return (
                            <button key={cel.hora} onClick={()=>setClimaDirHora(cel.hora)}
                              style={{background:ativo?theme.successBg:theme.card,border:`1px solid ${ativo?'#00A86B':theme.cardBorder}`,borderRadius:10,padding:'6px 2px',cursor:'pointer',
                                display:'flex',flexDirection:'column',alignItems:'center',gap:2,minWidth:0}}>
                              <span style={{fontSize:10,fontWeight:700,color:ativo?'#00A86B':theme.textMuted}}>{cel.hora.slice(0,2)}h</span>
                              <SetaVento graus={cel.dir} tam={18}/>
                              <span style={{fontSize:11,fontWeight:700,color:theme.text}}>{cardinalDoVento(cel.dir)||'—'}</span>
                              <span style={{fontSize:9.5,color:theme.textMuted,whiteSpace:'nowrap'}}>{cel.vel!=null?`${cel.vel} km/h`:''}</span>
                            </button>
                          )
                        })}
                      </div>
                      <div style={{fontSize:10.5,color:theme.textFaint2,marginTop:8,lineHeight:1.4}}>
                        A seta aponta para onde o vento sopra, o lado para onde a calda deriva. "Vento de Nordeste" quer dizer que ele vem do Nordeste.
                      </div>
                    </>)}
                  </div>
                )
              }
              return (
                <div style={{background:'#f9fbfa',borderRadius:16,padding:'12px 6px 6px',border:`1px solid ${theme.divider}`}}>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:4,paddingLeft:10,paddingRight:10}}>
                    <div style={{fontSize:10,fontWeight:700,color:theme.textFaint2}}>POR HORA</div>
                    <div style={{fontSize:10,fontWeight:700,color:'#00A86B',textTransform:'capitalize'}}>{labelDia}</div>
                  </div>
                  <ResponsiveContainer width="100%" height={130}>
                    <ComposedChart data={pontos} margin={{top:5,right:10,left:-20,bottom:0}}>
                      <defs>
                        <linearGradient id="ventoGradiente" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#2f6fed" stopOpacity={0.35}/>
                          <stop offset="95%" stopColor="#2f6fed" stopOpacity={0.03}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={theme.divider}/>
                      <XAxis dataKey="hora" tick={{fontSize:9,fill:theme.textFaint2}} tickLine={false} interval={2}/>
                      <YAxis tick={{fontSize:10,fill:theme.textFaint2}} tickLine={false} axisLine={false}/>
                      <Tooltip contentStyle={{borderRadius:10,border:`1px solid ${theme.cardBorder}`,fontSize:12}}/>
                      {climaTab==='chuva' && <Bar dataKey="chuva" fill={cor} radius={[4,4,0,0]} name="Chuva %"/>}
                      {climaTab==='vento' && (
                        <>
                          <Area type="monotone" dataKey="vento" stroke={cor} strokeWidth={2.5} fill="url(#ventoGradiente)" dot={false}
                            label={{ position:'top', fontSize:10, fontWeight:700, fill:cor, offset:8 }} name="Vento km/h"/>
                          <Line type="monotone" dataKey="rajada" stroke={theme.dangerText} strokeWidth={1.5} strokeDasharray="4 3" dot={false}
                            label={{ position:'top', fontSize:10, fontWeight:700, fill:theme.dangerText, offset:8 }} name="Rajada km/h"/>
                        </>
                      )}
                      {(climaTab==='temp'||climaTab==='delta') && <Line type="monotone" dataKey={climaTab==='temp'?'temp':'delta'} stroke={cor} strokeWidth={2.5} dot={{r:2}}/>}
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              )
            })()}

            {/* Previsão resumida por dia — clique num dia pra ver o gráfico por hora dele
                acima. Cards flexíveis (sem scroll lateral): encolhem pra caber todos na
                largura da tela, em vez de estourar e precisar arrastar. */}
            <div style={{display:'flex',gap:4}}>
              {tempoDias.map((d,i)=>{
                const dataObj = new Date(d.data+'T12:00:00')
                const diaLabel = i===0?'Hoje':dataObj.toLocaleDateString('pt-BR',{weekday:'short'}).replace('.','')
                const chuvoso = d.chuvaProb>=60, nublado = d.chuvaProb>=25
                const WIcon = chuvoso?CloudRain:nublado?Cloud:Sun
                const wc = chuvoso?'#2f6fed':nublado?theme.textFaint:theme.warningText
                const ativo = (diaSelecionado||tempoDias[0].data)===d.data
                return (
                  <div key={d.data} onClick={()=>{ setDiaSelecionado(d.data); setClimaDirHora(null) }} style={{flex:'1 1 0',minWidth:0,background:ativo?theme.successBg:'#fff',borderRadius:12,border:ativo?'1px solid #00A86B':`1px solid ${theme.cardBorder}`,padding:'8px 2px',textAlign:'center',cursor:'pointer'}}>
                    <div style={{fontSize:9.5,fontWeight:700,textTransform:'capitalize',color:ativo?'#00A86B':theme.textMuted,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{diaLabel}</div>
                    <WIcon size={17} color={wc} strokeWidth={1.8} fill={!chuvoso&&!nublado?'#fde68a':'none'} style={{margin:'4px auto',display:'block'}}/>
                    {climaTab==='temp' && <div style={{fontSize:10.5,fontWeight:700,color:theme.text,fontFamily:"'Poppins',sans-serif",whiteSpace:'nowrap'}}>{Math.round(d.tempMax)}°<span style={{color:theme.textFaint,fontWeight:600}}>/{Math.round(d.tempMin)}°</span></div>}
                    {climaTab==='chuva' && <div style={{fontSize:11,fontWeight:700,color:'#2f6fed',fontFamily:"'Poppins',sans-serif"}}>{Math.round(d.chuvaProb)}%</div>}
                    {climaTab==='vento' && <div style={{fontSize:10,fontWeight:700,color:theme.text,fontFamily:"'Poppins',sans-serif",whiteSpace:'nowrap'}}>{Math.round(d.ventoMax)}km/h</div>}
                    {climaTab==='delta' && <div style={{fontSize:11,fontWeight:700,color:d.deltaTClass?d.deltaTClass.cor:theme.text,fontFamily:"'Poppins',sans-serif"}}>{d.deltaT!=null?d.deltaT.toFixed(1):'—'}</div>}
                    {climaTab==='direcao' && (
                      <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:2,fontSize:10.5,fontWeight:700,color:theme.text,fontFamily:"'Poppins',sans-serif"}}>
                        {d.ventoDir!=null ? <><SetaVento graus={d.ventoDir} tam={11}/>{cardinalDoVento(d.ventoDir)}</> : '—'}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            <RadarChuva lat={parseFloat(String(tempoLat).replace(',','.'))} lng={parseFloat(String(tempoLng).replace(',','.'))}/>

            {/* Segundo radar (IPMet/Unesp): testamos embutir via proxy reverso (api/ipmet-proxy.js)
                pra contornar o CSP frame-ancestors do servidor deles, e o proxy resolve o CSP da
                página externa — mas a página deles carrega o mapa de verdade dentro de OUTRO
                iframe interno (2cappiGis.html), servido direto por ipmetradar.com.br, que tem o
                mesmo bloqueio de CSP e não passa pelo nosso proxy. Resultado: só a casca (logo/
                menu) aparece, sem o radar. Por isso ficou como link só, mais simples e confiável. */}
            <div style={{background:theme.card,borderRadius:20,border:`1px solid ${theme.cardBorder}`,overflow:'hidden',boxShadow:'0 6px 20px rgba(11,18,16,0.05)',padding:'14px'}}>
              <div style={{fontSize:13,fontWeight:700,color:theme.text,fontFamily:"'Poppins',sans-serif",marginBottom:6}}>🛰️ Radar GIS Local (IPMet)</div>
              <div style={{fontSize:11,color:theme.textFaint2,marginBottom:10}}>Segunda opção de radar, do IPMet/Unesp, útil pra comparar com o de cima. O servidor deles não permite abrir dentro do app.</div>
              <a href="https://www.ipmetradar.com.br//2mobileGis.php" target="_blank" rel="noreferrer"
                style={{display:'block',textAlign:'center',background:'#00A86B',color:'#fff',borderRadius:12,padding:'10px 14px',fontSize:13,fontWeight:700,textDecoration:'none'}}>
                Abrir Radar IPMet em nova aba ↗
              </a>
            </div>

            <div style={{fontSize:10,color:'#aaa',textAlign:'center'}}>Fonte: {({meteoblue:'Meteoblue',tomorrow:'Tomorrow.io',open_meteo:'Open-Meteo'})[tempoProvedor]||'—'} · Umidade e Delta T estimados às 13h, referência para o horário mais comum de aplicação. Radar: RainViewer + IPMet.</div>
          </>
        )}
      </div>
      <BottomNav/>
      {toast&&<div style={s.toast}>{toast}</div>}
      <ExitConfirmModal/>
      <ConfirmDialogModal/>
    </div>
  )

  // Previsão do tempo do voo agendado — busca sempre que o card é exibido, usando a
  // fazenda vinculada (precisa ter lat/lng cadastrados pelo admin em Fazendas & Clientes).
  const AgendaClimaBadge = ({fz, data}) => {
    const [clima,setClima] = useState(null)
    const [loading,setLoading] = useState(false)
    useEffect(()=>{
      if(!fz?.lat||!fz?.lng||!data){ setClima(null); return }
      let cancelled = false
      setLoading(true)
      fetch(`https://api.open-meteo.com/v1/forecast?latitude=${fz.lat}&longitude=${fz.lng}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,windspeed_10m_max&hourly=temperature_2m,relativehumidity_2m&timezone=auto&forecast_days=16`)
        .then(r=>r.json())
        .then(d=>{
          if(cancelled) return
          const idx=(d.daily?.time||[]).indexOf(data)
          if(idx<0){ setClima(null); return }
          // Temperatura/umidade por volta das 13h (janela típica de aplicação) pra estimar o Delta T do dia
          const idxHora = (d.hourly?.time||[]).findIndex(t=>t.startsWith(data)&&t.endsWith('T13:00'))
          const tempMeioDia = idxHora>=0 ? d.hourly.temperature_2m[idxHora] : d.daily.temperature_2m_max[idx]
          const umidMeioDia = idxHora>=0 ? d.hourly.relativehumidity_2m[idxHora] : null
          const deltaT = umidMeioDia!=null ? calcDeltaT(tempMeioDia,umidMeioDia) : null
          setClima({
            tempMax:d.daily.temperature_2m_max[idx],tempMin:d.daily.temperature_2m_min[idx],
            chuvaProb:d.daily.precipitation_probability_max[idx],ventoMax:d.daily.windspeed_10m_max[idx],
            deltaT, deltaTClass: deltaT!=null?classificarClimaParam('delta_t',deltaT.toFixed(1)):null,
          })
        })
        .catch(()=>{ if(!cancelled) setClima(null) })
        .finally(()=>{ if(!cancelled) setLoading(false) })
      return ()=>{ cancelled=true }
    },[fz?.lat,fz?.lng,data])
    if(!fz?.lat||!fz?.lng) return null
    if(loading) return <div style={{fontSize:11,color:theme.textFaint2,marginTop:8}}>🌦️ Buscando previsão...</div>
    if(!clima) return null
    return (
      <div style={{background:theme.bg,borderRadius:10,padding:'8px 10px',marginTop:8,display:'flex',flexDirection:'column',gap:6,fontSize:11,color:theme.text}}>
        <div style={{display:'flex',gap:12,flexWrap:'wrap'}}>
          <span>🌡️ {clima.tempMin?.toFixed(0)}°-{clima.tempMax?.toFixed(0)}°C</span>
          <span>💧 {clima.chuvaProb}% chuva</span>
          <span>💨 {clima.ventoMax?.toFixed(0)} km/h</span>
        </div>
        {clima.deltaTClass && (
          <div style={{display:'inline-flex',alignItems:'center',gap:5,alignSelf:'flex-start',background:clima.deltaTClass.bg,color:clima.deltaTClass.cor,fontWeight:700,padding:'3px 9px',borderRadius:20}}>
            {clima.deltaTClass.icon} Delta T {clima.deltaT.toFixed(1)}°C — {clima.deltaTClass.label}
          </div>
        )}
      </div>
    )
  }

  // Distância em linha reta (Haversine) — não é distância de estrada real, é só uma
  // referência rápida de "quão longe" a fazenda está da posição atual do piloto.
  function distanciaKm(lat1,lng1,lat2,lng2){
    const R = 6371
    const dLat = (lat2-lat1)*Math.PI/180, dLng = (lng2-lng1)*Math.PI/180
    const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLng/2)**2
    return R * 2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a))
  }
  const DistanciaBadge = ({fz}) => {
    // Se o GPS do login não pegou (permissão negada na hora, sem sinal etc.), tenta de novo
    // aqui — é um resumo de viagem, então vale a pena insistir em vez de só sumir a linha.
    useEffect(()=>{
      if(gpsPos || !navigator.geolocation) return
      navigator.geolocation.getCurrentPosition(
        pos=>setGpsPos({lat:pos.coords.latitude,lng:pos.coords.longitude}),
        ()=>{}, {enableHighAccuracy:true,timeout:10000}
      )
    },[])
    if(!fz?.lat || !fz?.lng) return null
    if(!gpsPos) return <span style={{fontSize:11,color:'#aaa',fontStyle:'italic'}}>📏 Ative o GPS pra ver a distância</span>
    const km = distanciaKm(gpsPos.lat,gpsPos.lng,fz.lat,fz.lng)
    return <span style={{fontSize:11,color:theme.textFaint2}}>📏 ≈{km.toFixed(0)} km em linha reta da sua posição</span>
  }

  if(view==='calculadora') {
    // Cada unidade pertence a uma família física: volume (L/mL) ou massa (kg/g) — produto
    // sólido não entra na conta de água/vazão (que é sempre em L/ha) nem soma com líquido
    // num único total, senão o número final não quer dizer nada.
    const familiaDe = u => (u==='kg/ha'||u==='g/ha') ? 'massa' : 'vol'
    const fatorBaseDe = u => (u==='mL/ha'||u==='g/ha') ? 1/1000 : 1 // -> L (vol) ou kg (massa)

    // Vazão total = volume da CALDA PRONTA por hectare (água + produtos líquidos), não só
    // água — então a água por hectare é o que sobra da vazão depois de tirar os líquidos.
    const vazaoN = parseFloat(calcVazao)||0
    const aguaN = parseFloat(calcAgua)||0
    const areaN = parseFloat(calcArea)||0
    const produtosPorHa = calcProdutos.reduce((a,p)=>{
      if (familiaDe(p.unidade)!=='vol') return a
      const dose = parseFloat(p.dose)||0
      return a + dose*fatorBaseDe(p.unidade)
    },0)
    const aguaPorHa = vazaoN-produtosPorHa
    const vazaoInsuficiente = vazaoN>0 && produtosPorHa>0 && aguaPorHa<=0
    const area = calcModo==='agua' ? (aguaPorHa>0?aguaN/aguaPorHa:0) : areaN
    const produtosCalc = calcProdutos.map(p=>{
      const dose = parseFloat(p.dose)||0
      const familia = familiaDe(p.unidade)
      const totalBase = dose*fatorBaseDe(p.unidade)*area
      return { ...p, totalBase, familia }
    })
    const totalProdutosVol = produtosCalc.filter(p=>p.familia==='vol').reduce((a,p)=>a+p.totalBase,0)
    const totalProdutosMassa = produtosCalc.filter(p=>p.familia==='massa').reduce((a,p)=>a+p.totalBase,0)
    const agua = calcModo==='agua' ? aguaN : Math.max(0,aguaPorHa*area)
    const totalCalda = agua+totalProdutosVol
    const addProduto = () => setCalcProdutos(ps=>[...ps,{nome:'',dose:'',unidade:'L/ha',custom:false}])
    const removeProduto = i => setCalcProdutos(ps=>ps.filter((_,idx)=>idx!==i))
    const updProduto = (i,campo,v) => setCalcProdutos(ps=>ps.map((p,idx)=>idx===i?{...p,[campo]:v}:p))
    const ORDEM_ADICAO = [
      ['💧','Água — ponto inicial','Adicione água limpa no tanque até cerca de 1/3 do volume total.'],
      ['🧴','Adjuvantes','Adicione os adjuvantes e faça a pré-mistura com a água.'],
      ['🧂','Produtos sólidos (WG/WP)','Adicione os produtos sólidos e mantenha a agitação até dissolver.'],
      ['🧪','Produtos líquidos','Adicione os produtos líquidos em seguida, mantendo a agitação.'],
      ['💧','Completar com água','Complete o volume de água restante até o total desejado.'],
      ['✅','Aplicação','A calda está pronta. Mantenha a agitação durante toda a aplicação.'],
    ]
    return (
      <div style={{...s.wrap,paddingBottom:base(90)}}>
        <div style={s.header}>
          <div style={s.headerInner}>
            <div style={s.logo}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#22c476" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg><span style={s.logoTxt}>Orofly<span style={s.dot}>.</span></span></div>
            <div style={{display:'flex',gap:6}}>
              {onSwitchMode&&<button style={s.switchBtn} onClick={onSwitchMode}>⚙️ Admin</button>}
              <button style={s.logoutBtn} onClick={tentarSair}>Sair</button>
            </div>
          </div>
          <div style={s.headerSub}>🧪 Calculadora de Calda</div>
        </div>

        <div style={{padding:16,display:'flex',flexDirection:'column',gap:14}}>
          <button style={{...s.nowBtn,padding:'10px 16px',fontSize:13,alignSelf:'flex-start'}} onClick={()=>setView('home')}>← Voltar</button>

          <div style={{display:'flex',background:theme.divider,borderRadius:16,padding:4,gap:4}}>
            <button style={{flex:1,background:calcModo==='agua'?'#fff':'transparent',color:calcModo==='agua'?theme.text:theme.textMuted,border:'none',borderRadius:12,padding:'10px 8px',fontSize:12.5,fontWeight:700,cursor:'pointer',boxShadow:calcModo==='agua'?'0 2px 8px rgba(11,18,16,0.08)':'none'}}
              onClick={()=>setCalcModo('agua')}>Tenho água disponível</button>
            <button style={{flex:1,background:calcModo==='area'?'#fff':'transparent',color:calcModo==='area'?theme.text:theme.textMuted,border:'none',borderRadius:12,padding:'10px 8px',fontSize:12.5,fontWeight:700,cursor:'pointer',boxShadow:calcModo==='area'?'0 2px 8px rgba(11,18,16,0.08)':'none'}}
              onClick={()=>setCalcModo('area')}>Tenho área definida</button>
          </div>

          <div style={{fontSize:11,color:theme.textMuted,background:'#e6f1fb',borderRadius:10,padding:'8px 10px',lineHeight:1.4}}>ℹ️ A vazão informada (L/ha) é o <strong>volume total da calda</strong> (água + produtos), não só água.</div>

          <div style={{background:theme.card,borderRadius:20,border:`1px solid ${theme.cardBorder}`,padding:16,boxShadow:'0 6px 20px rgba(11,18,16,0.05)'}}>
            {calcModo==='agua'
              ? <FI label="ÁGUA DISPONÍVEL (LITROS)" ph="Ex: 250" val={calcAgua} onChange={e=>setCalcAgua(e.target.value)} type="number"/>
              : <FI label="ÁREA (HECTARES)" ph="Ex: 25" val={calcArea} onChange={e=>setCalcArea(e.target.value)} type="number"/>}
            <FI label="VAZÃO TOTAL DA CALDA (L/HA)" ph="Ex: 15" val={calcVazao} onChange={e=>setCalcVazao(e.target.value)} type="number"/>
            {vazaoInsuficiente ? (
              <div style={{fontSize:11.5,color:theme.dangerText,background:theme.dangerBg,borderRadius:10,padding:'8px 10px'}}>⚠️ A vazão total precisa ser maior que a soma dos produtos por hectare ({produtosPorHa.toFixed(3)} L/ha) — senão não sobra água.</div>
            ) : (
              <div style={{background:theme.bg,borderRadius:14,padding:'12px 14px',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                <span style={{fontSize:12.5,color:theme.textMuted,fontWeight:600}}>{calcModo==='agua'?'Área possível de aplicar':'Água necessária'}</span>
                <span style={{fontFamily:"'Poppins',sans-serif",fontWeight:800,fontSize:19,color:'#00A86B'}}>{calcModo==='agua' ? formatarHa(areaPossivel(area)) : formatarQtd(agua,'vol')}</span>
              </div>
            )}
          </div>

          <div style={{background:theme.card,borderRadius:20,border:`1px solid ${theme.cardBorder}`,padding:16,boxShadow:'0 6px 20px rgba(11,18,16,0.05)'}}>
            <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:10,fontFamily:"'Poppins',sans-serif"}}>PRODUTOS</div>
            {calcProdutos.map((p,i)=>(
              <div key={i} style={{marginBottom:8}}>
                <div style={{display:'flex',gap:6,alignItems:'center'}}>
                  {p.custom ? (
                    <input placeholder="Nome do produto" value={p.nome} onChange={e=>updProduto(i,'nome',e.target.value)} autoFocus
                      style={{flex:'2 1 0',minWidth:0,border:'1px solid #e0ece5',borderRadius:10,padding:'10px 10px',fontSize:13,fontFamily:"'Poppins',sans-serif",outline:'none'}}/>
                  ) : (
                    <select value={p.nome} onChange={e=>{
                        const v = e.target.value
                        if (v==='__outro__') { setCalcProdutos(ps=>ps.map((pp,idx)=>idx===i?{...pp,custom:true,nome:''}:pp)); return }
                        const pd = produtosDB.find(x=>x.nome===v)
                        const doseAuto = pd && pd.dose_auto!==false && pd.dose_padrao!=null ? String(pd.dose_padrao) : p.dose
                        const UNIDADE_MAP = { mL:'mL/ha', ml:'mL/ha', kg:'kg/ha', Kg:'kg/ha', KG:'kg/ha', g:'g/ha', G:'g/ha' }
                        const un = pd ? (UNIDADE_MAP[pd.unidade] || 'L/ha') : p.unidade
                        setCalcProdutos(ps=>ps.map((pp,idx)=>idx===i?{...pp,nome:v,dose:doseAuto,unidade:un}:pp))
                      }}
                      style={{flex:'2 1 0',minWidth:0,border:'1px solid #e0ece5',borderRadius:10,padding:'10px 10px',fontSize:13,fontFamily:"'Poppins',sans-serif",outline:'none',background:theme.card}}>
                      <option value="">Selecione...</option>
                      {produtosDB.filter(pd=>pd.ativo).map(pd=><option key={pd.nome} value={pd.nome}>{pd.nome}</option>)}
                      <option value="__outro__">Outros (digitar)</option>
                    </select>
                  )}
                  <input placeholder="Dose" type="number" value={p.dose} onChange={e=>updProduto(i,'dose',e.target.value)}
                    style={{flex:'1 1 0',minWidth:0,border:'1px solid #e0ece5',borderRadius:10,padding:'10px 8px',fontSize:13,fontFamily:"'Poppins',sans-serif",outline:'none'}}/>
                  <select value={p.unidade} onChange={e=>updProduto(i,'unidade',e.target.value)}
                    style={{border:'1px solid #e0ece5',borderRadius:10,padding:'10px 6px',fontSize:11.5,fontFamily:"'Poppins',sans-serif",outline:'none',background:theme.card}}>
                    <option value="L/ha">L/ha</option>
                    <option value="mL/ha">mL/ha</option>
                    <option value="g/ha">g/ha</option>
                    <option value="kg/ha">kg/ha</option>
                  </select>
                  <span style={{minWidth:58,textAlign:'right',fontFamily:"'Poppins',sans-serif",fontWeight:700,fontSize:12.5,color:'#00A86B',flexShrink:0}}>{formatarQtd(produtosCalc[i].totalBase, produtosCalc[i].familia)}</span>
                  {calcProdutos.length>1 && <button onClick={()=>removeProduto(i)} style={{background:theme.dangerBg,color:theme.dangerText,border:'none',borderRadius:8,width:26,height:26,fontSize:13,cursor:'pointer',flexShrink:0}}>✕</button>}
                </div>
                {p.custom && <button onClick={()=>updProduto(i,'custom',false)} style={{background:'none',border:'none',color:theme.textFaint2,fontSize:10.5,fontWeight:600,cursor:'pointer',padding:'4px 0 0'}}>‹ Escolher da lista de produtos</button>}
              </div>
            ))}
            <button onClick={addProduto} style={{width:'100%',background:theme.bg,color:'#00A86B',border:'1px dashed #b8ddc9',borderRadius:10,padding:'10px',fontSize:12.5,fontWeight:700,cursor:'pointer',marginTop:4}}>+ Adicionar produto</button>
          </div>

          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
            {[
              // Sem arredondar a ponto de perder produto: mL/g abaixo de 1 L/1 kg, 3 casas acima
              // (ver lib/calda). A área digitada aparece como foi digitada.
              ['💧 Água total', formatarQtd(agua,'vol')],
              ...(totalProdutosVol>0 ? [['🧪 Total líquidos', formatarQtd(totalProdutosVol,'vol')]] : []),
              ...(totalProdutosMassa>0 ? [['🧂 Total sólidos', formatarQtd(totalProdutosMassa,'massa')]] : []),
              ['🧴 Total da calda', formatarQtd(totalCalda,'vol')],
              ['🌾 Área aplicada', calcModo==='agua' ? formatarHa(areaPossivel(area)) : formatarHa(area, 4)],
            ].map(([label,val])=>(
              <div key={label} style={{background:theme.card,border:`1px solid ${theme.cardBorder}`,borderRadius:16,padding:'12px 14px'}}>
                <div style={{fontSize:10,color:theme.textFaint,fontWeight:600}}>{label}</div>
                <div style={{fontFamily:"'Poppins',sans-serif",fontWeight:800,fontSize:16,color:theme.text,marginTop:2}}>{val}</div>
              </div>
            ))}
          </div>

          <div style={{background:theme.card,borderRadius:20,border:`1px solid ${theme.cardBorder}`,padding:16,boxShadow:'0 6px 20px rgba(11,18,16,0.05)'}}>
            <div style={{fontSize:13,fontWeight:700,fontFamily:"'Poppins',sans-serif",marginBottom:12}}>📋 Ordem de adição dos produtos</div>
            <div style={{display:'flex',flexDirection:'column',gap:10}}>
              {ORDEM_ADICAO.map(([icon,titulo,desc],i)=>(
                <div key={i} style={{display:'flex',gap:10,alignItems:'flex-start'}}>
                  <span style={{width:24,height:24,borderRadius:'50%',background:'#00A86B',color:'#fff',fontSize:11,fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>{i+1}</span>
                  <div>
                    <div style={{fontSize:12.5,fontWeight:700}}>{icon} {titulo}</div>
                    <div style={{fontSize:11.5,color:theme.textFaint2,marginTop:1}}>{desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{fontSize:11,color:theme.warningText2,background:theme.warningBg,borderRadius:10,padding:'10px 12px'}}>⚠️ Siga sempre a bula/receituário e use os EPIs adequados no preparo da calda.</div>
        </div>
      </div>
    )
  }

  if(view==='agenda') return (
    <div style={{...s.wrap,paddingBottom:base(90)}}>
      <div style={s.header}>
        <div style={s.headerInner}>
          <div style={s.logo}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#22c476" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg><span style={s.logoTxt}>Orofly<span style={s.dot}>.</span></span></div>
          <div style={{display:'flex',gap:6}}>
            {onSwitchMode&&<button style={s.switchBtn} onClick={onSwitchMode}>⚙️ Admin</button>}
            <button style={s.logoutBtn} onClick={tentarSair}>Sair</button>
          </div>
        </div>
        <div style={s.headerSub}>📅 Minha Agenda</div>
      </div>

      {(()=>{
        const hojeD = new Date(); hojeD.setHours(0,0,0,0)
        const segunda = new Date(hojeD); segunda.setDate(segunda.getDate()-((segunda.getDay()+6)%7))
        const dias = [...Array(7)].map((_,i)=>{ const d=new Date(segunda); d.setDate(d.getDate()+i); return d })
        const toStr = d => d.toISOString().slice(0,10)
        return (
          <div style={{display:'flex',justifyContent:'space-between',padding:'12px 14px 4px'}}>
            {dias.map(d=>{
              const dStr = toStr(d)
              const isToday = d.getTime()===hojeD.getTime()
              const isSel = agendaDiaFiltro===dStr
              const temAgenda = minhaAgenda.some(a=>a.data_prevista===dStr)
              return (
                <div key={dStr} onClick={()=>setAgendaDiaFiltro(isSel?'':dStr)} style={{display:'flex',flexDirection:'column',alignItems:'center',gap:5,width:32,cursor:'pointer'}}>
                  <span style={{fontSize:9,color:'#a9beb1',fontWeight:700}}>{d.toLocaleDateString('pt-BR',{weekday:'short'}).replace('.','').toUpperCase()}</span>
                  <span style={{width:30,height:30,borderRadius:'50%',display:'flex',alignItems:'center',justifyContent:'center',fontFamily:"'Poppins',sans-serif",fontWeight:700,fontSize:12.5,color:isSel?'#fff':theme.text,background:isSel?'#00A86B':isToday?theme.successBg:'transparent'}}>{d.getDate()}</span>
                  <span style={{width:4,height:4,borderRadius:'50%',background:'#00A86B',opacity:temAgenda?1:0}}/>
                </div>
              )
            })}
          </div>
        )
      })()}

      <div style={{padding:16,display:'flex',flexDirection:'column',gap:10}}>
        {agendaDiaFiltro && (
          <button style={{...s.nowBtn,padding:'8px 14px',fontSize:12,alignSelf:'flex-start',background:theme.bg,color:theme.textMuted}} onClick={()=>setAgendaDiaFiltro('')}>✕ Ver semana toda</button>
        )}

        {(()=>{
          const agendaFiltrada = agendaDiaFiltro ? minhaAgenda.filter(a=>a.data_prevista===agendaDiaFiltro) : minhaAgenda
          if(loadingAgenda) return <div style={{textAlign:'center',color:theme.textMuted,padding:40}}>Carregando...</div>
          if(agendaFiltrada.length===0) return <div style={{textAlign:'center',color:theme.textMuted,padding:40,background:theme.card,borderRadius:20,border:`1px solid ${theme.cardBorder}`}}>{agendaDiaFiltro?'Nada programado nesse dia':'Nenhum voo programado pelo admin ainda'}</div>
          return agendaFiltrada.map(a=>{
          const hoje = new Date(); hoje.setHours(0,0,0,0)
          const atrasado = a.status==='pendente' && new Date(a.data_prevista+'T00:00:00')<hoje
          const STATUS_BADGE = {pendente:{label:'Pendente',bg:theme.warningBg,cor:theme.warningText},concluido:{label:'Concluído',bg:theme.successBg,cor:'#00A86B'},cancelado:{label:'Cancelado',bg:theme.dangerBg,cor:theme.dangerText},recusado:{label:'Recusado',bg:theme.dangerBg,cor:theme.dangerText}}
          const badge = STATUS_BADGE[a.status]||STATUS_BADGE.pendente
          return (
            <div key={a.id} style={{background:theme.card,borderRadius:20,border:`1px solid ${theme.cardBorder}`,padding:16,boxShadow:'0 6px 20px rgba(11,18,16,0.05)'}}>
              <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:6}}>
                <span style={{background:badge.bg,color:badge.cor,fontSize:10,fontWeight:700,padding:'2px 8px',borderRadius:20}}>{badge.label}</span>
                {atrasado&&<span style={{background:theme.dangerBg,color:theme.dangerText,fontSize:10,fontWeight:700,padding:'2px 8px',borderRadius:20}}>⚠️ Atrasado</span>}
                {a.ordem_servico&&<span style={{background:theme.divider,color:theme.textMuted,fontFamily:'ui-monospace,monospace',fontSize:10,fontWeight:600,padding:'2px 8px',borderRadius:20}}>OS {a.ordem_servico}</span>}
              </div>
              <div style={{fontWeight:700,fontSize:15,fontFamily:"'Poppins',sans-serif"}}>{a.cliente} — {a.fazenda}{a.talhao?<span style={{fontWeight:400,fontSize:12,color:theme.textFaint2}}> ({a.talhao})</span>:''}</div>
              <div style={{fontSize:12,color:theme.textFaint2,marginTop:2}}>{new Date(a.data_prevista+'T12:00:00').toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'2-digit'})}{a.produto?` · ${a.produto}`:''}{a.veiculo_id?` · 🚗 ${veiculosDB.find(v=>v.id===a.veiculo_id)?.placa||''}`:''}</div>
              {(a.produtos?.length>1) && (
                <div style={{fontSize:11.5,color:theme.textMuted,marginTop:4}}>
                  {a.produtos.map((p,i)=><div key={i}>🧪 {p.produto}{p.dose?` — ${p.dose}`:''}{p.qtd_estimada?` (leva ≈${Number(p.qtd_estimada).toLocaleString('pt-BR',{maximumFractionDigits:1})} ${p.unidade||''})`:''}</div>)}
                </div>
              )}
              {a.observacao&&<div style={{fontSize:12,color:theme.textMuted,marginTop:6,fontStyle:'italic'}}>{a.observacao}</div>}
              <AgendaClimaBadge fz={fazendasDB.find(fz=>fz.cliente===a.cliente&&fz.nome===a.fazenda)} data={a.data_prevista}/>
              <div style={{marginTop:4}}><DistanciaBadge fz={fazendasDB.find(fz=>fz.cliente===a.cliente&&fz.nome===a.fazenda)}/></div>
              {a.status==='recusado'&&a.motivo_recusa&&(
                <div style={{background:theme.dangerBg,color:'#a3221e',borderRadius:10,padding:'8px 10px',marginTop:8,fontSize:12}}>Motivo: {a.motivo_recusa}</div>
              )}
              <div style={{display:'flex',gap:8,marginTop:12}}>
                <button style={{...sw.btnG,background:theme.bg,color:theme.textMuted,flex:'0 0 110px',padding:'12px 8px'}} onClick={()=>setAgendaDetalhe(a)}>📋 Detalhes</button>
                {a.status==='pendente'&&(
                  <>
                    <button style={{...sw.btnG,background:theme.dangerBg,color:theme.dangerText,flex:'0 0 46px',padding:'12px 4px'}} onClick={()=>{setRecusaModal(a);setRecusaMotivo('')}}>❌</button>
                    <button style={{...sw.btnG,flex:1,padding:'12px'}} onClick={()=>iniciarVooAgendado(a)}>🚁 Iniciar este voo</button>
                  </>
                )}
              </div>
            </div>
          )
        })
        })()}
      </div>
      <BottomNav/>
      {toast&&<div style={s.toast}>{toast}</div>}
      <ExitConfirmModal/>
      <ConfirmDialogModal/>
      {agendaDetalhe && (()=>{
        const fz = fazendasDB.find(fz=>fz.cliente===agendaDetalhe.cliente&&fz.nome===agendaDetalhe.fazenda)
        return (
          <div style={s.modalOverlay} onClick={()=>setAgendaDetalhe(null)}>
            <div style={{...s.modal,paddingBottom:base(24),textAlign:'left'}} onClick={e=>e.stopPropagation()}>
              <div style={s.modalTitle}>📋 {agendaDetalhe.cliente} — {agendaDetalhe.fazenda}</div>
              <div style={{fontSize:13,color:theme.textMuted,marginBottom:14}}>
                {new Date(agendaDetalhe.data_prevista+'T12:00:00').toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'2-digit'})}
                {agendaDetalhe.talhao&&` · Talhão ${agendaDetalhe.talhao}`}
                {agendaDetalhe.ordem_servico&&` · OS ${agendaDetalhe.ordem_servico}`}
              </div>
              {(agendaDetalhe.produtos?.length ? agendaDetalhe.produtos : (agendaDetalhe.produto?[{produto:agendaDetalhe.produto,dose:agendaDetalhe.dose}]:[])).map((p,i)=>(
                <div key={i} style={{background:theme.bg,borderRadius:10,padding:'10px 12px',marginBottom:6,fontSize:13}}>
                  <strong>🧪 {p.produto}</strong>{p.dose&&<span style={{color:theme.textMuted}}> · Dose: {p.dose}</span>}
                  {p.qtd_estimada&&<div style={{color:'#00A86B',fontWeight:600,fontSize:12,marginTop:2}}>≈ leve {Number(p.qtd_estimada).toLocaleString('pt-BR',{maximumFractionDigits:2})} {p.unidade||''}</div>}
                </div>
              ))}
              {agendaDetalhe.drone && (
                <div style={{background:theme.bg,borderRadius:10,padding:'10px 12px',marginBottom:10,fontSize:13}}>
                  <strong>🚁 Drone:</strong> {agendaDetalhe.drone}
                </div>
              )}
              {agendaDetalhe.veiculo_id && (
                <div style={{background:theme.bg,borderRadius:10,padding:'10px 12px',marginBottom:10,fontSize:13}}>
                  <strong>🚗 Carro:</strong> {veiculosDB.find(v=>v.id===agendaDetalhe.veiculo_id)?.placa||'—'}
                </div>
              )}
              {agendaDetalhe.observacao && (
                <div style={{fontSize:13,color:theme.textMuted,marginBottom:10,fontStyle:'italic'}}>{agendaDetalhe.observacao}</div>
              )}
              <div style={{marginBottom:10}}>
                <AgendaClimaBadge fz={fz} data={agendaDetalhe.data_prevista}/>
              </div>
              {fz?.lat && fz?.lng ? (
                <div style={{background:theme.divider,borderRadius:10,padding:'10px 12px',marginBottom:14,fontSize:12,color:theme.textMuted}}>
                  📍 {fz.lat}, {fz.lng}{fz.cep?` · CEP ${fz.cep}`:''}
                  <div style={{marginTop:4}}><DistanciaBadge fz={fz}/></div>
                  <a href={`https://maps.google.com/?q=${fz.lat},${fz.lng}`} target="_blank" rel="noreferrer" style={{display:'block',marginTop:6,color:'#00A86B',fontWeight:600,textDecoration:'none'}}>🗺️ Abrir rota no Maps</a>
                </div>
              ) : (
                <div style={{fontSize:11,color:'#aaa',marginBottom:14,fontStyle:'italic'}}>Essa fazenda ainda não tem localização cadastrada.</div>
              )}
              {fz?.mapa_pdf_path && (
                <button style={{width:'100%',background:theme.successBg,color:'#00A86B',border:'none',borderRadius:14,padding:'10px',fontSize:12.5,fontWeight:600,cursor:'pointer',marginBottom:12}}
                  onClick={()=>setMapaViewerOpen(true)}>🗺️ Ver mapa da fazenda</button>
              )}
              {mapaViewerOpen && fz && <MapaFazendaViewer supabase={supabase} fazenda={fz} onClose={()=>setMapaViewerOpen(false)}/>}
              <div style={{display:'flex',gap:8}}>
                {agendaDetalhe.status==='pendente'&&(
                  <button style={{...s.shareBtn,background:theme.dangerBg,color:theme.dangerText,flex:1}} onClick={()=>{setRecusaModal(agendaDetalhe);setRecusaMotivo('')}}>❌ Recusar</button>
                )}
                <button style={{...s.shareBtn,background:theme.bg,color:theme.textMuted,flex:1}} onClick={()=>setAgendaDetalhe(null)}>Fechar</button>
              </div>
            </div>
          </div>
        )
      })()}
      {recusaModal && (
        <div style={s.modalOverlay} onClick={()=>setRecusaModal(null)}>
          <div style={{...s.modal,paddingBottom:base(24)}} onClick={e=>e.stopPropagation()}>
            <div style={s.modalTitle}>❌ Recusar agendamento</div>
            <p style={{fontSize:13,color:theme.textMuted,marginBottom:12,lineHeight:1.5}}>{recusaModal.cliente} — {recusaModal.fazenda}. O admin vai ver o motivo que você digitar aqui.</p>
            <textarea style={{width:'100%',border:`1px solid ${theme.cardBorder2}`,borderRadius:10,padding:'10px 12px',fontSize:13,outline:'none',boxSizing:'border-box',minHeight:80,fontFamily:"'Poppins',sans-serif",resize:'vertical'}}
              placeholder="Ex: sem condição climática, drone em manutenção, muito longe..." value={recusaMotivo} onChange={e=>setRecusaMotivo(e.target.value)}/>
            <div style={{display:'flex',gap:10,marginTop:14}}>
              <button style={{...s.shareBtn,background:theme.bg,color:theme.textMuted,flex:1}} onClick={()=>setRecusaModal(null)}>Cancelar</button>
              <button style={{...s.shareBtn,background:theme.dangerText,flex:1,opacity:recusaSaving?.6:1}} disabled={recusaSaving} onClick={confirmarRecusa}>{recusaSaving?'Enviando...':'Confirmar recusa'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  return (
    <div style={sw.wrap}>
      <WHeader/>

      {/* ══ STEP 1 — IDENTIFICAÇÃO ══ */}
      {wizardStep===1&&(
        <>
          <div style={sw.body}>
            <div style={sw.pageTitle}>Identificação</div>
            <div style={sw.pageSub}>Passo 1 de 5: Dados do voo</div>

            {/* Piloto — só exibe */}
            <div style={{...sw.fw,background:theme.bg,borderRadius:10,padding:'10px 14px',marginBottom:14}}>
              <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,fontFamily:"'Poppins',sans-serif",marginBottom:3}}>PILOTO</div>
              <div style={{fontSize:14,fontWeight:600,color:'#00A86B'}}>{profile?.nome}</div>
            </div>

            <FS label="CULTURA" val={form.cultura} onChange={e=>{setForm(f=>({...f,cultura:e.target.value}));autoGPS()}}>
              <option value="">Selecione a Cultura...</option>
              {(culturasDB.length ? culturasDB.map(c=>c.nome) : CULTURAS_PADRAO).map(c=><option key={c}>{c}</option>)}
            </FS>

            <FS label="CLIENTE" val={form.cliente} onChange={e=>{
              setForm(f=>{ const n={...f,cliente:e.target.value,fazenda:'',produto:'',produtos:[''],talhao:'',localizacao:'',area_ha:''}; return {...n, ...padroesDoFormulario(n)} });setTalhaoSearch('');autoGPS()
            }}>
              <option value="">Selecione o Cliente...</option>
              {CLIENTES.map(c=><option key={c}>{c}</option>)}
            </FS>
            {form.cliente==='Outros'&&<FI label="NOME DO CLIENTE" ph="Digite o nome..." val={form.clienteOutro} onChange={e=>setForm(f=>({...f,clienteOutro:e.target.value}))}/>}

            {/* FAZENDA — dropdown filtrado pelo cliente, com Outros */}
            {(()=>{
              const norm = s => (s||'').trim().toLowerCase().replace(/\s+/g,' ')
              // Progresso de um talhão específico (todos os pilotos) desde o último "zerar" da
              // fazenda no Admin. Voo de vários talhões: o que o piloto digitou em cada um (voos
              // da v9.8 em diante) ou, nos antigos, a área dividida pelo tamanho cadastrado —
              // ver rateioPorTalhao no pdf.js.
              const progressoTalhao = (fz, t, talhoesDaFazenda) => progressoDoTalhao(fz, t, talhoesDaFazenda)
              // Acha o voo Finalizado Parcial mais recente ainda em aberto pra esse talhão — de
              // QUALQUER piloto, não só o logado (outro piloto pode complementar o que já foi
              // feito). Usado pra oferecer "Continuar este voo" direto na lista de talhões.
              // Removido o vooAbertoDoTalhao: ele servia só pro atalho "Continuar (Fulano)" no
              // seletor de talhão, que agora não existe. Quem pega o resto abre o próprio voo.
              // Fazenda some da lista só quando TODOS os talhões dela estiverem concluídos
              const fazendaCompleta = (fz) => {
                const talhoesDaFazenda = talhoesDB.filter(t=>t.fazenda_id===fz.id)
                if(talhoesDaFazenda.length===0) return false
                return talhoesDaFazenda.every(t=>progressoTalhao(fz,t,talhoesDaFazenda)?.concluido ?? false)
              }
              // Permissão de fazenda — individual (Usuários > 📍) tem prioridade sobre o time: se
              // O piloto vê as fazendas atribuídas a ele (inteiras ou por talhão). Sem nenhuma
              // atribuição, vê todas — piloto novo não fica com a tela vazia sem entender.
              // Talhão atribuído também dá acesso à fazenda: sem isso o piloto com atribuição
              // parcial não enxergaria a fazenda pra chegar no talhão que é dele.
              const fazendasPorTalhao = [...new Set(
                talhoesDB.filter(t=>pilotoTalhoesIds.includes(t.id)).map(t=>t.fazenda_id)
              )]
              const permitidas = [...new Set([...pilotoFazendasIndividuais, ...fazendasPorTalhao])]
              // Só libera a lista inteira quando as permissões já chegaram E estão vazias.
              // Antes disso, "vazio" pode ser só a consulta em andamento.
              const semRestricao = permissoesConhecidas && permitidas.length===0
              const fazendasCliente = fazendasDB.filter(fz=>fz.cliente===form.cliente
                && (norm(fz.nome)===norm(form.fazenda) || !fazendaCompleta(fz))
                && (semRestricao || permitidas.includes(fz.id)))
              const temCadastro = fazendasCliente.length>0
              // O piloto TEM fazenda atribuída, mas nenhuma apareceu na lista local. Quase
              // sempre é cache velho: a fazenda foi cadastrada depois da última vez que o app
              // abriu com sinal. Sem este aviso, a tela só trocava o seletor por um campo de
              // texto em branco e o piloto concluía que não tinha serviço nenhum.
              const fazendasAtribuidasSumidas = permitidas.length>0
                && !fazendasDB.some(fz=>permitidas.includes(fz.id))
              // Comparação tolerante a maiúsculas/espaços — cadastro pode ter "Fazenda X " vs "FAZENDA X"
              const fazendaSel = fazendasCliente.find(fz=>norm(fz.nome)===norm(form.fazenda))
              const selectVal = fazendaSel ? fazendaSel.nome : (form.fazenda ? 'Outros' : '')
              return (
                <>
                  {temCadastro ? (
                    <>
                      <FS label="FAZENDA" val={selectVal} onChange={e=>{
                        const v=e.target.value==='Outros'?'':e.target.value
                        const fzEscolhida = fazendasCliente.find(fz=>norm(fz.nome)===norm(v))
                        // Produtos padrão da fazenda já vêm preenchidos — mesmo formato
                        // "NOME - DOSE" que o select de produto monta. É ponto de partida:
                        // o piloto troca, ajusta a dose ou remove no Passo 2.
                        // Fazenda sem padrão volta pro campo vazio em vez de manter o
                        // produto da fazenda anterior, que seria simplesmente errado.
                        const padrao = (fzEscolhida?.produtos_padrao||[]).filter(p=>p?.nome)
                        const produtosPadrao = padrao.length
                          ? padrao.map(p=>p.nome + (p.dose ? ` - ${p.dose}` : ''))
                          : ['']
                        setForm(f=>{ const n={...f,fazenda:v,produto:fzEscolhida?.produto||'',produtos:produtosPadrao,talhao:'',localizacao:'',area_ha:''}; return {...n, ...padroesDoFormulario(n)} });setTalhaoSearch('');autoGPS()
                      }}>
                        <option value="">Selecione a Fazenda...</option>
                        {fazendasCliente.map(fz=><option key={fz.id}>{fz.nome}</option>)}
                        <option>Outros</option>
                      </FS>
                      {(selectVal==='Outros')&&<FI label="NOME DA FAZENDA" ph="Digite o nome..." val={form.fazenda} onChange={e=>{setForm(f=>({...f,fazenda:e.target.value}));autoGPS()}}/>}
                    </>
                  ) : (
                    <>
                      {fazendasAtribuidasSumidas && (
                        <div style={{...sw.fw,background:theme.warningBg,border:`1px solid ${theme.warningText||'#c98a1c'}`,borderRadius:10,padding:'11px 13px',marginBottom:10}}>
                          <div style={{fontSize:12.5,fontWeight:700,color:theme.warningText2||theme.warningText,marginBottom:3}}>
                            ⚠️ Suas fazendas não carregaram
                          </div>
                          <div style={{fontSize:11.5,color:theme.warningText2||theme.warningText,lineHeight:1.5,marginBottom:9}}>
                            Você tem fazenda atribuída, mas ela ainda não chegou neste aparelho.
                            Costuma ser cadastro novo com o app aberto sem sinal.
                          </div>
                          <button onClick={()=>window.location.reload()}
                            style={{background:theme.warningText2||'#b45309',color:'#fff',border:'none',borderRadius:9,padding:'8px 14px',fontSize:12,fontWeight:700,cursor:'pointer'}}>
                            🔄 Atualizar agora
                          </button>
                        </div>
                      )}
                      <FI label="FAZENDA" ph="Nome da Fazenda" val={form.fazenda} onChange={e=>{setForm(f=>({...f,fazenda:e.target.value}));autoGPS()}}/>
                    </>
                  )}
                  {/* TALHÕES — lista multi-seleção; soma as áreas dos selecionados */}
                  {(()=>{
                    // Com atribuição parcial nesta fazenda, o piloto só vê os talhões dele.
                    // Sem nenhum talhão atribuído aqui, vê todos (fazenda inteira ou sem restrição).
                    const todosTalhoesFaz = fazendaSel ? talhoesDB.filter(t=>t.fazenda_id===fazendaSel.id) : []
                    const meusNestaFazenda = todosTalhoesFaz.filter(t=>pilotoTalhoesIds.includes(t.id))
                    const talhoesFaz = meusNestaFazenda.length>0 ? meusNestaFazenda : todosTalhoesFaz
                    const temTalhoes = talhoesFaz.length>0
                    const selecionados = (form.talhao||'').split(',').map(s=>s.trim()).filter(Boolean)
                    // ÁREA (HA) recebe o SALDO do talhão (o que ainda falta aplicar), não o tamanho
                    // cheio: num talhão de 100 ha com 60 já feitos por outros voos, o piloto vai
                    // voar 40 — e é 40 que precisa aparecer aqui e limitar o Passo 5. O tamanho
                    // real fica guardado em `area_talhao_total` só pra exibição.
                    const aplicarSelecao = (novos) => {
                      const escolhidos = talhoesFaz.filter(x=>novos.includes(x.nome))
                      const somaTotal = escolhidos.reduce((a,x)=>a+(parseFloat(x.area_ha)||0),0)
                      const saldos = {}
                      let somaSaldo = 0
                      escolhidos.forEach(x=>{
                        const prog = fazendaSel ? progressoTalhao(fazendaSel,x,talhoesFaz) : null
                        const saldo = prog ? Math.max(0,prog.falta) : (parseFloat(x.area_ha)||0)
                        saldos[x.nome] = +saldo.toFixed(2)
                        somaSaldo += saldo
                      })
                      const joined = ordenarNomes(novos).join(', ')
                      setForm(f=>({...f,talhao:joined,localizacao:joined,
                        area_ha: somaSaldo>0?String(parseFloat(somaSaldo.toFixed(2))):f.area_ha,
                        area_talhao_total: somaTotal>0?+somaTotal.toFixed(2):0,
                        saldoPorTalhao: saldos}))
                      autoGPS()
                    }
                    const toggleTalhao = (t) => {
                      const isSel = selecionados.includes(t.nome)
                      aplicarSelecao(isSel ? selecionados.filter(n=>n!==t.nome) : [...selecionados, t.nome])
                    }
                    // Esconde talhões já 100% concluídos da lista (evita reaplicar em cima do que já foi
                    // feito) — mas mantém visível se já estiver selecionado (ex: reabrindo um voo que já
                    // incluía esse talhão), pra não sumir uma seleção existente debaixo do piloto.
                    const talhoesDisponiveis = talhoesFaz.filter(t=>{
                      if(selecionados.includes(t.nome)) return true
                      const prog = fazendaSel ? progressoTalhao(fazendaSel,t,talhoesFaz) : null
                      return !(prog && prog.concluido)
                    })
                    const todosSelecionados = talhoesDisponiveis.length>0 && talhoesDisponiveis.every(t=>selecionados.includes(t.nome))
                    const toggleTodos = () => aplicarSelecao(todosSelecionados ? [] : talhoesDisponiveis.map(t=>t.nome))
                    const talhoesVisiveis = talhoesDisponiveis
                      .filter(t=>!talhaoSearch.trim() || t.nome.toLowerCase().includes(talhaoSearch.trim().toLowerCase()))
                    if (temTalhoes) return (
                      <div style={{...sw.fw,position:'relative'}}>
                        <label style={sw.fl}>TALHÕES <span style={{fontWeight:400,color:'#aaa'}}>(selecione um ou mais)</span></label>

                        {/* Campo fechado — estilo igual ao select de Fazenda/Cliente */}
                        <div onClick={()=>setTalhaoDropdownOpen(o=>!o)}
                          style={{width:'100%',border:'1px solid #e0ece5',borderRadius:10,padding:'12px 14px',fontSize:14,color:selecionados.length?theme.text:'#aaa',background:theme.card,boxSizing:'border-box',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'space-between',fontFamily:"'Poppins',sans-serif"}}>
                          <span>{selecionados.length ? `${selecionados.length} talhão(ões) selecionado(s)` : 'Selecione os talhões...'}</span>
                          <span style={{color:'#aaa',fontSize:11}}>{talhaoDropdownOpen?'▲':'▼'}</span>
                        </div>

                        {talhaoDropdownOpen && (
                          <>
                            {/* backdrop transparente — fecha ao clicar fora */}
                            <div onClick={()=>setTalhaoDropdownOpen(false)} style={{position:'fixed',inset:0,zIndex:90}}/>
                            {/* painel flutuante */}
                            <div style={{position:'absolute',top:'100%',left:0,right:0,marginTop:4,background:theme.card,border:'1px solid #e0ece5',borderRadius:10,boxShadow:'0 10px 30px rgba(0,0,0,.18)',zIndex:91,padding:10}}>
                              <div style={{display:'flex',justifyContent:'flex-end',marginBottom:8}}>
                                <button type="button" onClick={toggleTodos} style={{background:'none',border:'none',color:'#00A86B',fontSize:12,fontWeight:600,cursor:'pointer',padding:'2px 0'}}>
                                  {todosSelecionados?'Limpar seleção':'Selecionar todos'}
                                </button>
                              </div>
                              {talhoesFaz.length>6&&(
                                <input style={{...sw.fi,marginBottom:8}} placeholder={`🔍 Buscar entre ${talhoesFaz.length} talhões...`}
                                  value={talhaoSearch} onChange={e=>setTalhaoSearch(e.target.value)}/>
                              )}
                              <div style={{border:'1px solid #f0f5f2',borderRadius:10,overflow:'hidden',maxHeight:240,overflowY:'auto'}}>
                                {talhoesVisiveis.length===0 ? (
                                  <div style={{padding:'14px',fontSize:13,color:'#aaa',textAlign:'center'}}>Nenhum talhão encontrado</div>
                                ) : talhoesVisiveis.map(t=>{
                                  const sel = selecionados.includes(t.nome)
                                  const prog = fazendaSel ? progressoTalhao(fazendaSel, t, talhoesFaz) : null
                                  const finalizado = prog && prog.concluido
                                  const parcial = prog && !prog.concluido && prog.pct>0
                                  const feito = prog ? prog.areaRealizada+prog.bordaduraRealizada : 0
                                  const bg = sel ? theme.successBg : finalizado ? '#eafaf0' : parcial ? '#fff8e6' : '#fff'
                                  return (
                                    <div key={t.id} onClick={()=>toggleTalhao(t)}
                                      style={{display:'flex',alignItems:'center',gap:10,padding:'10px 14px',cursor:'pointer',background:bg,borderBottom:'1px solid #f0f5f2',borderLeft:finalizado?'3px solid #00A86B':parcial?`3px solid ${theme.warningText}`:'3px solid transparent'}}>
                                      <div style={{width:18,height:18,borderRadius:5,border:`2px solid ${sel?'#00A86B':'#c3d4c9'}`,background:sel?'#00A86B':'#fff',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                                        {sel&&<span style={{color:'#fff',fontSize:11,fontWeight:700}}>✓</span>}
                                      </div>
                                      <div style={{flex:1,minWidth:0}}>
                                        <span style={{fontSize:14,color:theme.text}}>
                                          {t.nome}
                                          {finalizado&&<span style={{marginLeft:6,fontSize:10,fontWeight:700,color:'#fff',background:'#00A86B',padding:'2px 7px',borderRadius:20}}>✓ Concluído</span>}
                                        </span>
                                        {/* Sem "Continuar (Fulano)": quem pega o resto NÃO entra
                                            no voo do outro piloto. Entrando, herdava o escopo
                                            dele — o talhão inteiro — e o relatório saía com o
                                            tamanho todo em vez da parte que essa pessoa fez.
                                            Cada um abre o seu voo, e o talhão vale o saldo. */}
                                        {parcial&&(
                                          <div style={{fontSize:10.5,color:theme.warningText2,marginTop:2}}>
                                            {prog.pct.toFixed(0)}% feito · {fmtHa(feito)} de {fmtHa(prog.areaTotal)} ha
                                          </div>
                                        )}
                                      </div>
                                      {/* Num talhão já iniciado, o número que vale pra quem está
                                          entrando agora é o SALDO — é ele que vira o escopo do
                                          voo. O tamanho cheio fica embaixo, menor, pra não
                                          perder a referência do todo. */}
                                      {parcial ? (
                                        <span style={{flexShrink:0,textAlign:'right'}}>
                                          <span style={{fontSize:13,color:theme.warningText2,fontWeight:700,display:'block'}}>{fmtHa(prog.falta)} ha</span>
                                          <span style={{fontSize:9.5,color:theme.textFaint2,display:'block'}}>de {fmtHa(prog.areaTotal)}</span>
                                        </span>
                                      ) : t.area_ha ? (
                                        <span style={{fontSize:12,color:'#00A86B',fontWeight:600,flexShrink:0}}>{fmtHa(t.area_ha)} ha</span>
                                      ) : null}
                                    </div>
                                  )
                                })}
                              </div>
                              <input style={{...sw.fi,marginTop:8}} placeholder="Outro talhão? Digite aqui e Enter..." value=""
                                onKeyDown={e=>{
                                  if(e.key==='Enter'&&e.target.value.trim()){
                                    const novos=[...selecionados,e.target.value.trim()]
                                    const joined=ordenarNomes(novos).join(', ')
                                    setForm(f=>({...f,talhao:joined,localizacao:joined}))
                                    e.target.value=''
                                  }
                                }}
                                onChange={()=>{}}/>
                              <button type="button" onClick={()=>setTalhaoDropdownOpen(false)}
                                style={{width:'100%',marginTop:8,background:'#00A86B',color:'#fff',border:'none',borderRadius:8,padding:'9px',fontSize:13,fontWeight:600,cursor:'pointer'}}>
                                Concluído
                              </button>
                            </div>
                          </>
                        )}

                        {selecionados.length>0&&(
                          <div style={{marginTop:6,fontSize:12,color:'#00A86B',fontWeight:600}}>
                            ✅ {selecionados.length} talhão(ões) · A aplicar: {form.area_ha?fmtHa(form.area_ha):'—'} ha{parseFloat(form.area_talhao_total)>parseFloat(form.area_ha||0)?` (talhão tem ${fmtHa(form.area_talhao_total)} ha)`:''}
                          </div>
                        )}
                      </div>
                    )
                    return <FI label="TALHÃO" ph="Ex: Talhão 5, Zona 65..." val={form.talhao} onChange={e=>{setForm(f=>({...f,talhao:e.target.value,localizacao:e.target.value}));autoGPS()}}/>
                  })()}
                </>
              )
            })()}
            <FI label="ÁREA (HA)" ph="Ex: 50.5" val={form.area_ha} onChange={e=>{setForm(f=>({...f,area_ha:e.target.value}));autoGPS()}} type="number"/>
            {/* Retomando um voo parcial, o piloto precisa saber o SALDO (é o que ele vai voar),
                mas o relatório do cliente continua com o tamanho real do talhão — por isso os
                dois números aparecem, em vez de trocar um pelo outro. */}
            {(()=>{
              const totalTalhao = parseFloat(form.area_talhao_total)||0
              const saldo = parseFloat(form.area_ha)||0
              const jaFeito = +(totalTalhao-saldo).toFixed(2)
              if (totalTalhao<=0 || jaFeito<=0.05) return null
              return (
                <div style={{background:theme.warningBg,border:`1px solid ${theme.warningText}`,borderRadius:10,padding:'9px 12px',marginTop:-8,marginBottom:14,fontSize:11.5,color:theme.warningText2}}>
                  🌙 Aplicação parcial · Talhão tem <strong>{fmtHa(totalTalhao)} ha</strong> · já aplicados <strong>{fmtHa(jaFeito)} ha</strong> · <strong>saldo {fmtHa(saldo)} ha</strong>
                </div>
              )
            })()}

            <div style={sw.fw}>
              <label style={sw.fl}>TIPO DE SERVIÇO</label>
              <div style={{display:'flex',gap:8}}>
                {[['area_total','Área Total'],['catacao','Catação']].map(([v,lbl])=>(
                  <button key={v} type="button" style={{flex:1,background:form.tipo_servico===v?'#00A86B':theme.bg,color:form.tipo_servico===v?'#fff':theme.text,border:'none',borderRadius:10,padding:'12px 8px',fontSize:13,fontWeight:600,cursor:'pointer'}}
                    onClick={()=>setForm(f=>({...f,tipo_servico:v}))}>{lbl}</button>
                ))}
              </div>
            </div>

            {/* COMO ESTE VOO COBRE O TALHÃO — decidido aqui, no começo, porque muda o que o
                Passo 5 vai perguntar. Em Compartilhado a ÁREA passa a ser a SUA parcela, e
                não o saldo inteiro do talhão; é essa parcela que o relatório usa pra dividir
                a área entre os pilotos. Quem terminar em Finalizado Parcial vira compartilhado
                de qualquer forma (ver executarFinalizacaoDia), porque o resto vai sobrar pra
                outra frente — a escolha aqui só adianta isso quando já se sabe. */}
            <div style={{marginBottom:14}}>
              <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:6}}>COMO VOCÊ VAI COBRIR ESTE TALHÃO</div>
              <div style={{display:'flex',gap:8}}>
                {[
                  [false,'👤 Sozinho','Você faz o talhão inteiro'],
                  [true,'👥 Compartilhado','Dividido com outro piloto'],
                ].map(([val,titulo,sub])=>{
                  const ativo = !!form.compartilhado === val
                  return (
                    <button key={String(val)} type="button" onClick={()=>setForm(f=>({...f,compartilhado:val}))}
                      style={{flex:1,textAlign:'left',background:ativo?'#e8f6ee':'#f9fbfa',border:`1.5px solid ${ativo?'#00A86B':theme.divider}`,borderRadius:10,padding:'9px 12px',cursor:'pointer'}}>
                      <div style={{fontSize:12.5,fontWeight:700,color:ativo?'#00A86B':theme.textMuted}}>{titulo}</div>
                      <div style={{fontSize:10.5,color:theme.textFaint2,marginTop:2}}>{sub}</div>
                    </button>
                  )
                })}
              </div>
              {form.compartilhado && (
                <div style={{fontSize:11,color:theme.warningText2,background:theme.warningBg,border:`1px solid ${theme.warningText}`,borderRadius:8,padding:'8px 11px',marginTop:8}}>
                  Preencha em <strong>ÁREA (HA)</strong> só a <strong>sua parcela</strong> — não o talhão todo. É ela que vai pro relatório como o que você aplicou.
                </div>
              )}
            </div>

            <div style={{display:'flex',gap:8,marginBottom:14}}>
              <label style={{flex:1,display:'flex',alignItems:'center',gap:8,background:form.teste?theme.warningBg:'#f9fbfa',border:`1px solid ${form.teste?theme.warningText:theme.divider}`,borderRadius:10,padding:'10px 14px',cursor:'pointer',marginBottom:0}}>
                <input type="checkbox" checked={!!form.teste} onChange={e=>setForm(f=>({...f,teste:e.target.checked}))} style={{width:16,height:16,accentColor:theme.warningText}}/>
                <span style={{fontSize:12,color:form.teste?theme.warningText2:theme.textMuted,fontWeight:600}}>🧪 Voo teste?</span>
              </label>
              <button type="button" onClick={handleContinuarVoo} style={{display:'flex',alignItems:'center',gap:6,background:'#f9fbfa',border:`1px solid ${theme.divider}`,borderRadius:10,padding:'10px 14px',cursor:'pointer'}}>
                <span style={{fontSize:12,color:theme.textMuted,fontWeight:600,whiteSpace:'nowrap'}}>▶️ Voos abertos</span>
              </button>
            </div>

            <FS label="DRONE" val={form.drone} onChange={e=>{
              const nomeDrone = e.target.value
              // Parâmetros do Passo 3 (vazão, altura, velocidade, faixa, gota) seguem a ordem
              // fazenda > cliente > drone — ver paramsPadrao.js. Campo que nenhum dos três
              // define fica como estava. Tudo continua editável.
              setForm(f=>({...f, drone:nomeDrone, ...padroesDoFormulario({...f, drone:nomeDrone})}));autoGPS()
            }}>
              <option value="">Selecione o Drone...</option>
              {/* Só o(s) drone(s) do piloto e "Outro drone" (ver dronesDaLista). Voo retomado com
                  um drone fora da lista continua mostrando o dele. */}
              {(form.drone && !dronesDaLista.includes(form.drone) ? [form.drone, ...dronesDaLista] : dronesDaLista).map(d=>{
                const rotulo = d==='Outros' ? (meusDrones.length ? 'Outro drone (digitar o nome)' : 'Outros')
                  : [d, meusDrones.includes(d) ? 'seu drone' : null, dronesEmUsoAgora.includes(d)&&d!==form.drone ? 'em uso' : null].filter(Boolean).join(' — ')
                return <option key={d} value={d}>{rotulo}</option>
              })}
            </FS>
            {form.drone==='Outros'&&<>
              <FI label="NOME DO DRONE" ph="Ex.: T70P 02 — o drone que está com você" list="drones-frota" val={form.droneOutro} onChange={e=>setForm(f=>({...f,droneOutro:e.target.value}))}/>
              {/* Sugere os nomes do Inventário: escrito igual ao cadastro, a planilha do MAPA acha o prefixo. */}
              <datalist id="drones-frota">{DRONES.filter(d=>d!=='Outros').map(d=><option key={d} value={d}/>)}</datalist>
            </>}

            {/* GPS — exibe silenciosamente */}
            {form.gps_lat&&(
              <div style={{...sw.fw,background:theme.successBg,borderRadius:10,padding:'8px 14px',display:'flex',alignItems:'center',gap:8}}>
                <span style={{fontSize:14}}>📍</span>
                <span style={{fontSize:12,color:'#00A86B',fontWeight:500}}>{form.gps_lat}, {form.gps_lng}</span>
                <a href={`https://maps.google.com/?q=${form.gps_lat},${form.gps_lng}`} target="_blank" rel="noreferrer" style={{marginLeft:'auto',fontSize:11,color:'#00A86B',textDecoration:'none'}}>🗺️ Maps</a>
              </div>
            )}

            {voosCompartilhados.length>0&&(
              <div style={{background:'#fffbea',border:'2px solid #ffb020',borderRadius:12,padding:14,marginTop:4}}>
                <div style={{fontFamily:"'Poppins',sans-serif",fontSize:13,fontWeight:700,color:'#7a5c00',marginBottom:10}}>🤝 Voos Disponíveis ({voosCompartilhados.length})</div>
                {voosCompartilhados.map(v=>(
                  <div key={v.id} style={{background:theme.card,borderRadius:10,padding:'10px 12px',marginBottom:8,border:'1px solid #f0d070'}}>
                    <div style={{fontWeight:700,fontSize:13,color:theme.text}}>{v.cliente} — {v.fazenda}</div>
                    <div style={{fontSize:11,color:theme.textMuted,marginTop:2}}>Piloto: {v.piloto_nome}</div>
                    <button style={{marginTop:8,background:'#ffb020',color:'#3a2a00',border:'none',borderRadius:16,padding:'6px 14px',fontSize:12,fontWeight:700,cursor:'pointer',width:'100%'}}
                      onClick={()=>{ setTrechoModal(v); setTrechoForm(initTrechoForm()) }}>➕ Adicionar meu trecho</button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div style={sw.btnBar}>
            <div style={{display:'flex',gap:8}}>
              <HomeExitBtn/>
              <button style={{...sw.btnG,background:theme.dangerBg,color:theme.dangerText,flex:'0 0 90px'}} onClick={()=>{
                setConfirmDialog({message:'Limpar TODO o formulário? Isso apaga todos os dados preenchidos.',onConfirm:()=>limpar()})
              }}>🗑️ Limpar</button>
              <button style={{...sw.btnG,flex:1}} onClick={()=>{ saveToSupabase({status:statusAtual()}); setWizardStep(2) }}>Próximo →</button>
            </div>
          </div>
        </>
      )}

      {/* ══ STEP 2 — APLICAÇÃO ══ */}
      {wizardStep===2&&(
        <>
          <div style={sw.body}>
            <div style={sw.pageTitle}>Aplicação</div>
            <div style={sw.pageSub}>Passo 2 de 5: Produto e parâmetros</div>

            {/* Produtos */}
            {form.produtos.map((p,i)=>{
              const parts=p?p.split(' - '):[''];const nome=parts[0]||'';const dosagem=parts.slice(1).join(' - ')||''
              const selectVal=PRODUTOS_LIST.includes(nome)?nome:(nome?'Outros':'')
              return (
                <div key={i} style={{marginBottom:14}}>
                  <div style={{display:'grid',gridTemplateColumns:'1fr 120px auto',gap:8,alignItems:'end'}}>
                    <div>
                      <label style={sw.fl}>PRODUTO {form.produtos.length>1?i+1:''}</label>
                      <div style={{position:'relative'}}>
                        <select style={{...sw.fs,paddingRight:32}} value={selectVal}
                          onChange={e=>{
                            const arr=[...form.produtos]
                            const nomeSel=e.target.value
                            if(nomeSel==='Outros'){arr[i]=''}
                            else{
                              const pd=produtosDB.find(x=>x.nome===nomeSel)
                              const doseAuto=(pd?.dose_auto!==false&&pd?.dose_padrao!=null)?String(pd.dose_padrao):dosagem
                              arr[i]=nomeSel+(doseAuto?` - ${doseAuto}`:'')
                            }
                            setForm(f=>({...f,produtos:arr}))
                          }}>
                          <option value="">Selecione...</option>
                          {PRODUTOS_LIST.map(pr=><option key={pr}>{pr}</option>)}
                        </select>
                        <span style={{position:'absolute',right:12,top:'50%',transform:'translateY(-50%)',color:'#aaa',pointerEvents:'none',fontSize:11}}>▼</span>
                      </div>
                    </div>
                    <div>
                      <label style={sw.fl}>DOSAGEM ({unidadeDoProduto(nome)}/ha)</label>
                      <input style={{...sw.fi}} placeholder="Ex: 1.1" value={dosagem}
                        onChange={e=>{const arr=[...form.produtos];arr[i]=nome?`${nome} - ${e.target.value}`:e.target.value;setForm(f=>({...f,produtos:arr}))}}/>
                    </div>
                    {form.produtos.length>1&&<button style={{background:'none',border:'none',color:theme.dangerText,fontSize:22,cursor:'pointer',padding:'8px 4px'}} onClick={()=>setForm(f=>({...f,produtos:f.produtos.filter((_,j)=>j!==i)}))}>×</button>}
                  </div>
                  {(selectVal==='Outros'||(!PRODUTOS_LIST.includes(nome)&&nome))&&(
                    <input style={{...sw.fi,marginTop:8}} placeholder="Nome do produto..." value={nome==='Outros'?'':nome}
                      onChange={e=>{const arr=[...form.produtos];arr[i]=dosagem?`${e.target.value} - ${dosagem}`:e.target.value;setForm(f=>({...f,produtos:arr}))}}/>
                  )}
                  {nome&&dosagem&&(
                    <div style={{marginTop:6,fontSize:12,color:'#00A86B',fontWeight:600,background:theme.successBg,borderRadius:8,padding:'6px 10px',display:'inline-block'}}>
                      🧪 {nome} — Dosagem: {dosagem} {unidadeDoProduto(nome)}/ha
                    </div>
                  )}
                </div>
              )
            })}
            <button style={{width:'100%',background:theme.bg,border:'1px dashed #c3e0d0',color:'#00A86B',borderRadius:18,padding:'11px',fontSize:13,fontWeight:500,cursor:'pointer',marginBottom:14}} onClick={()=>setForm(f=>({...f,produtos:[...f.produtos,'']}))}>+ Adicionar produto</button>

            {/* Tamanho da gota — número + µm */}
            <div style={sw.fw}>
              <label style={sw.fl}>TAMANHO DA GOTA</label>
              <div style={{display:'flex',alignItems:'center',gap:8}}>
                <input type="number" style={{...sw.fi,flex:1}} placeholder="Ex: 200" value={form.tamanho_gota} onChange={e=>setForm(f=>({...f,tamanho_gota:e.target.value}))}/>
                <span style={{fontSize:15,fontWeight:600,color:theme.textMuted,flexShrink:0}}>µm</span>
              </div>
            </div>

            <FI label="VELOCIDADE DO DRONE (km/h)" ph="Ex: 25" val={form.velocidade_drone} onChange={e=>setForm(f=>({...f,velocidade_drone:e.target.value}))}/>
            <FI label="ALTURA (m)" ph="Ex: 3" val={form.altura} onChange={e=>setForm(f=>({...f,altura:e.target.value}))}/>
            <FI label="FAIXA DE APLICAÇÃO (m)" ph="Ex: 5" val={form.faixa_i} onChange={e=>setForm(f=>({...f,faixa_i:e.target.value,faixa_f:e.target.value}))}/>
            <FI label="VAZÃO (L/ha)" ph="Ex: 2" val={form.vazao_i} onChange={e=>setForm(f=>({...f,vazao_i:e.target.value,vazao_f:e.target.value}))}/>
          </div>
          <div style={sw.btnBar}>
            <div style={{display:'flex',gap:8}}>
              <HomeExitBtn/>
              <button style={{...sw.btnG,background:theme.bg,color:theme.textMuted,flex:'0 0 80px'}} onClick={()=>setWizardStep(1)}>← Voltar</button>
              <button style={{...sw.btnG,flex:1}} onClick={()=>{ saveToSupabase({status:statusAtual()}); setWizardStep(3) }}>Próximo →</button>
            </div>
          </div>
        </>
      )}

      {/* ══ STEP 3 — CONDIÇÕES (início e fim lado a lado) ══ */}
      {wizardStep===3&&(()=>{
        const geral = classificarCondicaoGeral(form, '_i', theme)
        return (
          <>
            <div style={sw.body}>
              <div style={sw.pageTitle}>Condições Climáticas</div>
              <div style={sw.pageSub}>Passo 3 de 5: Início e fim da aplicação</div>

              {/* Banner geral (baseado no início) */}
              {geral && (
                <div style={{background:geral.cor,borderRadius:12,padding:'12px 16px',marginBottom:16,display:'flex',alignItems:'center',gap:12}}>
                  <span style={{fontSize:24}}>{geral.status==='apta'?'✅':geral.status==='alerta'?'⚡':'🚫'}</span>
                  <span style={{fontSize:15,fontWeight:700,color:'#fff',fontFamily:"'Poppins',sans-serif"}}>{geral.label}</span>
                </div>
              )}

              {/* Botões de clima — início e fim separados, cada um busca e preenche só o seu lado */}
              <div style={{display:'flex',gap:8,marginBottom:16}}>
                <button style={{flex:1,background:theme.successBg,border:'1px solid #c3e0d0',color:'#00A86B',borderRadius:18,padding:'10px 6px',fontSize:12.5,fontWeight:600,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:6}}
                  onClick={()=>fetchClima('i')}>
                  🌤️ Clima início (GPS)
                </button>
                <button style={{flex:1,background:theme.successBg,border:'1px solid #c3e0d0',color:'#00A86B',borderRadius:18,padding:'10px 6px',fontSize:12.5,fontWeight:600,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:6}}
                  onClick={()=>fetchClima('f')}>
                  🌤️ Clima fim (GPS)
                </button>
              </div>

              {/* Cards com início e fim lado a lado */}
              {['vento','umidade','temperatura','delta_t'].map(key=>{
                const valI = form[key+'_i'], valF = form[key+'_f']
                const classifI = valI ? classificarClimaParam(key, valI) : null
                const classifF = valF ? classificarClimaParam(key, valF) : null
                const classifPrincipal = classifI || classifF
                return (
                  <div key={key} style={{background:classifPrincipal?classifPrincipal.bg:'#f7fbf8',borderRadius:14,padding:'14px 16px',marginBottom:10,border:`1.5px solid ${classifPrincipal?classifPrincipal.cor+'44':theme.cardBorder}`}}>
                    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:10}}>
                      <div style={{display:'flex',alignItems:'center',gap:10}}>
                        <span style={{fontSize:22}}>{PARAM_ICONS[key]}</span>
                        <div style={{fontSize:11,fontWeight:700,color:theme.textMuted,letterSpacing:.5,fontFamily:"'Poppins',sans-serif"}}>{PARAM_LABELS[key]} <span style={{fontWeight:400,color:theme.textFaint2}}>({PARAM_UNITS[key]})</span></div>
                      </div>
                      {classifPrincipal && (
                        <div style={{display:'flex',alignItems:'center',gap:5}}>
                          <span style={{fontSize:15}}>{classifPrincipal.icon}</span>
                          <span style={{fontSize:11,fontWeight:700,color:classifPrincipal.cor}}>{classifPrincipal.label}</span>
                        </div>
                      )}
                    </div>
                    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}}>
                      <div>
                        <label style={{...sw.fl,marginBottom:4}}>INÍCIO</label>
                        <input style={{...sw.fi,background:'rgba(255,255,255,0.85)'}} type="number"
                          placeholder={`Ex: ${key==='vento'?'8':key==='umidade'?'65':key==='temperatura'?'28':'4'}`}
                          value={form[key+'_i']||''} onChange={e=>setForm(f=>{
                            const next={...f,[key+'_i']:e.target.value}
                            // Delta T automático (editável): recalcula ao mudar temp/umidade
                            if(key==='temperatura'||key==='umidade'){
                              const dt=calcDeltaT(next.temperatura_i,next.umidade_i)
                              if(dt!==null) next.delta_t_i=dt.toFixed(1)
                            }
                            return next
                          })}/>
                        {classifI&&<div style={{fontSize:10,color:classifI.cor,fontWeight:600,marginTop:3}}>{classifI.icon} {classifI.label}</div>}
                        {key==='delta_t'&&<div style={{fontSize:9,color:theme.textFaint2,marginTop:2}}>calculado automático · editável</div>}
                      </div>
                      <div>
                        <label style={{...sw.fl,marginBottom:4}}>FIM</label>
                        <input style={{...sw.fi,background:'rgba(255,255,255,0.85)'}} type="number"
                          placeholder={`Ex: ${key==='vento'?'8':key==='umidade'?'65':key==='temperatura'?'28':'4'}`}
                          value={form[key+'_f']||''} onChange={e=>setForm(f=>{
                            const next={...f,[key+'_f']:e.target.value}
                            if(key==='temperatura'||key==='umidade'){
                              const dt=calcDeltaT(next.temperatura_f,next.umidade_f)
                              if(dt!==null) next.delta_t_f=dt.toFixed(1)
                            }
                            return next
                          })}/>
                        {classifF&&<div style={{fontSize:10,color:classifF.cor,fontWeight:600,marginTop:3}}>{classifF.icon} {classifF.label}</div>}
                      </div>
                    </div>
                    {/* Direção do vento (de onde ele vem), só no cartão do Vento. O botão de
                        clima por GPS preenche; dá pra escolher na mão. */}
                    {key==='vento' && (
                      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginTop:10}}>
                        {['i','f'].map(lado=>(
                          <div key={lado}>
                            <label style={{...sw.fl,marginBottom:4}}>DIREÇÃO {lado==='i'?'INÍCIO':'FIM'}</label>
                            <div style={{position:'relative'}}>
                              <select style={{...sw.fi,background:'rgba(255,255,255,0.85)',appearance:'none',WebkitAppearance:'none',paddingRight:34}}
                                value={form['direcao_vento_'+lado]||''} onChange={e=>setForm(f=>({...f,['direcao_vento_'+lado]:e.target.value}))}>
                                <option value="">—</option>
                                {Object.entries(NOME_CARDINAL).map(([sigla,nome])=><option key={sigla} value={sigla}>{sigla} · {nome}</option>)}
                              </select>
                              <span style={{position:'absolute',right:10,top:'50%',transform:'translateY(-50%)',pointerEvents:'none'}}>
                                <SetaVento graus={GRAUS_CARDINAL[form['direcao_vento_'+lado]]} tam={17}/>
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {classifPrincipal && <div style={{fontSize:11,color:classifPrincipal.cor,fontWeight:500,marginTop:8}}>{classifPrincipal.diag}</div>}
                  </div>
                )
              })}

              <div style={{fontSize:11,color:theme.textFaint2,textAlign:'center',marginTop:4}}>
                📊 Classificação conforme matriz técnica de pulverização (Delta T, vento, umidade e temperatura)
              </div>

              {/* Evidências climáticas (foto ou PDF de ferramenta agro) */}
              <div style={{marginTop:16,background:theme.bg,borderRadius:12,padding:14,border:`1px solid ${theme.cardBorder2}`}}>
                <div style={{fontSize:12,fontWeight:700,color:'#00A86B',marginBottom:10,fontFamily:"'Poppins',sans-serif"}}>📎 EVIDÊNCIA CLIMÁTICA <span style={{fontWeight:400,color:theme.textFaint2}}>(foto ou PDF)</span></div>
                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}}>
                  {[[1,'INÍCIO'],[2,'FIM']].map(([slot,lbl])=>(
                    <div key={slot}>
                      <label style={{...sw.fl,marginBottom:4}}>{lbl}</label>
                      {[['evid-camera','image/*'],['evid-galeria','image/*'],['evid-pdf','.pdf']].map(([prefix,accept])=>(
                        <input key={prefix} id={`${prefix}-${slot}`} type="file" accept={accept} {...(prefix==='evid-camera'?{capture:'environment'}:{})} style={{display:'none'}}
                          onChange={async e=>{
                            const f=e.target.files[0];if(!f)return
                            await handleEvidFile(slot,lbl,f)
                            e.target.value=''
                          }}/>
                      ))}
                      <div onClick={()=>setFotoPickerOpen({tipo:'evid',idx:slot,lbl})}
                        style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',border:'1.5px dashed #c3e0d0',borderRadius:10,padding:'12px 6px',cursor:'pointer',background:theme.card,minHeight:70,overflow:'hidden'}}>
                        {obsFotos[slot]?.startsWith?.('pdf:')
                          ? <><span style={{fontSize:22}}>📄</span><span style={{fontSize:9,color:theme.textMuted,marginTop:2,textAlign:'center',wordBreak:'break-all'}}>{obsFotos[slot].slice(4)}</span></>
                          : obsFotos[slot]
                            ? <img src={obsFotos[slot]} alt="" style={{width:'100%',height:60,objectFit:'cover',borderRadius:8}}/>
                            : storageObsFotos[slot]
                              ? <StorageFotoSlot supabase={supabase} path={storageObsFotos[slot]}/>
                              : <><span style={{fontSize:20}}>📷</span><span style={{fontSize:9,color:'#aaa',marginTop:2}}>Anexar</span></>}
                      </div>
                      {/* Card de metadata + flag incluir no relatório */}
                      {(()=>{
                        const chave = slot===1?'inicio':'fim'
                        const meta = form.evid_meta?.[chave]
                        if(!meta) return null
                        return (
                          <div style={{marginTop:5,background:theme.card,border:`1px solid ${theme.cardBorder2}`,borderRadius:8,padding:'7px 9px'}}>
                            <div style={{fontSize:9,color:theme.textMuted,lineHeight:1.6}}>
                              <div style={{fontWeight:700,color:theme.text,wordBreak:'break-all'}}>📄 {meta.arquivo}</div>
                              <div>📅 {meta.data_foto}</div>
                              <div>{meta.tipo} · {meta.tamanho}</div>
                              {meta.gps_lat && meta.gps_lng && (
                                <div>📍 <a href={`https://maps.google.com/?q=${meta.gps_lat},${meta.gps_lng}`} target="_blank" rel="noreferrer" style={{color:'#00A86B',fontWeight:600}}>{meta.gps_lat}, {meta.gps_lng}</a></div>
                              )}
                            </div>
                            <label style={{display:'flex',alignItems:'center',gap:5,marginTop:5,cursor:'pointer',fontSize:10,fontWeight:600,color:meta.incluir!==false?'#00A86B':theme.textFaint2}}>
                              <input type="checkbox" checked={meta.incluir!==false}
                                onChange={e=>setForm(fm=>({...fm,evid_meta:{...fm.evid_meta,[chave]:{...meta,incluir:e.target.checked}}}))}
                                style={{accentColor:'#00A86B'}}/>
                              Incluir no relatório
                            </label>
                          </div>
                        )
                      })()}
                      {(obsFotos[slot]||storageObsFotos[slot])&&(
                        <button style={{background:theme.dangerBg,color:theme.dangerText,border:'none',borderRadius:14,padding:'3px',fontSize:10,cursor:'pointer',width:'100%',marginTop:4}}
                          onClick={()=>{const a=[...obsFotos];a[slot]=null;setObsFotos(a);const b=[...obsFotoFiles];b[slot]=null;setObsFotoFiles(b);apagarFoto(relIdRef.current,slot);const chave=slot===1?'inicio':'fim';setForm(fm=>{const em={...(fm.evid_meta||{})};delete em[chave];return {...fm,evid_meta:em}})}}>🗑️ Remover</button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div style={sw.btnBar}>
              <div style={{display:'flex',gap:8}}>
                <HomeExitBtn/>
                <button style={{...sw.btnG,background:theme.bg,color:theme.textMuted,flex:'0 0 80px'}} onClick={()=>setWizardStep(2)}>← Voltar</button>
                <button style={{...sw.btnG,flex:1}} onClick={()=>{ saveToSupabase({status:statusAtual()}); setWizardStep((opState==='finished'||opState==='paused_day')?5:4) }}>
                  {(opState==='finished'||opState==='paused_day')?'Ir para Relatório →':'Próximo →'}
                </button>
              </div>
            </div>
          </>
        )
      })()}


      {wizardStep===4&&(
        <>
          <div style={sw.body}>
            <div style={sw.pageTitle}>Ação</div>
            <div style={sw.pageSub}>Passo 4 de 5: Controle do voo</div>

            {modoCorrecao&&(
              <div style={{background:'#EFF6FF',border:'1px solid #BFDBFE',borderRadius:12,padding:'10px 12px',marginBottom:12,fontSize:12.5,color:'#1E3A8A',lineHeight:1.5}}>
                <b>✏️ Corrigindo um voo já fechado</b> — o gestor liberou. Confira os passos 1 a 3, corrija o que precisar e toque em <b>Finalizar</b> pra fechar de novo. A data e o horário do voo continuam os mesmos.
              </div>
            )}
            {/* Botão principal — Iniciar / Pausar-Retomar com o cronômetro embutido — + Finalizar ao lado.
                Na correção só o Finalizar: retomar abriria pausas com a data de hoje. */}
            {opState!=='paused_day'&&opState!=='finished'&&(
              <div style={{display:'flex',gap:8,marginBottom:10}}>
                {!modoCorrecao&&<button style={{flex:2,background:opState==='idle'?'linear-gradient(135deg,#00A86B,#22c476)':opState==='paused'?theme.warningBg:'#00A86B',
                    color:opState==='paused'?theme.warningText:'#fff',border:opState==='paused'?`1.5px solid ${theme.warningText}`:'none',
                    borderRadius:16,padding:'14px 10px',display:'flex',alignItems:'center',justifyContent:'center',gap:8,cursor:'pointer',
                    fontFamily:"'Poppins',sans-serif",fontWeight:700,fontSize:14,boxShadow:opState==='idle'?'0 6px 16px rgba(14,159,110,0.3)':'none'}}
                  disabled={saving}
                  onClick={()=>{
                    if(opState==='idle'){
                      // Início ajustado à mão (voo retroativo) fica; senão, agora.
                      if(!inicioAjustado(form)){ const n=nowParts(); setForm(f=>({...f,dt_inicio_data:n.data,dt_inicio_hh:n.hh,dt_inicio_mm:n.mm})) }
                      setChecklistItems({bateria:false,calibracao:false,area:false,clima:false,equipamento:false,comunicacao:false})
                      setChecklistOpen(true)
                    } else {
                      opPausar()
                    }
                  }}>
                  {opState==='idle' ? <>▶️ Iniciar Voo</> : (()=>{
                    const h=Math.floor(timerSecs/3600),m=Math.floor((timerSecs%3600)/60),sec=timerSecs%60
                    const pad=n=>String(n).padStart(2,'0')
                    return <>{opState==='paused'?'▶️ Retomar':'⏸️ Pausar'} · {pad(h)}:{pad(m)}:{pad(sec)}</>
                  })()}
                </button>}
                <div style={{flex:modoCorrecao?3:1,position:'relative',display:'flex',gap:3}}>
                  <button style={{flex:1,background:theme.dangerBg,border:'none',borderRadius:16,padding:'10px 4px',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',opacity:(opState==='running'||opState==='paused')?1:.4}}
                    disabled={opState!=='running'&&opState!=='paused'}
                    onClick={()=>{
                      // Pré-preenche o percorrido com o escopo do voo: quem fechou o talhão
                      // (a maioria) só confere e confirma, sem digitar nada.
                      setFezTudo(true)
                      setPulvHoje(''); setBordHoje('')
                      setPulvTalhao(pulvInicialPorTalhao(form)); setBordTalhao(bordInicialPorTalhao(form)); setFechadoTalhao({})
                      setForm(f=>({...f, area_feita: f.area_feita || String(parseFloat(f.area_ha)||'')}))
                      setParcialModalOpen(true)
                    }}>
                    <span style={{fontSize:11,fontWeight:700,color:theme.dangerText}}>Finalizar</span>
                  </button>
                  {/* O menu ⋮ com "Finalizado parcial" saiu: agora é um botão só, e a
                      escolha de ter fechado ou não o talhão acontece dentro dele. */}
                </div>
              </div>
            )}

            {(opState==='running'||opState==='paused')&&!modoCorrecao&&(()=>{
              const fmtHMS=secs=>{const h=Math.floor(secs/3600),m=Math.floor((secs%3600)/60),s=secs%60;const pad=n=>String(n).padStart(2,'0');return `${pad(h)}:${pad(m)}:${pad(s)}`}
              return (
                <div style={{display:'flex',justifyContent:'center',gap:16,marginBottom:14,fontSize:11,color:theme.textFaint2,fontFamily:'ui-monospace,monospace'}}>
                  <span>▶️ Ativo: {fmtHMS(timerSecs)}</span>
                  <span>🕐 Total: {fmtHMS(timerTotalSecs)}</span>
                </div>
              )
            })()}

            {/* Pausas */}
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
              <span style={{fontSize:11,fontWeight:600,color:theme.textFaint2,fontFamily:"'Poppins',sans-serif"}}>PAUSAS</span>
              <button style={{background:theme.bg,border:`1px solid ${theme.cardBorder2}`,color:'#00A86B',borderRadius:16,padding:'4px 10px',fontSize:11,cursor:'pointer'}}
                onClick={()=>setForm(f=>({...f,pausas:[...(f.pausas||[]),{inicio:new Date().toISOString(),fim:null,motivo:''}]}))}>+ Pausa</button>
            </div>
            {(form.pausas||[]).map((pausa,i)=>(
              <div key={i} style={{background:'#f7fbf8',borderRadius:10,padding:'10px 12px',marginBottom:8,border:'1px solid #e8eee8'}}>
                <div style={{display:'flex',justifyContent:'space-between',marginBottom:6}}>
                  <span style={{fontSize:12,fontWeight:600,color:theme.textMuted}}>Pausa {i+1}</span>
                  <button style={{background:'none',border:'none',color:theme.dangerText,cursor:'pointer',fontSize:16}} onClick={()=>setForm(f=>({...f,pausas:f.pausas.filter((_,j)=>j!==i)}))}>×</button>
                </div>
                {(()=>{
                  const MOTIVOS_PAUSA = ['Vento fora dos padrões','Delta T fora dos padrões','Manutenção','Alimentação','Abastecimento','Troca de bateria']
                  const isOutro = pausa.outro || (pausa.motivo && !MOTIVOS_PAUSA.includes(pausa.motivo))
                  const motivoSel = isOutro ? 'Outro' : (pausa.motivo || '')
                  return (
                    <>
                      <div style={{position:'relative',marginBottom:4}}>
                        <select style={{...sw.fs,fontSize:13,padding:'10px 12px'}} value={motivoSel}
                          onChange={e=>{
                            const arr=[...form.pausas]
                            if(e.target.value==='Outro') arr[i]={...arr[i],motivo:'',outro:true}
                            else arr[i]={...arr[i],motivo:e.target.value,outro:false}
                            setForm(f=>({...f,pausas:arr}))
                          }}>
                          <option value="">Selecione o motivo...</option>
                          {MOTIVOS_PAUSA.map(m=><option key={m}>{m}</option>)}
                          <option>Outro</option>
                        </select>
                        <span style={{position:'absolute',right:12,top:'50%',transform:'translateY(-50%)',color:'#aaa',pointerEvents:'none',fontSize:11}}>▼</span>
                      </div>
                      {isOutro&&(
                        <input style={{...sw.fi,marginBottom:4,fontSize:13}} placeholder="Descreva o motivo..." value={pausa.motivo||''}
                          onChange={e=>{const arr=[...form.pausas];arr[i]={...arr[i],motivo:e.target.value,outro:true};setForm(f=>({...f,pausas:arr}))}}/>
                      )}
                    </>
                  )
                })()}
                <div style={{fontSize:11,color:theme.textFaint2}}>{new Date(pausa.inicio).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})} → {pausa.fim?new Date(pausa.fim).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'em andamento'}</div>
              </div>
            ))}

            {/* Resumo da Operação */}
            <div style={{fontSize:11,fontWeight:700,color:theme.textFaint2,letterSpacing:.5,marginBottom:8,fontFamily:"'Poppins',sans-serif"}}>RESUMO DA OPERAÇÃO</div>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:16}}>
              <div style={{gridColumn:'1 / -1',background:theme.card,borderRadius:16,border:`1px solid ${theme.cardBorder}`,padding:'12px 14px',display:'flex',alignItems:'center',gap:12}}>
                <span style={{width:36,height:36,borderRadius:10,background:theme.successBg,display:'flex',alignItems:'center',justifyContent:'center',fontSize:16,flexShrink:0}}>🌱</span>
                <div style={{minWidth:0}}>
                  <div style={{fontSize:13,fontWeight:600,color:theme.text,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{form.cultura&&`${form.cultura} – `}{clienteVal} – {form.fazenda}</div>
                  <div style={{fontSize:11,color:theme.textFaint2,marginTop:1}}>{form.talhao&&`Talhão ${form.talhao} · `}{form.area_ha&&`${fmtHa(form.area_ha)} ha`}</div>
                </div>
              </div>
              <div style={{gridColumn:'1 / -1',background:theme.card,borderRadius:16,border:`1px solid ${theme.cardBorder}`,padding:'12px 14px'}}>
                <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
                  <span style={{width:28,height:28,borderRadius:8,background:theme.successBg,display:'flex',alignItems:'center',justifyContent:'center',fontSize:13,flexShrink:0}}>🔋</span>
                  <span style={{fontSize:10,fontWeight:700,color:theme.textFaint2,letterSpacing:.3}}>QTDE DE VOOS (BATERIAS)</span>
                </div>
                <div style={{display:'flex',alignItems:'center',gap:14}}>
                  <button type="button" style={{width:28,height:28,borderRadius:8,border:`1px solid ${theme.cardBorder}`,background:'#f7fbf8',color:'#00A86B',fontSize:16,fontWeight:700,cursor:'pointer',lineHeight:1}}
                    onClick={()=>setForm(f=>({...f,qtd_voos:Math.max(1,(parseInt(f.qtd_voos)||1)-1)}))}>−</button>
                  <span style={{fontSize:19,fontWeight:700,color:theme.text,fontFamily:"'Poppins',sans-serif"}}>{form.qtd_voos||1}</span>
                  <button type="button" style={{width:28,height:28,borderRadius:8,border:`1px solid ${theme.cardBorder}`,background:'#f7fbf8',color:'#00A86B',fontSize:16,fontWeight:700,cursor:'pointer',lineHeight:1}}
                    onClick={()=>setForm(f=>({...f,qtd_voos:(parseInt(f.qtd_voos)||1)+1}))}>+</button>
                </div>
              </div>
            </div>

            {/* Monitoramento Climático: as leituras automáticas ficam ocultas pro piloto (20/10/2026).
                Só na Bracell ele tem o botão de registrar o clima na hora. */}
            {ehBracell && (opState==='running'||opState==='paused') && (
              <button type="button" onClick={capturarClimaAgora} disabled={capturandoClima}
                style={{background:theme.card,border:`1px solid ${theme.cardBorder}`,borderRadius:16,padding:'12px',width:'100%',display:'flex',alignItems:'center',justifyContent:'center',gap:8,cursor:'pointer',marginBottom:12,fontSize:14,fontWeight:600,color:theme.text,opacity:capturandoClima?.6:1}}>
                {capturandoClima ? '⏳ Buscando o clima…' : '🌡️ Capturar clima agora'}
              </button>
            )}

            {/* Editar Horário — abre popup em vez de ficar sempre visível */}
            <button style={{background:theme.card,border:`1px solid ${theme.cardBorder}`,borderRadius:16,padding:'12px',width:'100%',display:'flex',alignItems:'center',justifyContent:'center',gap:8,cursor:'pointer',marginBottom:16,color:theme.text,fontWeight:600,fontSize:13,fontFamily:"'Poppins',sans-serif"}}
              onClick={()=>setHorarioModalOpen(true)}>
              🕐 Editar Horário
            </button>

            {/* Retomar de finalizado parcial */}
            {opState==='paused_day'&&(()=>{
              const {total,feita,pct}=progressoParcial(form)
              return (
              <div style={{background:'#1a1a2e',borderRadius:12,padding:'14px',marginBottom:12,color:'#fff'}}>
                <div style={{fontSize:14,fontWeight:600,marginBottom:10,textAlign:'center'}}>🌙 Finalizado Parcial</div>
                {total>0&&(
                  <div style={{marginBottom:12}}>
                    <div style={{display:'flex',justifyContent:'space-between',fontSize:11,color:'#cddbd2',marginBottom:5}}>
                      <span>{fmtHa(feita)} de {fmtHa(total)} ha feitos</span>
                      <span style={{fontWeight:700,color:'#ffb020'}}>{pct}%</span>
                    </div>
                    <div style={{height:8,background:'rgba(255,255,255,.15)',borderRadius:20,overflow:'hidden'}}>
                      <div style={{height:'100%',width:`${pct}%`,background:'#ffb020',borderRadius:20,transition:'width .3s'}}/>
                    </div>
                  </div>
                )}
                <div style={{display:'flex',gap:8,justifyContent:'center'}}>
                  <button style={{background:'transparent',color:'#fff',border:'1px solid rgba(255,255,255,.3)',borderRadius:18,padding:'10px 16px',fontWeight:600,fontSize:13,cursor:'pointer'}}
                    onClick={()=>{
                      setFezTudo(false)
                      setPulvHoje(''); setBordHoje('')
                      // Talhão que já foi fechado num parcial anterior continua fechado.
                      setPulvTalhao(pulvInicialPorTalhao(form)); setBordTalhao(bordInicialPorTalhao(form)); setFechadoTalhao(form.talhoesFechados||{})
                      setParcialModalOpen(true)
                    }}>✏️ Editar progresso</button>
                  <button style={{background:'#ffb020',color:theme.text,border:'none',borderRadius:18,padding:'10px 24px',fontWeight:700,fontSize:14,cursor:'pointer'}}
                    onClick={continuarParcial}>▶️ Continuar hoje</button>
                </div>
                <div style={{fontSize:11,color:'#cddbd2',textAlign:'center',marginTop:10,lineHeight:1.45}}>
                  "Continuar hoje" abre o voo de hoje com o que falta. Este parcial fica como o relatório do dia em que foi feito.
                </div>
              </div>
              )
            })()}

            {/* SOS */}
            {(opState==='running'||opState==='paused')&&(
              <button style={{background:sosLoading?'#a93226':'#e74c3c',color:'#fff',border:'none',borderRadius:20,padding:'13px',width:'100%',fontFamily:"'Poppins',sans-serif",fontSize:14,fontWeight:700,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:8,marginBottom:12}}
                onClick={()=>!sosLoading&&setSosConfirm(true)} disabled={sosLoading}>
                🆘 {sosLoading?'ENVIANDO SOS...':'SOS — EMERGÊNCIA'}
              </button>
            )}

            {/* Salvo */}
            {relId&&opState!=='idle'&&(
              <div style={{background:theme.successBg,borderRadius:10,padding:'10px 14px',fontSize:12,color:'#00A86B',display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12}}>
                <span>✅ Dados salvos automaticamente</span>
                <button style={{background:'#00A86B',color:'#fff',border:'none',borderRadius:15,padding:'4px 10px',fontSize:11,cursor:'pointer'}} onClick={()=>saveToSupabase({status:opState==='running'?'em_operacao':'pausado'})}>{saveStatus==='saving'?'...':'💾'}</button>
              </div>
            )}

          </div>
          <div style={sw.btnBar}>
            <div style={{display:'flex',gap:8}}>
              <HomeExitBtn/>
              <button style={{...sw.btnG,background:theme.bg,color:theme.textMuted,flex:'0 0 80px'}} onClick={()=>setWizardStep(3)}>← Voltar</button>
              <button style={{...sw.btnG,flex:1}} onClick={()=>{ saveToSupabase({status:statusAtual()}); setWizardStep(5) }}>Próximo →</button>
            </div>
          </div>
        </>
      )}

      {/* ══ STEP 5 — RELATÓRIO ══ */}
      {wizardStep===5&&(
        <>
          <div style={sw.body}>
            <div style={sw.pageTitle}>Relatório</div>
            <div style={sw.pageSub}>Passo 5 de 5: Fotos, KML e geração do relatório</div>


            {/* Foto mapa */}
            <div style={sw.fw}>
              <label style={sw.fl}>MAPA DE PÓS APLICAÇÃO</label>
              <div style={{border:'1.5px dashed #e0ece5',borderRadius:12,padding:18,textAlign:'center',cursor:'pointer',background:'#f8fbf9',...((fotoMapa||storageFotoMapa)?{padding:0,border:'none'}:{})}}
                onClick={()=>setFotoPickerOpen({tipo:'mapa',idx:0})}>
                <input id="mapa-galeria" type="file" accept="image/*" style={{display:'none'}} onChange={e=>handleMapaFoto(e.target.files[0])}/>
                <input id="mapa-camera" type="file" accept="image/*" capture="environment" style={{display:'none'}} onChange={e=>handleMapaFoto(e.target.files[0])}/>
                {fotoMapa?<img src={fotoMapa} alt="mapa" style={{width:'100%',borderRadius:12,maxHeight:180,objectFit:'cover'}}/>
                  :storageFotoMapa?<StorageFotoSlot supabase={supabase} path={storageFotoMapa} height={180}/>
                  :<><div style={{fontSize:28}}>🗺️</div><div style={{fontSize:13,color:'#aaa',marginTop:6}}>Toque para adicionar foto do mapa</div></>}
              </div>
            </div>

            {/* Área Aplicada / Bordadura (Ha) — mesma UI pro Finalizado e pro Finalizado Parcial
                (só o Status do relatório muda). O piloto informa quanto aplicou NESTA rodada — a
                bordadura é digitada direto como parte do que foi aplicado (ex: fez 45ha, 5ha
                disso foi bordadura → líquido 40ha), NÃO calculada a partir do que ainda falta.
                "Falta" é só informativo (talhão menos o que já foi feito, antes e agora) — pode
                render um motivo pra documentar na Observação, mas não vira bordadura sozinho.
                Com mais de um talhão, um valor por talhão. */}
            {(()=>{
              const talhoesSel = (form.talhao||'').split(',').map(s=>s.trim()).filter(Boolean)
              if (talhoesSel.length > 1) {
                const norm = s => (s||'').trim().toLowerCase().replace(/\s+/g,' ')
                const fazendaSel5 = fazendasDB.find(fz=>norm(fz.cliente)===norm(form.cliente==='Outros'?form.clienteOutro:form.cliente) && norm(fz.nome)===norm(form.fazenda))
                const talhoesFaz5 = fazendaSel5 ? talhoesDB.filter(t=>t.fazenda_id===fazendaSel5.id) : []
                const areaDoTalhao = nome => parseFloat(talhoesFaz5.find(t=>t.nome===nome)?.area_ha)||0
                // Mesma regra do talhão único: Bordadura alimenta o campo do relatório; os demais
                // motivos viram ocorrência na Observação e zeram a bordadura daquele talhão.
                // "Outro" (pedido do Pastor, 19/10/2026): não vira bordadura e não escreve nada na
                // Observação — a área fica no nao_aplicada_detalhe e sai da área aplicada no
                // formulário da Nardini, com a observação do talhão em branco.
                function escolherMotivoTalhao(nome, motivo) {
                  setMotivoNaoAplicadaPorTalhao(c=>({...c,[nome]:motivo}))
                  setForm(f=>{
                    const qtd = parseFloat(f.areaNaoAplicadaPorTalhao?.[nome])||0
                    const obs = semLinhaNaoAplicada(f.obs1, nome)
                    if (motivo==='Bordadura') return {...f, obs1:obs, bordaduraPorTalhao:{...f.bordaduraPorTalhao,[nome]:String(qtd)}}
                    const nota = motivo==='Outro' ? '' : `Área não aplicada em ${nome} (${fmtHa(qtd)} ha): ${motivo}`
                    return {...f, bordaduraPorTalhao:{...f.bordaduraPorTalhao,[nome]:''}, obs1: [obs, nota].filter(Boolean).join('\n')}
                  })
                }
                const totalBord = talhoesSel.reduce((a,nome)=>a+(parseFloat(form.bordaduraPorTalhao?.[nome])||0),0)
                const totalFeito = talhoesSel.reduce((a,nome)=>a+(parseFloat(form.area_feita_por_talhao?.[nome])||0),0)
                return (
                  <div style={sw.fw}>
                    <label style={sw.fl}>ÁREA APLICADA POR TALHÃO (Ha)</label>
                    <div style={{fontSize:11,color:theme.textFaint2,marginBottom:8,marginTop:-4}}>Digite o valor aplicado HOJE em cada talhão, direto do controle da DJI, e quanto disso foi bordadura.</div>
                    {talhoesSel.map(nome=>{
                      const areaTalhaoN = areaDoTalhao(nome)
                      const anteriorN = parseFloat(form.area_feita_por_talhao_anterior?.[nome])||0
                      // Saldo capturado na seleção do talhão (já desconta o que outros voos fizeram).
                      // Sem ele (voo reaberto), cai no comportamento antigo: área cheia menos o que
                      // este mesmo voo já registrou.
                      const saldoSel = parseFloat(form.saldoPorTalhao?.[nome])
                      const restanteN = !isNaN(saldoSel) ? Math.max(0, saldoSel-anteriorN) : Math.max(0, areaTalhaoN-anteriorN)
                      const aplicadaN = parseFloat(form.areaAplicadaPorTalhao?.[nome])||0
                      const temAplicada = !!form.areaAplicadaPorTalhao?.[nome]
                      const naoAplicadaN = parseFloat(form.areaNaoAplicadaPorTalhao?.[nome])||0
                      const falta = temAplicada && restanteN>0 ? Math.max(0, +(restanteN-aplicadaN).toFixed(2)) : 0
                      return (
                        <div key={nome} style={{marginBottom:12,paddingBottom:10,borderBottom:`1px solid ${theme.divider}`}}>
                          <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:6}}>
                            <span style={{fontSize:13,color:theme.text,flex:1}}>{nome}{areaTalhaoN>0?` (${fmtHa(areaTalhaoN)} ha${anteriorN>0?` · ${fmtHa(anteriorN)} já feitos`:''})`:''}</span>
                            <input type="number" style={{...sw.fi,width:90}} placeholder="Aplicado" value={form.areaAplicadaPorTalhao?.[nome]||''}
                              min={0} max={restanteN>0?restanteN:undefined}
                              onChange={e=>{
                                const v = limitarArea(e.target.value, restanteN>0?restanteN:null)
                                setForm(f=>({...f,
                                  areaAplicadaPorTalhao:{...f.areaAplicadaPorTalhao,[nome]:v},
                                  area_feita_por_talhao:{...f.area_feita_por_talhao,[nome]:String(anteriorN+(parseFloat(v)||0))}}))
                              }}/>
                            <input type="number" style={{...sw.fi,width:80}} placeholder="Não aplic." value={form.areaNaoAplicadaPorTalhao?.[nome]||''}
                              min={0} max={aplicadaN>0?aplicadaN:undefined}
                              onChange={e=>{
                                const v = limitarArea(e.target.value, aplicadaN>0?aplicadaN:null)
                                setForm(f=>({...f,
                                  areaNaoAplicadaPorTalhao:{...f.areaNaoAplicadaPorTalhao,[nome]:v},
                                  bordaduraPorTalhao:{...f.bordaduraPorTalhao,[nome]: motivoNaoAplicadaPorTalhao[nome]==='Bordadura' ? v : f.bordaduraPorTalhao?.[nome]||''}}))
                              }}/>
                          </div>
                          {temAplicada && falta<=0.05 && aplicadaN>0 && (
                            <div style={{fontSize:11.5,color:'#00A86B',fontWeight:600,marginBottom:6}}>✅ Talhão concluído</div>
                          )}
                          {naoAplicadaN>0 && (
                            <div style={{background:theme.bg,border:`1px solid ${theme.cardBorder2}`,borderRadius:10,padding:10}}>
                              <div style={{fontSize:11,color:theme.textFaint2,marginBottom:7}}>Por que esses {fmtHa(naoAplicadaN)} ha não foram aplicados?</div>
                              <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
                                {MOTIVOS_NAO_APLICADA.map(m=>{
                                  const ativo = motivoNaoAplicadaPorTalhao[nome]===m
                                  return (
                                    <button key={m} type="button" onClick={()=>escolherMotivoTalhao(nome,m)}
                                      style={{background:ativo?'#00A86B':theme.card,color:ativo?'#fff':theme.text,border:`1px solid ${ativo?'#00A86B':theme.cardBorder2}`,borderRadius:20,padding:'5px 10px',fontSize:11.5,fontWeight:ativo?700:400,cursor:'pointer'}}>{m}</button>
                                  )
                                })}
                              </div>
                              {motivoNaoAplicadaPorTalhao[nome] && (
                                <div style={{fontSize:11.5,color:'#0b1210',marginTop:8,paddingTop:8,borderTop:`1px solid ${theme.cardBorder2}`}}>
                                  {motivoNaoAplicadaPorTalhao[nome]==='Outro'
                                    ? <>Não foi aplicado <strong>{fmtHa(naoAplicadaN)} ha</strong> (Outro) — sai da área aplicada, sem texto na Observação.</>
                                    : <>Não foi aplicado <strong>{fmtHa(naoAplicadaN)} ha</strong> por causa {motivoNaoAplicadaPorTalhao[nome]==='Bordadura'?'da bordadura':`de: ${motivoNaoAplicadaPorTalhao[nome]}`}.</>}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                    {(totalBord>0||totalFeito>0)&&(
                      <div style={{fontSize:12,color:'#00A86B',fontWeight:600,marginTop:4,marginBottom:4}}>
                        Feito: {fmtHa(totalFeito)} ha · Bordadura: {fmtHa(totalBord)} ha · Líquido: {fmtHa(Math.max(0,totalFeito-totalBord))} ha
                      </div>
                    )}
                  </div>
                )
              }
              const areaTalhaoN = parseFloat(form.area_ha)||0
              const anteriorUnica = parseFloat(form.area_feita_anterior)||0
              const restanteUnica = Math.max(0, areaTalhaoN-anteriorUnica)
              const areaAplicadaN = parseFloat(form.area_total_aplicada)||0
              const naoAplicadaN = parseFloat(form.area_nao_aplicada)||0
              const ehParcial = opState==='paused_day'
              // Escolher o motivo é o que decide o destino do valor: "Bordadura" alimenta o campo
              // `bordadura` (sai como "Bord" no relatório, sem escrever nada na Observação);
              // qualquer outro motivo é ocorrência e vira texto em obs1, zerando a bordadura.
              // "Outro" não escreve nada na Observação — ver escolherMotivoTalhao.
              function escolherMotivo(motivo) {
                setMotivoNaoAplicada(motivo)
                setForm(f=>{
                  const qtd = parseFloat(f.area_nao_aplicada)||0
                  const obs = semLinhaNaoAplicada(f.obs1, null)
                  if (motivo==='Bordadura') return {...f, obs1:obs, bordadura:String(qtd)}
                  const nota = motivo==='Outro' ? '' : `Área não aplicada (${fmtHa(qtd)} ha): ${motivo}`
                  return {...f, bordadura:'', obs1: [obs, nota].filter(Boolean).join('\n')}
                })
              }
              return (
                <>
                  {anteriorUnica>0 && (
                    <div style={{fontSize:11,color:theme.textFaint2,marginTop:-8,marginBottom:8}}>Já feito antes: <strong>{fmtHa(anteriorUnica)} ha</strong> · saldo do talhão {fmtHa(restanteUnica)} ha</div>
                  )}
                  {/* No Finalizado Parcial a área já foi digitada no modal — reabrir como campo
                      editável aqui confundia o piloto (parecia que precisava responder de novo). */}
                  {ehParcial ? (
                    (()=>{
                      // Repete o que o piloto acabou de confirmar no modal, aberto nas duas
                      // parcelas. Antes era um número só ("ÁREA APLICADA HOJE: 3,0 ha") e ele
                      // não sabia se a bordadura estava dentro dele ou não.
                      const bordN = bordaduraAtual(form)
                      const pulvN = Math.max(0, +(areaAplicadaN-bordN).toFixed(2))
                      const n1 = v => v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})
                      return (
                      <div style={{background:theme.bg,border:`1px solid ${theme.cardBorder2}`,borderRadius:12,padding:'12px 14px',marginBottom:14}}>
                        <div style={{fontSize:10,fontWeight:600,color:theme.textFaint2,letterSpacing:.5,marginBottom:7}}>O QUE VOCÊ REGISTROU HOJE</div>
                        <div style={{display:'flex',gap:18,flexWrap:'wrap'}}>
                          <div>
                            <div style={{fontSize:19,fontWeight:700,color:'#00A86B'}}>{n1(pulvN)} ha</div>
                            <div style={{fontSize:10.5,color:theme.textFaint2}}>pulverizado</div>
                          </div>
                          {bordN>0 && (
                            <div>
                              <div style={{fontSize:19,fontWeight:700,color:'#F0A72A'}}>{n1(bordN)} ha</div>
                              <div style={{fontSize:10.5,color:theme.textFaint2}}>bordadura</div>
                            </div>
                          )}
                          <div style={{borderLeft:bordN>0?`1px solid ${theme.divider}`:'none',paddingLeft:bordN>0?18:0}}>
                            <div style={{fontSize:19,fontWeight:700,color:theme.text}}>{n1(areaAplicadaN)} ha</div>
                            <div style={{fontSize:10.5,color:theme.textFaint2}}>entregue do talhão</div>
                          </div>
                        </div>
                      </div>
                      )
                    })()
                  ) : (
                    <FI label={`ÁREA APLICADA HOJE (Ha)${restanteUnica>0?` — máx. ${fmtHa(restanteUnica)}`:''}`} ph="Ex: 10 — valor do controle da DJI" val={form.area_total_aplicada}
                      min={0} max={restanteUnica>0?restanteUnica:undefined}
                      onChange={e=>{
                        const v = limitarArea(e.target.value, restanteUnica>0?restanteUnica:null)
                        setForm(f=>{
                          const anteriorF = parseFloat(f.area_feita_anterior)||0
                          return {...f, area_total_aplicada:v, area_feita:String(anteriorF+(parseFloat(v)||0))}
                        })
                      }} type="number"/>
                  )}

                  {areaAplicadaN>0 && restanteUnica>0 && (restanteUnica-areaAplicadaN)<=0.05 && (
                    <div style={{background:'#eafaf0',border:'1px solid #c8ecd9',borderRadius:12,padding:'12px 14px',marginTop:-8,marginBottom:14,display:'flex',alignItems:'center',gap:10}}>
                      <span style={{fontSize:18}}>✅</span>
                      <div style={{fontSize:12.5,color:'#0b1210'}}>Talhão <strong>concluído</strong> — nada pendente. Use "Finalizar" (não o parcial).</div>
                    </div>
                  )}

                  <FI label="ÁREA NÃO APLICADA (Ha) — opcional" ph="Ex: 2 — bordadura, obstáculo..." val={form.area_nao_aplicada}
                    min={0} max={areaAplicadaN>0?areaAplicadaN:undefined}
                    onChange={e=>{
                      const v = limitarArea(e.target.value, areaAplicadaN>0?areaAplicadaN:null)
                      // Mantém a bordadura em sincronia enquanto o motivo escolhido for "Bordadura"
                      setForm(f=>({...f, area_nao_aplicada:v, bordadura: motivoNaoAplicada==='Bordadura' ? v : f.bordadura}))
                    }} type="number"/>

                  {naoAplicadaN>0 && (
                    <div style={{background:theme.bg,border:`1px solid ${theme.cardBorder2}`,borderRadius:12,padding:14,marginTop:-8,marginBottom:14}}>
                      <div style={{fontSize:11,color:theme.textFaint2,marginBottom:8}}>Por que esses {fmtHa(naoAplicadaN)} ha não foram aplicados?</div>
                      <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
                        {MOTIVOS_NAO_APLICADA.map(m=>{
                          const ativo = motivoNaoAplicada===m
                          return (
                            <button key={m} type="button" onClick={()=>escolherMotivo(m)}
                              style={{background:ativo?'#00A86B':theme.card,color:ativo?'#fff':theme.text,border:`1px solid ${ativo?'#00A86B':theme.cardBorder2}`,borderRadius:20,padding:'6px 12px',fontSize:12,fontWeight:ativo?700:400,cursor:'pointer'}}>{m}</button>
                          )
                        })}
                      </div>
                      {motivoNaoAplicada && (
                        <div style={{fontSize:12.5,color:'#0b1210',marginTop:10,paddingTop:10,borderTop:`1px solid ${theme.cardBorder2}`}}>
                          {motivoNaoAplicada==='Outro'
                            ? <>Não foi aplicado <strong>{fmtHa(naoAplicadaN)} ha</strong> (Outro) — sai da área aplicada, sem texto na Observação.</>
                            : <>Não foi aplicado <strong>{fmtHa(naoAplicadaN)} ha</strong> por causa {motivoNaoAplicada==='Bordadura'?'da bordadura':`de: ${motivoNaoAplicada}`}.</>}
                        </div>
                      )}
                    </div>
                  )}

                  {form.bordadura&&form.area_ha&&(
                    <div style={{fontSize:12,color:'#00A86B',fontWeight:600,marginTop:-8,marginBottom:14}}>
                      Percorrido: {fmtHa(areaFeitaAtual(form)>0?areaFeitaAtual(form):(parseFloat(form.area_ha)||0))} ha · Bordadura: {fmtHa(bordaduraAtual(form))} ha · Aplicado: {fmtHa(areaLiquidaAtual(form))} ha
                    </div>
                  )}
                </>
              )
            })()}
            {/* KML */}
            <div style={sw.fw}>
              <label style={sw.fl}>ARQUIVOS KML</label>
              {kmlFiles.map((f,i)=>(
                <div key={i} style={{display:'flex',alignItems:'center',gap:8,background:theme.bg,borderRadius:10,padding:'10px 12px',marginBottom:6,border:'1px solid #e8eee8'}}>
                  <span>📄</span><span style={{flex:1,fontSize:13,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{f.name}</span>
                  <button style={{background:'none',border:'none',color:theme.dangerText,fontSize:18,cursor:'pointer'}} onClick={()=>setKmlFiles(a=>a.filter((_,j)=>j!==i))}>×</button>
                </div>
              ))}
              <label style={{display:'block',border:'1.5px dashed #e0ece5',borderRadius:10,padding:13,textAlign:'center',cursor:'pointer',background:'#f8fbf9'}}>
                <input type="file" accept=".kml,.kmz" multiple style={{display:'none'}} onChange={e=>setKmlFiles(a=>[...a,...Array.from(e.target.files)])}/>
                <span style={{fontSize:13,color:theme.textFaint2}}>📂 Adicionar KML / KMZ</span>
              </label>
            </div>

            {/* Obs — apenas uma */}
            <div style={sw.fw}>
              <label style={sw.fl}>OBSERVAÇÃO</label>
              <textarea style={{...sw.fi,resize:'none',height:80}} value={form.obs1} onChange={e=>setForm(f=>({...f,obs1:e.target.value}))}/>
            </div>

            {/* Foto de observação — apenas uma */}
            <div style={{marginBottom:16}}>
              <label style={sw.fl}>FOTO DE OBSERVAÇÃO</label>
              <div style={{display:'flex',flexDirection:'column',gap:4,maxWidth:160}}>
                <div style={{border:'1.5px dashed #e0ece5',borderRadius:12,padding:'10px 4px',textAlign:'center',cursor:'pointer',minHeight:66,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',overflow:'hidden',background:'#f8fbf9',...((obsFotos[0]||storageObsFotos[0])?{border:'none',padding:0}:{})}}
                  onClick={()=>setFotoPickerOpen({tipo:'obs',idx:0})}>
                  {obsFotos[0]?<img src={obsFotos[0]} alt="" style={{width:'100%',height:60,objectFit:'cover',borderRadius:10}}/>
                    :storageObsFotos[0]?<StorageFotoSlot supabase={supabase} path={storageObsFotos[0]}/>
                    :<><div style={{fontSize:22}}>📷</div><div style={{fontSize:10,color:'#aaa',marginTop:2}}>Adicionar foto</div></>}
                </div>
                {(obsFotos[0]||storageObsFotos[0])&&(
                  <button style={{background:theme.dangerBg,color:theme.dangerText,border:'none',borderRadius:14,padding:'3px',fontSize:10,cursor:'pointer'}}
                    onClick={async e=>{e.stopPropagation();const a=[...obsFotos];a[0]=null;setObsFotos(a);const b=[...obsFotoFiles];b[0]=null;setObsFotoFiles(b);apagarFoto(relIdRef.current,0)}}>🗑️</button>
                )}
                <input id="obs-galeria-0" type="file" accept="image/*" style={{display:'none'}} onChange={e=>handleObsFoto(e.target.files[0])}/>
                <input id="obs-camera-0" type="file" accept="image/*" capture="environment" style={{display:'none'}} onChange={e=>handleObsFoto(e.target.files[0])}/>
              </div>
            </div>

            {/* Expectativa de gasto por produto — dose x área aplicada (já descontando bordadura) */}
            {form.area_ha&&(()=>{
              const gastos = calcularGastoProdutos(form.produtos.filter(Boolean).map(produtoComUnidade), areaLiquidaAtual(form))
              const comDose = gastos.filter(g=>g.dose!=null)
              if(!comDose.length) return null
              return (
                <div style={{background:theme.bg,borderRadius:12,padding:14,marginBottom:16,border:`1px solid ${theme.cardBorder2}`}}>
                  <div style={{fontSize:12,fontWeight:700,color:'#00A86B',marginBottom:8,fontFamily:"'Poppins',sans-serif"}}>⚗️ EXPECTATIVA DE GASTO POR PRODUTO</div>
                  {comDose.map((g,i)=>(
                    <div key={i} style={{display:'flex',justifyContent:'space-between',fontSize:13,padding:'4px 0',borderBottom:i<comDose.length-1?'1px solid #e8eee8':'none'}}>
                      <span style={{color:theme.text}}>{g.nome}</span>
                      <span style={{fontWeight:600,color:'#00A86B'}}>{formatarTotalProduto(g.total)} {g.unidade}</span>
                    </div>
                  ))}
                </div>
              )
            })()}

          </div>
          <div style={sw.btnBar}>
            <div style={{display:'flex',gap:6}}>
              <HomeExitBtn/>
              <button style={{...sw.btnG,background:theme.bg,color:theme.textMuted,flex:'0 0 42px',padding:'11px 4px',fontSize:16}} onClick={()=>setWizardStep(4)}>←</button>
              <button style={{...sw.btnG,background:theme.card,color:'#00A86B',border:'1.5px solid #00A86B',flex:'0 0 42px',padding:'11px 4px',fontSize:16}} disabled={saveStatus==='saving'} onClick={async()=>{await saveToSupabase();showToast('💾 Progresso salvo!')}}>
                {saveStatus==='saving'?'…':'💾'}
              </button>
              <button style={{...sw.btnG,flex:1,opacity:(opState==='finished'||opState==='paused_day')?1:.5,cursor:(opState==='finished'||opState==='paused_day')?'pointer':'default'}} disabled={(opState!=='finished'&&opState!=='paused_day')||saving} onClick={gerarRelatorioFinal}>
                {saving?'Aguarde...':opState==='paused_day'?'📋 Gerar Relatório Parcial':'📋 Gerar Relatório'}
              </button>
            </div>
          </div>
        </>
      )}

      {/* CHECKLIST PRÉ-VOO */}
      {checklistOpen && (
        <div style={s.modalOverlay} onClick={()=>{}}>
          <div style={{...s.modal,paddingBottom:base(28)}} onClick={e=>e.stopPropagation()}>
            <div style={{...s.modalTitle,marginBottom:4}}>
              ✅ Checklist Pré-Voo
              <button style={s.modalClose} onClick={()=>setChecklistOpen(false)}>✕</button>
            </div>
            <div style={{fontSize:12,color:theme.textMuted,marginBottom:18}}>Confirme os itens antes de iniciar. Você pode pular se preferir.</div>
            {[
              ['bateria','🔋','Bateria carregada e verificada'],
              ['calibracao','🧭','Drone calibrado (bússola e IMU)'],
              ['area','📍','Área de operação verificada e segura'],
              ['clima','🌤️','Condições climáticas favoráveis'],
              ['equipamento','🔧','Equipamento e bocais verificados'],
              ['comunicacao','📡','Comunicação com a equipe estabelecida'],
            ].map(([key,icon,label])=>(
              <div key={key} style={{display:'flex',alignItems:'center',gap:12,padding:'11px 0',borderBottom:`1px solid ${theme.divider}`,cursor:'pointer'}}
                onClick={()=>setChecklistItems(c=>({...c,[key]:!c[key]}))}>
                <div style={{width:22,height:22,borderRadius:6,border:`2px solid ${checklistItems[key]?'#00A86B':theme.cardBorder2}`,background:checklistItems[key]?'#00A86B':'transparent',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,transition:'all .15s'}}>
                  {checklistItems[key]&&<span style={{color:'#fff',fontSize:13,fontWeight:700}}>✓</span>}
                </div>
                <span style={{fontSize:15}}>{icon}</span>
                <span style={{fontSize:14,color:checklistItems[key]?theme.text:theme.textMuted,fontWeight:checklistItems[key]?500:400}}>{label}</span>
              </div>
            ))}
            <div style={{marginTop:6,padding:'8px 0',fontSize:12,color:theme.textMuted,textAlign:'center'}}>
              {Object.values(checklistItems).filter(Boolean).length} / {Object.keys(checklistItems).length} itens confirmados
            </div>
            <div style={{display:'flex',gap:10,marginTop:16}}>
              <button style={{...s.shareBtn,background:theme.bg,color:theme.textMuted,flex:1,fontSize:13}} onClick={()=>{setChecklistOpen(false);opIniciar()}}>
                Pular checklist
              </button>
              <button style={{...s.shareBtn,background:'#00A86B',flex:2,position:'relative',overflow:'hidden'}} onClick={()=>{setChecklistOpen(false);opIniciar()}}>
                {Object.values(checklistItems).every(Boolean)?'✅ Tudo pronto — Iniciar!':'▶ Iniciar assim mesmo'}
                <div style={{position:'absolute',bottom:0,left:0,right:0,height:3,background:'#ffb020'}}/>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL RELATÓRIO */}
      {modalOpen&&(
        <div style={s.modalOverlay} onClick={()=>setModalOpen(false)}>
          <div style={s.modal} onClick={e=>e.stopPropagation()}>
            <div style={s.modalTitle}>Relatório{opState==='paused_day'?' Parcial':''} <button style={s.modalClose} onClick={()=>setModalOpen(false)}>✕</button></div>
            {opState==='paused_day'&&(()=>{
              const {total,feita,pct}=progressoParcial(form)
              return total>0 ? (
                <div style={{background:theme.bg,border:`1px solid ${theme.cardBorder2}`,borderRadius:10,padding:'10px 12px',marginBottom:14,fontSize:12,color:theme.textMuted}}>
                  🌙 Progresso parcial: <strong style={{color:'#00A86B'}}>{fmtHa(feita)} de {fmtHa(total)} ha ({pct}%)</strong>
                </div>
              ) : null
            })()}
            <ReportView form={{...form, piloto_nome: form.piloto_nome||profile?.nome||profile?.email||''}} clienteVal={clienteVal} droneVal={droneVal} kmlFiles={kmlFiles} prodFmt={produtoComUnidade}/>
            {opState==='finished'&&(
              <button style={{...s.shareBtn,background:theme.text,marginTop:12}} onClick={async()=>{
                showToast('⏳ Gerando PDF...')
                // Sem sinal, sai do que está no aparelho (antes o botão não fazia nada).
                const rel=(await saveToSupabase({status:'finalizado'})) || relDoAparelho({status:'finalizado'})
                if(rel){
                  let pdfConfig
                  try {
                    const tpl = await resolverTemplate(supabase, rel.cliente)
                    if (tpl?.pdf_config && Object.keys(tpl.pdf_config).length) pdfConfig = tpl.pdf_config
                  } catch (e) { console.warn('Falha ao resolver template de PDF, usando padrão:', e) }
                  const doc=await gerarPDFCliente(rel,{supabase,localObsFotos:obsFotos,localFotoMapa:fotoMapa,pdfConfig})
                  await salvarOuCompartilharPdf(doc,'relatorio-orofly.pdf');showToast('✅ PDF pronto!')
                }
              }}>📄 Baixar PDF</button>
            )}
            {/* Nardini tem formulário próprio ("Via de Campo"), que o piloto preenchia à mão. */}
            {(opState==='finished'||opState==='paused_day') && ehClienteNardini(clienteVal) && (
              <button style={{...s.shareBtn,background:'#111111',marginTop:8}} onClick={async()=>{
                const extra={status:opState==='paused_day'?'pausado_dia':'finalizado'}
                const rel=(await saveToSupabase(extra)) || relDoAparelho(extra)
                const norm = t => (t||'').trim().toLowerCase().replace(/\s+/g,' ')
                const fz = fazendasDB.find(f=>norm(f.cliente)===norm(rel.cliente) && norm(f.nome)===norm(rel.fazenda))
                const talhoesCatalogo = fz ? talhoesDB.filter(t=>t.fazenda_id===fz.id).map(t=>({nome:t.nome, area_ha:t.area_ha})) : []
                const doc = gerarFormularioNardini(rel, { talhoesCatalogo, idFazenda: fz?.id_fazenda||'', osFazenda: fz?.os_cliente||'' })
                await salvarOuCompartilharPdf(doc, nomeArquivoFormularioNardini(rel)); showToast('✅ Formulário pronto!')
              }}>📄 Formulário Nardini</button>
            )}
            <button style={{...s.shareBtn,background:'#25D366',marginTop:8}} onClick={compartilharWhatsApp}>💬 WhatsApp{(fotoMapaFile||storageFotoMapa)?' (com foto do mapa)':''}</button>
          </div>
        </div>
      )}

      {/* EDITAR HORÁRIO */}
      {horarioModalOpen&&(
        <div style={s.modalOverlay} onClick={()=>setHorarioModalOpen(false)}>
          <div style={s.modal} onClick={e=>e.stopPropagation()}>
            <div style={s.modalTitle}>🕐 Editar Horário <button style={s.modalClose} onClick={()=>setHorarioModalOpen(false)}>✕</button></div>
            <p style={{fontSize:12,color:theme.textFaint2,marginBottom:14}}>O sistema preenche sozinho — edite só se precisar ajustar.</p>
            <DtRow prefix="dt_inicio" form={form} setForm={setForm} label="INÍCIO" />
            <DtRow prefix="dt_fim" form={form} setForm={setForm} label="FIM" />
            <button style={{...s.shareBtn,background:'#00A86B',marginTop:8}} onClick={()=>setHorarioModalOpen(false)}>Pronto</button>
          </div>
        </div>
      )}

      {/* CONTINUAR VOO — sempre pergunta qual, mesmo com 1 só */}
      <ModalContinuarVoo/>

      {/* FINALIZADO PARCIAL — marcar progresso */}
      {parcialModalOpen&&(()=>{
        const {total,feita,pct}=progressoParcial(form)
        // Quanto DESTE voo já foi lançado antes (parcial salvo e retomado) e, portanto,
        // quanto ainda resta dele. Os campos perguntam o de HOJE, então a barra e os tetos
        // medem o RESTANTE: quem voltava pra terminar um talhão de 100 com 70 feitos via
        // "faltam 100" e, se confirmasse, gravava 0 por cima dos 70.
        const jaFeitoVoo = parseFloat(form.area_feita_anterior)||0
        const jaBordVoo = parseFloat(form.bordadura_anterior)||0
        const restanteVoo = Math.max(0, +((parseFloat(form.area_ha)||0) - jaFeitoVoo).toFixed(2))
        const talhoesSelP = (form.talhao||'').split(',').map(s=>s.trim()).filter(Boolean)
        const multiTalhaoP = talhoesSelP.length > 1
        // Mesma resolução de fazenda/talhões usada na etapa de bordadura por talhão (Passo 5) —
        // pra saber a área cadastrada de cada talhão e montar a barra de progresso individual.
        const normP = s => (s||'').trim().toLowerCase().replace(/\s+/g,' ')
        const fazendaSelP = fazendasDB.find(fz=>normP(fz.cliente)===normP(form.cliente==='Outros'?form.clienteOutro:form.cliente) && normP(fz.nome)===normP(form.fazenda))
        const talhoesFazP = fazendaSelP ? talhoesDB.filter(t=>t.fazenda_id===fazendaSelP.id) : []
        const areaDoTalhaoP = nome => parseFloat(talhoesFazP.find(t=>t.nome===nome)?.area_ha)||0
        // Vários talhões, cada um por si (v9.8). O campo pergunta o PULVERIZADO — o número da
        // caderneta e do controle da DJI. Talhão fechado é percorrido inteiro: o que faltar do
        // pulverizado pra completar é bordadura (sai de dentro). Talhão aberto vale o digitado.
        // Antes era um campo de "área feita" só e a barra do total ignorava o que se digitava:
        // o Pastor lançou 5,9 + 13 e ela mostrava 19,78 ha pulverizados, 100%.
        const linhasP = !multiTalhaoP ? [] : talhoesSelP.map(nome=>{
          const cadastrado = areaDoTalhaoP(nome)
          // Escopo = o saldo do talhão quando o voo começou (desconta outros voos); ao reabrir
          // um voo salvo esse saldo não existe mais, e vale o tamanho cadastrado.
          const saldoSel = parseFloat(form.saldoPorTalhao?.[nome])
          const escopo = !isNaN(saldoSel) && saldoSel>0 ? saldoSel : cadastrado
          const fechado = fechadoTalhao[nome] ?? fezTudo
          const txt = pulvTalhao[nome] ?? ''
          // Bordadura lançada à mão no Passo 5 num talhão aberto continua valendo; a que veio de
          // um fechamento anterior não (ela era só "o que faltava").
          const bordManual = form.talhoesFechados?.[nome] ? 0 : Math.max(0, parseFloat(form.bordaduraPorTalhao?.[nome])||0)
          const tetoPulv = escopo>0 ? Math.max(0, +(escopo-(fechado?0:bordManual)).toFixed(2)) : null
          const digitado = txt==='' ? null : Math.max(0, parseFloat(txt)||0)
          // Campo vazio num talhão fechado = pulverizou tudo (como no talhão único).
          // Talhão FECHADO pergunta a BORDADURA, igual ao talhão único (pedido do Pastor,
          // 19/10/2026): digitar 5 virava "5 pulverizado + 95 bordadura", o inverso do que ele
          // queria. Vazio = sem bordadura, tudo pulverizado. Talhão aberto segue pedindo o
          // pulverizado de hoje.
          if (fechado && escopo>0) {
            const bordTxt = bordTalhao[nome] ?? ''
            const bordF = Math.min(escopo, Math.max(0, parseFloat(bordTxt)||0))
            return { nome, cadastrado, escopo, fechado, txt:bordTxt, perguntaBord:true, tetoCampo:escopo,
              pulv:+(escopo-bordF).toFixed(2), percorrido:escopo, bord:+bordF.toFixed(2) }
          }
          const pulv = digitado==null ? 0 : (tetoPulv!=null ? Math.min(tetoPulv, digitado) : digitado)
          const percorrido = +(pulv+bordManual).toFixed(2)
          return { nome, cadastrado, escopo, fechado, txt, perguntaBord:false, tetoCampo:tetoPulv, pulv, percorrido, bord:bordManual }
        })
        const todosFechadosP = linhasP.length>0 && linhasP.every(l=>l.fechado)
        // No talhão único quem decide é o checkbox; com vários, ele vale "todos fechados".
        const fezTudoEf = multiTalhaoP ? todosFechadosP : fezTudo
        return (
        <div style={s.modalOverlay} onClick={()=>setParcialModalOpen(false)}>
          <div style={s.modal} onClick={e=>e.stopPropagation()}>
            <div style={s.modalTitle}>🏁 Finalizar voo <button style={s.modalClose} onClick={()=>setParcialModalOpen(false)}>✕</button></div>

            {/* A PERGUNTA. Tudo o que aparece abaixo depende dela, então ela vem primeiro,
                grande e sozinha — o piloto responde uma coisa só e a tela se ajusta. */}
            <div onClick={()=>{
                // Com vários talhões ele marca/desmarca todos de uma vez e apaga as escolhas
                // feitas talhão por talhão.
                if (multiTalhaoP) { setFezTudo(!todosFechadosP); setFechadoTalhao({}) }
                else setFezTudo(v=>!v)
              }}
              style={{display:'flex',alignItems:'flex-start',gap:11,padding:'14px 14px',borderRadius:14,cursor:'pointer',marginBottom:14,
                background: fezTudoEf?theme.successBg:theme.warningBg,
                border:`2px solid ${fezTudoEf?'#00A86B':(theme.warningText||'#c98a1c')}`}}>
              <div style={{width:26,height:26,borderRadius:8,flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',
                background: fezTudoEf?'#00A86B':'transparent', border:`2px solid ${fezTudoEf?'#00A86B':(theme.warningText||'#c98a1c')}`,
                color:'#fff',fontSize:15,fontWeight:800,lineHeight:1}}>{fezTudoEf?'✓':''}</div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:15,fontWeight:800,color: fezTudoEf?'#00A86B':(theme.warningText2||theme.warningText)}}>
                  {multiTalhaoP ? 'Fechei todos os talhões' : 'Fiz o talhão todo'}
                </div>
                <div style={{fontSize:12,color:theme.textMuted,marginTop:3,lineHeight:1.5}}>
                  {multiTalhaoP
                    ? (fezTudoEf
                      ? 'Todos ficam fechados. Só informe quanto ficou de bordadura em cada um.'
                      : 'Toque em "Fechar" só nos talhões que você terminou. Os outros ficam pra outro voo.')
                    : fezTudo
                    ? 'O talhão fica fechado. Só informe quanto ficou de bordadura.'
                    : 'Desmarcado: informe quanto você percorreu hoje. O resto fica pra outro voo.'}
                </div>
              </div>
            </div>

            {multiTalhaoP ? (
              <div style={{marginBottom:4}}>
                <label style={sw.fl}>CADA TALHÃO (HA)</label>
                <div style={{fontSize:11,color:theme.textFaint2,marginBottom:10,marginTop:-2,lineHeight:1.45}}>
                  Talhão <strong>fechado</strong>: informe só quanto ficou de <strong>bordadura</strong> (vazio = sem
                  bordadura). Talhão <strong>aberto</strong>: quanto você pulverizou hoje. O motivo dá pra trocar no Passo 5.
                </div>
                {linhasP.map(l=>{
                  const pctN = l.escopo>0 ? Math.min(100, Math.round((l.percorrido/l.escopo)*100)) : 0
                  const faltaN = l.escopo>0 ? Math.max(0, +(l.escopo-l.percorrido).toFixed(2)) : 0
                  return (
                    <div key={l.nome} style={{marginBottom:14,paddingBottom:12,borderBottom:`1px solid ${theme.divider}`}}>
                      <div style={{display:'flex',alignItems:'baseline',gap:8,marginBottom:6}}>
                        <span style={{fontSize:13,fontWeight:600,color:theme.text,flex:1}}>{l.nome}</span>
                        <span style={{fontSize:11,color:theme.textFaint2,fontVariantNumeric:'tabular-nums'}}>
                          {l.escopo<=0 ? 'sem área cadastrada'
                            : l.cadastrado>0 && l.escopo<l.cadastrado-0.005 ? `faltavam ${fmtHa(l.escopo)} de ${fmtHa(l.cadastrado)} ha`
                            : `${fmtHa(l.escopo)} ha cadastrados`}
                        </span>
                      </div>
                      <div style={{display:'flex',gap:8,marginBottom:8}}>
                        <input type="number" inputMode="decimal" style={{...sw.fi,flex:1,minWidth:0}}
                          placeholder={l.perguntaBord ? 'Bordadura (ha) — 0' : 'Pulverizado hoje — ex: 3,5'}
                          value={l.txt} min={0} max={l.tetoCampo>0?l.tetoCampo:undefined}
                          onChange={e=>{
                            const v=limitarArea(e.target.value, l.tetoCampo>0?l.tetoCampo:null)
                            if (l.perguntaBord) setBordTalhao(m=>({...m,[l.nome]:v}))
                            else setPulvTalhao(m=>({...m,[l.nome]:v}))
                          }}/>
                        <button type="button" onClick={()=>setFechadoTalhao(m=>({...m,[l.nome]:!l.fechado}))}
                          style={{flexShrink:0,borderRadius:10,padding:'0 13px',fontSize:12.5,fontWeight:700,cursor:'pointer',fontFamily:"'Poppins',sans-serif",
                            background: l.fechado?theme.successBg:theme.card, color: l.fechado?'#00A86B':theme.textMuted,
                            border:`1.5px solid ${l.fechado?'#00A86B':(theme.cardBorder2||theme.divider)}`}}>
                          {l.fechado ? '✓ Fechado' : 'Fechar'}
                        </button>
                      </div>
                      {l.escopo>0 && (<>
                        <BarraTalhao theme={theme} compacta total={l.escopo} percorrido={l.percorrido} bordadura={l.bord}/>
                        <div style={{display:'flex',justifyContent:'space-between',gap:8,fontSize:11,color:theme.textMuted,marginTop:5,fontVariantNumeric:'tabular-nums'}}>
                          <span>
                            {l.fechado
                              ? (l.bord>0.005 ? `${fmtHa(l.pulv)} pulverizado + ${fmtHa(l.bord)} bordadura` : `${fmtHa(l.pulv)} ha pulverizados`)
                              : `${fmtHa(l.percorrido)} de ${fmtHa(l.escopo)} ha${faltaN>0.005?` · faltam ${fmtHa(faltaN)}`:''}`}
                          </span>
                          <span style={{fontWeight:700,color:l.fechado||faltaN<=0.05?'#00A86B':(theme.warningText2||theme.warningText),whiteSpace:'nowrap'}}>
                            {l.fechado ? 'fechado' : `${pctN}%`}
                          </span>
                        </div>
                      </>)}
                    </div>
                  )
                })}
              </div>
            ) : (()=>{
              // Tetos cruzados: o saldo do talhão se reparte entre o que foi pulverizado e
              // a bordadura, então cada campo é limitado pelo que o outro já ocupou.
              const saldoT = restanteVoo
              const bordHojeN = parseFloat(bordHoje)||0
              const pulvN = parseFloat(pulvHoje)||0
              const tetoPulv = saldoT>0 ? Math.max(0, +(saldoT-bordHojeN).toFixed(2)) : null
              const tetoBord = saldoT>0 ? Math.max(0, +(saldoT-(fezTudo?0:pulvN)).toFixed(2)) : null
              const nHa2 = v => v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})
              return (
              <>
                {/* Um campo só quando fechou o talhão (a bordadura), dois quando não
                    fechou. O que muda é a PERGUNTA, não o formulário inteiro — assim o
                    piloto não sente que mudou de tela.
                    O primeiro campo pergunta o PULVERIZADO, não o percorrido: é o número
                    que o controle da DJI mostra, e era daí que vinha a confusão — ele
                    digitava o pulverizado num campo que descontava a bordadura de dentro. */}
                {!fezTudo && (
                  <FI label="QUANTO VOCÊ PULVERIZOU HOJE (HA)" ph="Ex: 6.20 — o número do controle da DJI"
                    val={pulvHoje} type="number" min={0} max={tetoPulv>0?tetoPulv:undefined}
                    onChange={e=>{
                      const digitado = parseFloat(e.target.value)
                      setAvisoCorteArea(tetoPulv!=null && !isNaN(digitado) && digitado>tetoPulv ? {digitado, teto:tetoPulv} : null)
                      const v = limitarArea(e.target.value, tetoPulv)
                      setPulvHoje(v)
                    }}/>
                )}
                {avisoCorteArea && !fezTudo && (
                  <div style={{background:theme.warningBg,border:`1px solid ${theme.warningText||'#c98a1c'}`,borderRadius:10,padding:'9px 12px',marginTop:-8,marginBottom:12,fontSize:11.5,lineHeight:1.5,color:theme.warningText2||theme.warningText}}>
                    Este voo só pode registrar até <strong>{fmtHa(avisoCorteArea.teto)} ha</strong> — é o que falta no talhão
                    {bordHojeN>0.005 ? `, já descontando ${fmtHa(bordHojeN)} ha de bordadura` : ''}.
                    {(parseFloat(form.area_feita_anterior)||0) > 0.05 && ' O que foi aplicado antes já está contado.'}
                  </div>
                )}

                <FI label={fezTudo ? 'DESSE TOTAL, QUANTO FOI BORDADURA (HA)' : 'E QUANTO FOI DE BORDADURA (HA)'}
                  ph="Ex: 1.28" val={bordHoje} type="number"
                  min={0} max={tetoBord>0?tetoBord:undefined}
                  onChange={e=>setBordHoje(limitarArea(e.target.value, tetoBord))}/>
                <div style={{fontSize:11,color:theme.textFaint2,marginTop:-8,marginBottom:14,lineHeight:1.5}}>
                  Faixa de segurança que você <b>não pulverizou</b> de propósito — ela{' '}
                  <b>conta como talhão entregue</b>, só não recebeu produto.{' '}
                  {fezTudo
                    ? <>Como você fechou o talhão, ela sai <b>de dentro</b> da área dele.</>
                    : <>Aqui ela <b>soma</b> ao que você pulverizou: o talhão recebeu{' '}
                        <b>{nHa2(pulvN+bordHojeN)} ha</b> hoje.</>}
                </div>
              </>
              )
            })()}

            {/* O DESENHO. É ele que resolve a dúvida do "a bordadura conta?" — em vez de
                explicar em texto, mostra as três faixas somando o talhão inteiro. */}
            {multiTalhaoP && (()=>{
              const totalM = linhasP.every(l=>l.escopo>0) ? +linhasP.reduce((a,l)=>a+l.escopo,0).toFixed(2) : (parseFloat(form.area_ha)||0)
              const percorridoM = +linhasP.reduce((a,l)=>a+l.percorrido,0).toFixed(2)
              const bordM = +linhasP.reduce((a,l)=>a+l.bord,0).toFixed(2)
              if (totalM<=0) return null
              return (
                <div style={{background:theme.bg,borderRadius:14,padding:'13px 14px',marginBottom:16}}>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginBottom:9,gap:8}}>
                    <span style={{fontSize:11,fontWeight:700,color:theme.textFaint2,letterSpacing:.4}}>TOTAL DA OPERAÇÃO</span>
                    <span style={{fontSize:11.5,color:theme.textMuted,fontVariantNumeric:'tabular-nums'}}>{fmtHa(totalM)} ha</span>
                  </div>
                  <BarraTalhao theme={theme} total={totalM} percorrido={percorridoM} bordadura={bordM}/>
                </div>
              )
            })()}
            {!multiTalhaoP && (()=>{
              const saldo = restanteVoo
              const talhaoCheio = parseFloat(form.area_talhao_total)||0
              // O que outros voos já fizeram é a diferença entre o talhão e o saldo que sobrou
              // dele. Não dá pra usar `area_feita_anterior` aqui: aquilo é o que já foi lançado
              // NESTE voo (dentro do saldo), não o de voos passados — somar os dois era medir
              // escopos diferentes na mesma barra.
              // Já feito antes = o que outros voos entregaram (talhão cheio menos o escopo
              // deste voo) MAIS o que este mesmo voo já lançou num parcial anterior.
              const escopoVoo = parseFloat(form.area_ha)||0
              const feitoOutrosVoos = talhaoCheio>escopoVoo ? +(talhaoCheio-escopoVoo).toFixed(2) : 0
              const feitoAntes = +(feitoOutrosVoos + jaFeitoVoo).toFixed(2)
              // Ao reabrir um voo salvo o talhão cheio não vem do banco (fica 0), então o
              // tamanho real é reconstruído do que se sabe.
              const talhaoReal = talhaoCheio>0 ? talhaoCheio : +(escopoVoo + feitoOutrosVoos).toFixed(2)
              // No parcial o percorrido é o pulverizado MAIS a bordadura — ela soma, não sai
              // de dentro. Quem fechou o talhão percorreu o saldo inteiro.
              const bordHojeB = parseFloat(bordHoje)||0
              const percorridoHoje = fezTudo ? saldo : Math.min(saldo, +((parseFloat(pulvHoje)||0)+bordHojeB).toFixed(2))
              const nHa3 = v => v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})
              if (saldo<=0) return null
              return (
                <div style={{background:theme.bg,borderRadius:14,padding:'13px 14px',marginBottom:16}}>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginBottom:9,gap:8}}>
                    <span style={{fontSize:11,fontWeight:700,color:theme.textFaint2,letterSpacing:.4}}>
                      {feitoAntes>0.05
                        ? (multiTalhaoP ? 'O QUE FALTAVA NESTES TALHÕES' : 'O QUE FALTAVA NESTE TALHÃO')
                        : multiTalhaoP ? 'TOTAL DA OPERAÇÃO' : `TALHÃO ${form.talhao||''}`.trim()}
                    </span>
                    <span style={{fontSize:11.5,color:theme.textMuted,fontVariantNumeric:'tabular-nums'}}>
                      {nHa3(saldo)} ha
                    </span>
                  </div>
                  <BarraTalhao theme={theme} total={saldo}
                    percorrido={percorridoHoje} bordadura={bordHojeB}/>
                  {!fezTudo && percorridoHoje>0 && (saldo-percorridoHoje)<=0.05 && (
                    <div style={{fontSize:11.5,lineHeight:1.45,marginTop:9,padding:'9px 11px',borderRadius:10,
                      background:theme.successBg,color:'#00A86B',fontWeight:600}}>
                      Pelos números não sobrou nada do talhão. Se foi isso mesmo, marque
                      <b> "Fiz o talhão todo"</b> lá em cima — senão ele continua aparecendo em aberto.
                    </div>
                  )}
                  {/* O talhão cheio vira legenda, não referência da barra: o piloto de hoje
                      responde pelo saldo que pegou, não pelo que outro voo já entregou. */}
                  {feitoAntes > 0.05 && (
                    <div style={{fontSize:10.5,color:theme.textFaint2,marginTop:8,lineHeight:1.4}}>
                      {multiTalhaoP ? 'Os talhões somam' : `Talhão ${form.talhao} tem`} {nHa3(talhaoReal)} ha
                      {' · '}{nHa3(feitoAntes)} ha já feitos em voos anteriores.
                    </div>
                  )}
                </div>
              )
            })()}

            {/* UM botão só. O que ele faz depende do checkbox lá em cima: fechou o
                talhão vira voo finalizado, não fechou vira parcial pra retomar depois.
                Antes isso eram dois botões, e o parcial ficava escondido num menu. */}
            <button style={{...s.shareBtn, background: fezTudoEf ? '#00A86B' : '#1a1a2e'}} onClick={async()=>{
              if (multiTalhaoP) {
                // Vários talhões: o voo fecha quando todos fecharam; senão vira parcial e os
                // fechados ficam marcados no detalhe — é a marca que faz o saldo de cada talhão
                // usar o que foi digitado aqui (rateioPorTalhao), em vez de dividir por tamanho.
                const fechou = todosFechadosP
                const percorrido = +linhasP.reduce((a,l)=>a+l.percorrido,0).toFixed(2)
                const bordTotal = +linhasP.reduce((a,l)=>a+l.bord,0).toFixed(2)
                const areaFeitaDet = linhasP.filter(l=>l.percorrido>0).map(l=>({talhao:l.nome, area_feita:l.percorrido, fechado:l.fechado}))
                const bordDet = linhasP.filter(l=>l.bord>0).map(l=>({talhao:l.nome, bordadura:l.bord}))
                const porTalhao = fn => Object.fromEntries(linhasP.map(l=>[l.nome, fn(l)]))
                setParcialModalOpen(false)
                setOpState(fechou ? 'finished' : 'paused_day')
                const deltaBaixa = Math.max(0, percorrido-(parseFloat(form.area_deduzida)||0))
                const n=fimDoVoo(form)
                // O Passo 5 já abre com tudo preenchido: aplicado de hoje, bordadura e o motivo.
                setForm(f=>({...f, area_feita:String(percorrido), area_deduzida:String(percorrido), dt_fim_data:n.data, dt_fim_hh:n.hh, dt_fim_mm:n.mm,
                  area_feita_por_talhao:{...f.area_feita_por_talhao, ...porTalhao(l=>l.percorrido>0?String(l.percorrido):'')},
                  bordaduraPorTalhao:{...f.bordaduraPorTalhao, ...porTalhao(l=>l.bord>0?String(l.bord):'')},
                  areaNaoAplicadaPorTalhao:{...f.areaNaoAplicadaPorTalhao, ...porTalhao(l=>l.bord>0?String(l.bord):'')},
                  areaAplicadaPorTalhao:{...f.areaAplicadaPorTalhao, ...porTalhao(l=>String(Math.max(0,+(l.percorrido-(parseFloat(f.area_feita_por_talhao_anterior?.[l.nome])||0)).toFixed(2))))},
                  talhoesFechados: porTalhao(l=>l.fechado)}))
                setMotivoNaoAplicadaPorTalhao(m=>({...m, ...Object.fromEntries(linhasP.filter(l=>l.bord>0).map(l=>[l.nome,'Bordadura']))}))
                agendarBaixa(relIdRef.current, deltaBaixa)
                const relSalvo = await saveToSupabase({status: fechou ? 'finalizado' : 'pausado_dia',
                  area_feita:percorrido, area_deduzida:percorrido,
                  bordadura: bordTotal||null, bordadura_detalhe: bordDet.length?bordDet:null,
                  area_feita_detalhe: areaFeitaDet.length?areaFeitaDet:null, dt_fim:n.iso})
                if(relSalvo) registrar(fechou?'voo_finalizado':'voo_parcial',
                  [form.fazenda, form.localizacao].filter(Boolean).join(' · '),
                  { cliente: clienteVal, meta: { area_feita: percorrido, fechou_talhao: fechou, talhoes_fechados: linhasP.filter(l=>l.fechado).map(l=>l.nome) } })
                setWizardStep(3)
                showToast(fechou
                  ? '✅ Talhões fechados! Preencha as condições climáticas do fim'
                  : '🌙 Voo salvo! Preencha as condições climáticas do fim')
                return
              }
              // Fechou o talhão: o percorrido é o escopo inteiro do voo, sem o piloto
              // precisar digitar de novo o número que ele já informou no Passo 1.
              // Não fechou: é o que ele pulverizou MAIS a bordadura — as duas faixas juntas
              // são o pedaço do talhão que ficou resolvido hoje.
              // O que foi feito HOJE, somado ao que este voo já tinha lançado. Antes isto
              // SOBRESCREVIA: reabrir um parcial de 70 e confirmar gravava só o de hoje e
              // os 70 sumiam do banco.
              const bordHojeC = multiTalhaoP ? 0 : (parseFloat(bordHoje)||0)
              const incrementoHoje = fezTudo ? restanteVoo
                : Math.min(restanteVoo, +((parseFloat(pulvHoje)||0)+bordHojeC).toFixed(2))
              const percorrido = multiTalhaoP ? feita : +(jaFeitoVoo + incrementoHoje).toFixed(2)
              // Mesma soma pra bordadura: o campo pergunta a de hoje, o banco guarda a do voo.
              const bordTotalVoo = multiTalhaoP ? bordaduraAtual(form) : +(jaBordVoo + bordHojeC).toFixed(2)
              setParcialModalOpen(false)
              setOpState(fezTudo ? 'finished' : 'paused_day')
              // Desconta do estoque só o incremento desde a última baixa (parcial ou início) —
              // ex: já tinha baixado 20ha, agora tá em 32ha → desconta só os 12ha novos.
              const jaDeduzido = parseFloat(form.area_deduzida)||0
              const deltaBaixa = Math.max(0, percorrido-jaDeduzido)
              const n=fimDoVoo(form)
              // Pré-preenche o Passo 5 com o que já foi digitado aqui (a diferença entre o que já
              // tinha antes desta sessão e o total agora) — assim o piloto não responde a mesma
              // pergunta duas vezes; ele só precisa ajustar se a leitura real da DJI for diferente.
              setForm(f=>({...f,area_feita:String(percorrido),area_deduzida:String(percorrido),dt_fim_data:n.data,dt_fim_hh:n.hh,dt_fim_mm:n.mm,
                area_total_aplicada: multiTalhaoP ? f.area_total_aplicada : String(Math.max(0,percorrido-(parseFloat(f.area_feita_anterior)||0))),
                // A bordadura também desce pro Passo 5, já com o motivo escolhido: ele acabou
                // de digitar esse número aqui, não faz sentido a tela seguinte pedir de novo.
                bordadura: multiTalhaoP ? f.bordadura : String(bordTotalVoo),
                area_nao_aplicada: (!multiTalhaoP && bordTotalVoo>0) ? String(bordTotalVoo) : f.area_nao_aplicada,
                areaAplicadaPorTalhao: multiTalhaoP
                  ? talhoesSelP.reduce((acc,nome)=>({...acc,[nome]:String(Math.max(0,(parseFloat(f.area_feita_por_talhao?.[nome])||0)-(parseFloat(f.area_feita_por_talhao_anterior?.[nome])||0)))}),{...f.areaAplicadaPorTalhao})
                  : f.areaAplicadaPorTalhao}))
              if (!multiTalhaoP && bordTotalVoo>0) setMotivoNaoAplicada('Bordadura')
              const novoStatus = fezTudo ? 'finalizado' : 'pausado_dia'
              agendarBaixa(relIdRef.current, deltaBaixa)
              const relSalvo = await saveToSupabase({status:novoStatus,area_feita:percorrido,area_deduzida:percorrido,
                ...(multiTalhaoP ? {} : { bordadura: bordTotalVoo||null }), dt_fim:n.iso})
              if(relSalvo) registrar(fezTudo?'voo_finalizado':'voo_parcial',
                [form.fazenda, form.localizacao].filter(Boolean).join(' · '),
                { cliente: clienteVal, meta: { area_feita: percorrido, fechou_talhao: fezTudo } })
              // O voo já está salvo no servidor. Antes de sair, registra as condições
              // climáticas do fim — vale pros dois casos.
              setWizardStep(3)
              showToast(fezTudo
                ? '✅ Talhão fechado! Preencha as condições climáticas do fim'
                : '🌙 Voo salvo! Preencha as condições climáticas do fim')
            }}>{multiTalhaoP
                ? (fezTudoEf ? '✅ Confirmar — talhões fechados' : '🌙 Confirmar — volto pra terminar')
                : (fezTudo ? '✅ Confirmar — talhão fechado' : '🌙 Confirmar — volto pra terminar')}</button>
          </div>
        </div>
        )
      })()}

      {/* CONFIRM SOS */}
      {sosConfirm&&(
        <div style={s.modalOverlay} onClick={()=>setSosConfirm(false)}>
          <div style={{...s.modal,paddingBottom:base(32)}} onClick={e=>e.stopPropagation()}>
            <div style={{...s.modalTitle,color:theme.dangerText}}>🆘 Confirmar SOS</div>
            <p style={{fontSize:15,color:theme.text,marginBottom:8,lineHeight:1.6}}>Isso vai alertar <strong>todos os administradores</strong> imediatamente com sua localização GPS.</p>
            <p style={{fontSize:13,color:'#e74c3c',marginBottom:24}}>Use apenas em caso de emergência real.</p>
            <div style={{display:'flex',gap:10}}>
              <button style={{...s.shareBtn,background:theme.bg,color:theme.textMuted,flex:1}} onClick={()=>setSosConfirm(false)}>Cancelar</button>
              <button style={{...s.shareBtn,background:theme.dangerText,flex:1}} onClick={acionarSOS}>🆘 Confirmar SOS</button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM SAIR */}
      <ExitConfirmModal/>
      <ConfirmDialogModal/>
      {annotatorTarget && (
        <ImageAnnotator src={annotatorTarget.src}
          onSave={blob=>{ annotatorTarget.aplicar(blob); setAnnotatorTarget(null) }}
          onCancel={()=>setAnnotatorTarget(null)}/>
      )}

      {/* CONFIRM FINALIZAR */}
      {finalizeConfirm&&(
        <div style={s.modalOverlay} onClick={()=>setFinalizeConfirm(null)}>
          <div style={{...s.modal,paddingBottom:base(32)}} onClick={e=>e.stopPropagation()}>
            <div style={s.modalTitle}>⚠️ Campos obrigatórios</div>
            <p style={{fontSize:14,color:theme.textMuted,marginBottom:8}}>Os seguintes campos estão incompletos:</p>
            <ul style={{paddingLeft:20,marginBottom:20}}>{finalizeConfirm.erros.map(e=><li key={e} style={{fontSize:14,color:theme.dangerText,marginBottom:4}}>{e}</li>)}</ul>
            <div style={{display:'flex',gap:10}}>
              <button style={{...s.shareBtn,background:theme.bg,color:theme.textMuted,flex:1}} onClick={()=>setFinalizeConfirm(null)}>Voltar</button>
              <button style={{...s.shareBtn,background:theme.warningText,flex:1}} onClick={executarFinalizacao}>Finalizar assim mesmo</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CÂMERA / GALERIA */}
      {fotoPickerOpen && (
        <div style={s.modalOverlay} onClick={()=>setFotoPickerOpen(null)}>
          <div style={{...s.modal,paddingBottom:base(32)}} onClick={e=>e.stopPropagation()}>
            <div style={{fontFamily:"'Poppins',sans-serif",fontSize:16,fontWeight:700,color:theme.text,marginBottom:20}}>{fotoPickerOpen.tipo==='evid'?`📎 Evidência — ${fotoPickerOpen.lbl}`:'📷 Adicionar foto'}</div>
            <div style={{display:'flex',flexDirection:'column',gap:10}}>
              <button style={{background:'#00A86B',color:'#fff',border:'none',borderRadius:20,padding:14,fontSize:15,fontFamily:"'Poppins',sans-serif",fontWeight:600,cursor:'pointer'}}
                onClick={()=>{
                  const id = fotoPickerOpen.tipo==='mapa' ? 'mapa-camera' : fotoPickerOpen.tipo==='evid' ? `evid-camera-${fotoPickerOpen.idx}` : `obs-camera-${fotoPickerOpen.idx}`
                  setFotoPickerOpen(null)
                  setTimeout(()=>document.getElementById(id)?.click(),150)
                }}>📸 Tirar foto com câmera</button>
              <button style={{background:'#2f6fed',color:'#fff',border:'none',borderRadius:20,padding:14,fontSize:15,fontFamily:"'Poppins',sans-serif",fontWeight:600,cursor:'pointer'}}
                onClick={()=>{
                  const id = fotoPickerOpen.tipo==='mapa' ? 'mapa-galeria' : fotoPickerOpen.tipo==='evid' ? `evid-galeria-${fotoPickerOpen.idx}` : `obs-galeria-${fotoPickerOpen.idx}`
                  setFotoPickerOpen(null)
                  setTimeout(()=>document.getElementById(id)?.click(),150)
                }}>🖼️ Escolher da galeria</button>
              {fotoPickerOpen.tipo==='evid'&&(
                <button style={{background:'#6b4fa0',color:'#fff',border:'none',borderRadius:20,padding:14,fontSize:15,fontFamily:"'Poppins',sans-serif",fontWeight:600,cursor:'pointer'}}
                  onClick={()=>{
                    const id = `evid-pdf-${fotoPickerOpen.idx}`
                    setFotoPickerOpen(null)
                    setTimeout(()=>document.getElementById(id)?.click(),150)
                  }}>📄 Anexar PDF</button>
              )}
              <button style={{background:theme.bg,color:theme.textMuted,border:'none',borderRadius:20,padding:12,fontSize:14,cursor:'pointer'}}
                onClick={()=>setFotoPickerOpen(null)}>Cancelar</button>
            </div>
          </div>
        </div>
      )}

      {toast&&<div style={s.toast}>{toast}</div>}
    </div>
  )
}

// Seta da direção do vento: aponta para onde ele SOPRA. Desenhada apontando pra baixo (vento
// que vem do Norte vai pro Sul) e girada pelos graus de onde ele vem.
function SetaVento({ graus, tam = 18, cor = '#2f6fed' }) {
  if (graus == null) return <span style={{display:'block',width:tam,height:tam}}/>
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" style={{display:'block',flexShrink:0,transform:`rotate(${graus}deg)`}}>
      <path d="M12 3v13" stroke={cor} strokeWidth="2.6" strokeLinecap="round"/>
      <path d="M6.5 13 12 21l5.5-8z" fill={cor}/>
    </svg>
  )
}

// Bússola da aba Direção: a seta atravessa do lado de onde o vento vem (bolinha) para o
// lado para onde ele vai (ponta). N em vermelho, como numa bússola de verdade.
function BussolaVento({ graus, tam = 112 }) {
  const { theme } = useTheme()
  const rotulo = (txt, x, y) => (
    <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize="12" fontWeight="700"
      fill={txt==='N'?'#e5484d':theme.textMuted} fontFamily="Poppins,sans-serif">{txt}</text>
  )
  return (
    <svg width={tam} height={tam} viewBox="0 0 120 120" style={{flexShrink:0}}>
      <circle cx="60" cy="60" r="57" fill={theme.card} stroke={theme.cardBorder} strokeWidth="1.5"/>
      <circle cx="60" cy="60" r="36" fill="none" stroke={theme.divider} strokeWidth="1.2" strokeDasharray="3 3"/>
      {rotulo('N',60,13)}{rotulo('L',107,60)}{rotulo('S',60,107)}{rotulo('O',13,60)}
      {graus!=null && (
        <g transform={`rotate(${graus} 60 60)`}>
          <circle cx="60" cy="29" r="4.5" fill="#2f6fed"/>
          <line x1="60" y1="29" x2="60" y2="80" stroke="#2f6fed" strokeWidth="4" strokeLinecap="round"/>
          <path d="M60 94 L50.5 78 L69.5 78 Z" fill="#2f6fed"/>
        </g>
      )}
    </svg>
  )
}

// Cor e ícone de cada categoria de despesa, do modelo da tela de notas (04/10/2026). As
// categorias antigas (Almoço, Gasolina) usam o visual da que as substituiu.
const ESTILO_CATEGORIA = {
  'Combustível': { cor:'#16A05D', fundo:'#E3F7EC', icone:'combustivel' },
  'Gasolina':    { cor:'#16A05D', fundo:'#E3F7EC', icone:'combustivel' },
  'Alimentação': { cor:'#F08A1C', fundo:'#FFF1E0', icone:'alimentacao' },
  'Almoço':      { cor:'#F08A1C', fundo:'#FFF1E0', icone:'alimentacao' },
  'Hotel':       { cor:'#2F7FEA', fundo:'#E8F1FE', icone:'hotel' },
  'Pedágio':     { cor:'#0E9C96', fundo:'#E0F5F3', icone:'pedagio' },
  'Manutenção':  { cor:'#9A4FDF', fundo:'#F3EAFD', icone:'manutencao' },
  'Peças':       { cor:'#4D5BD6', fundo:'#ECEEFC', icone:'pecas' },
  'Ferramentas': { cor:'#C7511F', fundo:'#FCEDE5', icone:'ferramentas' },
  'Outros':      { cor:'#6B7A8C', fundo:'#EEF1F4', icone:'outros' },
}
function estiloCategoria(nome) {
  return ESTILO_CATEGORIA[nome] || { cor:'#6B7A8C', fundo:'#EEF1F4', icone:'nota' }
}

// Ícone desenhado (não emoji) da categoria. `fundo` pinta os "furos" do desenho — a janela
// da bomba, o centro da engrenagem —, que precisam ter a cor do quadrado atrás.
function IconeCategoria({ nome, tam = 22, cor, fundo }) {
  const e = estiloCategoria(nome)
  const c = cor || e.cor, f = fundo || e.fundo
  const traco = { fill:'none', stroke:c, strokeWidth:2.2, strokeLinecap:'round', strokeLinejoin:'round' }
  const desenhos = {
    combustivel: <>
      <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2h5A2.5 2.5 0 0 1 14 4.5V21H4z" fill={c}/>
      <rect x="6.3" y="4.6" width="5.4" height="4.4" rx="1" fill={f}/>
      <path d="M2.5 21.2h13" {...traco}/>
      <path d="M14 11.5h1.6a1.9 1.9 0 0 1 1.9 1.9v3.4a1.6 1.6 0 0 0 3.2 0V8.6L17.8 5.6" {...traco}/>
    </>,
    alimentacao: <>
      <path d="M5 2.5v5.2a3 3 0 0 0 6 0V2.5M8 2.5v19" {...traco}/>
      <path d="M19.5 2.2c-2.7.6-4.6 3.5-4.6 7.3v4.3h2.6v7.7h2z" fill={c}/>
    </>,
    hotel: <>
      <path d="M2.8 5v15M21.2 13.5V20" {...traco}/>
      <rect x="2.8" y="12.6" width="18.4" height="4.6" rx="1" fill={c}/>
      <rect x="4.6" y="8.4" width="5.2" height="3.3" rx="1.6" fill={c}/>
      <path d="M11 8.4h6.4a3.8 3.8 0 0 1 3.8 3.8v.4H11z" fill={c}/>
    </>,
    pedagio: <>
      <path d="M8.5 3 4.5 21M15.5 3l4 18" {...traco}/>
      <path d="M12 4v2.6M12 10.4v3.2M12 17.4v3.2" {...traco}/>
    </>,
    manutencao: <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.4-3.4a6 6 0 0 1-7.6 7.6l-6.6 6.6a2.1 2.1 0 0 1-3-3l6.6-6.6a6 6 0 0 1 7.6-7.6z"
      fill={c} stroke={c} strokeWidth="1.2" strokeLinejoin="round"/>,
    pecas: <>
      {[0,45,90,135,180,225,270,315].map(a=><rect key={a} x="10.3" y="1.6" width="3.4" height="4.6" rx="1" fill={c} transform={`rotate(${a} 12 12)`}/>)}
      <circle cx="12" cy="12" r="6.6" fill={c}/>
      <circle cx="12" cy="12" r="2.6" fill={f}/>
    </>,
    ferramentas: <>
      <path d="M13.6 10.4 3.9 20.1" {...traco} strokeWidth="2.8"/>
      <path d="M9.9 7.1 14.1 2.9l6.9 6.9-4.2 4.2z" fill={c}/>
    </>,
    outros: <>
      <circle cx="5" cy="12" r="2.1" fill={c}/><circle cx="12" cy="12" r="2.1" fill={c}/><circle cx="19" cy="12" r="2.1" fill={c}/>
    </>,
    nota: <>
      <path d="M5.5 2.5h13v19l-3.2-2-3.3 2-3.3-2-3.2 2z" fill={c}/>
      <path d="M9 8h6M9 12h6" stroke={f} strokeWidth="1.8" strokeLinecap="round"/>
    </>,
  }
  return <svg width={tam} height={tam} viewBox="0 0 24 24" style={{display:'block',flexShrink:0}}>{desenhos[e.icone]}</svg>
}

// Componente para mostrar foto do Storage no PilotApp
// `fit="contain"` mostra a foto inteira (nota fiscal não pode ter o total cortado).
function StorageFotoSlot({ supabase, path, height=60, fit='cover' }) {
  const { theme } = useTheme()
  const [url, setUrl] = useState(null)
  useEffect(() => {
    if (!path) return
    urlAssinada(supabase, path).then(u => { if (u) setUrl(u) })
  }, [path, supabase])
  if (!url) return <div style={{fontSize:10,color:theme.textMuted,padding:8}}>⏳</div>
  return <img src={url} alt="foto" style={{width:'100%',height,objectFit:fit,borderRadius:8,display:'block'}} />
}

// Radar de chuva em tempo real (RainViewer, gratuito, sem chave de API) — mesma técnica
// dos outros mapas do app (MapaOperacoes, TrajetosKml etc): monta um HTML com Leaflet via
// CDN e renderiza num iframe sandboxed via Blob URL, em vez de empacotar leaflet como
// dependência npm (evita dor de cabeça com CSS/ícones do Leaflet no build do CRA). Tema
// claro nativo do Orofly (fundo branco, detalhe verde-água) — mapa base CartoDB Voyager
// (mais contraste de relevo/estradas que o Positron puro, mas ainda claro).
function RadarChuva({ lat, lng }) {
  const { theme } = useTheme()
  const [mapUrl, setMapUrl] = useState(null)
  const [frameTime, setFrameTime] = useState(null) // hora (ms) do frame de radar mais recente
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')
  const [agora, setAgora] = useState(Date.now())
  const urlRef = useRef(null)

  async function carregar() {
    if (!lat || !lng) return
    setCarregando(true)
    setErro('')
    try {
      const res = await fetch('https://api.rainviewer.com/public/weather-maps.json')
      if (!res.ok) throw new Error('falha ao consultar RainViewer')
      const data = await res.json()
      const frames = data?.radar?.past || []
      const ultimo = frames[frames.length - 1]
      if (!ultimo) throw new Error('sem frame de radar disponível agora')
      const tileUrl = `${data.host}${ultimo.path}/256/{z}/{x}/{y}/2/1_1.png`
      const html = `<!DOCTYPE html><html><head>
        <meta charset="utf-8"/>
        <meta name="viewport" content="width=device-width,initial-scale=1"/>
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
        <style>*{margin:0;padding:0;box-sizing:border-box}html,body,#map{width:100%;height:100%}</style>
      </head><body>
        <div id="map"></div>
        <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
        <script>
          var map = L.map('map',{zoomControl:true,maxZoom:18}).setView([${lat},${lng}],7);
          // Fundo do Esri (o mesmo servidor do satélite do painel), que não pede chave. Até a
          // 13.2 era o "voyager" da CARTO, que passou a exigir chave: em 03/12/2026 cada
          // quadradinho vinha escrito "API KEY REQUIRED" e o mapa sumia por baixo da chuva.
          L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',{attribution:'Tiles © Esri',maxZoom:18,maxNativeZoom:18}).addTo(map);
          // maxNativeZoom bem menor que maxZoom é de propósito: o servidor do RainViewer não
          // tem tiles de radar em zoom de cidade (ex: 14+) — sem isso o Leaflet tentava buscar
          // um tile que não existe e a tela quebrava com quadros cinza. Com maxNativeZoom:10,
          // o Leaflet para de pedir tile novo depois do zoom 10 e só re-escala visualmente o
          // último tile carregado, então o usuário ainda pode aproximar o mapa à vontade (o
          // radar fica com a mancha de chuva "esticada", mas sem quebrar a tela).
          L.tileLayer('${tileUrl}',{opacity:0.70,maxZoom:18,maxNativeZoom:10}).addTo(map);
          L.circleMarker([${lat},${lng}],{color:'#00A86B',fillColor:'#00A86B',fillOpacity:0.9,radius:7,weight:2}).addTo(map);
        </script>
      </body></html>`
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      const blob = new Blob([html], { type: 'text/html' })
      const url = URL.createObjectURL(blob)
      urlRef.current = url
      setMapUrl(url)
      setFrameTime(ultimo.time * 1000)
    } catch (e) {
      setErro('Não consegui carregar o radar agora.')
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => { carregar() }, [lat, lng]) // eslint-disable-line
  // Recalcula "há X min" a cada 30s sem precisar recarregar o radar inteiro.
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 30000); return () => clearInterval(t) }, [])
  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current) }, [])

  if (!lat || !lng) return null
  const minAtras = frameTime ? Math.max(0, Math.round((agora - frameTime) / 60000)) : null

  return (
    <div style={{background:theme.card,borderRadius:20,border:`1px solid ${theme.cardBorder}`,overflow:'hidden',boxShadow:'0 6px 20px rgba(11,18,16,0.05)'}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'12px 14px'}}>
        <div style={{fontSize:12,fontWeight:700,color:'#26362d'}}>🌧️ Radar de Chuva</div>
        <div style={{display:'flex',alignItems:'center',gap:8}}>
          <span style={{fontSize:10.5,color:theme.textFaint2}}>{carregando?'Atualizando...':minAtras!=null?`Atualizado: há ${minAtras} min`:''}</span>
          <button onClick={carregar} disabled={carregando} title="Atualizar radar"
            style={{background:theme.bg,border:'none',borderRadius:'50%',width:28,height:28,cursor:'pointer',color:'#00A86B',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
            <RefreshCw size={14} style={{transform:carregando?'rotate(180deg)':'none',transition:'transform .4s'}}/>
          </button>
        </div>
      </div>
      {erro ? (
        <div style={{padding:'30px 16px',textAlign:'center',fontSize:12,color:theme.dangerText}}>{erro}</div>
      ) : !mapUrl ? (
        <div style={{height:220,display:'flex',alignItems:'center',justifyContent:'center',color:theme.textFaint2,fontSize:12}}>Carregando radar...</div>
      ) : (
        <iframe src={mapUrl} style={{width:'100%',height:220,border:'none',display:'block'}} title="Radar de Chuva" sandbox="allow-scripts"/>
      )}
      <div style={{display:'flex',justifyContent:'center',gap:14,padding:'8px 10px',background:'#f9fbfa',fontSize:10,color:theme.textMuted,flexWrap:'wrap'}}>
        <span><span style={{color:'#3fae4a'}}>●</span> Fraca (Verde)</span>
        <span><span style={{color:'#e8d838'}}>●</span> Moderada (Amarelo)</span>
        <span><span style={{color:theme.warningText}}>●</span> Forte (Laranja)</span>
        <span><span style={{color:theme.dangerText}}>●</span> Intensa (Vermelho)</span>
      </div>
    </div>
  )
}

function ReportView({form,clienteVal,droneVal,kmlFiles=[],prodFmt}) {
  const { theme } = useTheme()
  const fmt=p=>{const d=form[p+'_data'],hh=form[p+'_hh'],mm=form[p+'_mm'];if(!d)return'—';return`${d.split('-').reverse().join('/')} ${hh||'00'}:${mm||'00'}`}
  const rows=[
    ['Cliente',clienteVal],['Fazenda',form.fazenda],['Área',form.area_ha?form.area_ha+' ha':null],
    ['Qtde de voos',form.qtd_voos&&parseInt(form.qtd_voos)>1?form.qtd_voos:null],
    ['Piloto',form.piloto_nome],['Drone',droneVal],
    ...form.produtos.filter(Boolean).map((p,i)=>['Produto '+(i+1),prodFmt?prodFmt(p):p]),
    ['Gota',form.tamanho_gota],['Velocidade',form.velocidade_drone],['Altura',form.altura?form.altura+' m':null],
    ['Início',fmt('dt_inicio')],['Fim',fmt('dt_fim')],
    ...(form.pausas||[]).map((p,i)=>['Pausa '+(i+1),p.motivo||'—']),
    ...COND_KEYS.map((k,i)=>[COND_LABELS[i]+' ini',form[k+'_i']]),
    ...COND_KEYS.map((k,i)=>[COND_LABELS[i]+' fim',form[k+'_f']]),
    ['Observação',form.obs1||form.obs2],
  ].filter(([,v])=>v)
  return <div>{rows.map(([l,v])=>(
    <div key={l} style={{display:'flex',justifyContent:'space-between',padding:'7px 0',borderBottom:`1px solid ${theme.divider}`,fontSize:13}}>
      <span style={{color:theme.textMuted,fontWeight:500,minWidth:110}}>{l}</span>
      <span style={{color:theme.text,textAlign:'right',flex:1,wordBreak:'break-word'}}>{v}</span>
    </div>
  ))}</div>
}

// Formata número sem forçar casas decimais fixas (20 fica "20", não "20,00"; 0.2 fica "0,2").
function fmtN(v) {
  const n = parseFloat(v)
  return isNaN(n) ? '—' : n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
}
// Hectares sempre com 2 casas fixas (8 -> "8,00"), diferente de fmtN (que varia).
function fmtHaTxt(v) {
  const n = parseFloat(v)
  return isNaN(n) ? '—' : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
// Vento/Temp/Delta T sempre com 1 casa fixa (6 -> "6,0"), diferente de fmtN (que varia).
function fmtDec1Txt(v) {
  const n = parseFloat(v)
  return isNaN(n) ? '—' : n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}
const linhaDiv16Txt = '┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄'

function buildTxt(form,clienteVal,droneVal,prodFmt,parcial=false,talhoesCatalogo=[]){
  const numBR = (n,dec=2) => n==null||isNaN(n) ? '—' : n.toLocaleString('pt-BR',{minimumFractionDigits:dec,maximumFractionDigits:dec})
  const fmtHora=p=>{const hh=form[p+'_hh'],mm=form[p+'_mm'];return (hh||mm)?`${hh||'00'}:${mm||'00'}`:'—'}
  const fmtDataCurta=p=>{const d=form[p+'_data'];if(!d)return'—';const partes=d.split('-');return partes.length===3?`${partes[2]}/${partes[1]}`:d}

  // O "Tot" da linha de áreas é o PERCORRIDO nesta rodada, não o escopo que o piloto pegou:
  // pegou 23,47 de saldo, percorreu 20 (5 de bordadura) → Tot 20 | Bord 5 | Aplic 15.
  const bordTotal = bordaduraAtual(form)
  const areaAplicada = areaLiquidaAtual(form)
  const areaTotal = areaFeitaAtual(form) > 0 ? areaFeitaAtual(form) : (parseFloat(form.area_ha)||0)
  const {feita:areaFeita,pct:pctFeito} = progressoParcial(form)
  const produtosStrings = form.produtos.filter(Boolean).map(prodFmt||(p=>p))
  const talhoes = (form.talhao||'').split(',').map(s=>s.trim()).filter(Boolean)

  // Por talhão vale a mesma regra da linha única: "Tot" é o PERCORRIDO naquele talhão, que é o
  // que o piloto digitou no Passo 5. Só quando ele não digitou (registro sem breakdown) o
  // tamanho cadastrado faz esse papel.
  const dadosPorTalhao = talhoes.map(nome => {
    const doCatalogo = talhoesCatalogo.find(t=>t.nome===nome)
    const cadastrado = doCatalogo ? parseFloat(doCatalogo.area_ha)||0 : null
    const bord = parseFloat(form.bordaduraPorTalhao?.[nome])||0
    const feitaN = parseFloat(form.area_feita_por_talhao?.[nome])||0
    const total = feitaN>0 ? +feitaN.toFixed(2) : cadastrado
    const aplicada = total!=null ? Math.max(0,+(total-bord).toFixed(2)) : null
    return { nome, total, cadastrado, bord, aplicada }
  })

  const blocos = []

  const dados = []
  dados.push(`*Cliente:* ${clienteVal||'—'}`)
  dados.push(`*Local:* ${form.id_fazenda?`[${form.id_fazenda}] `:''}${form.fazenda||'—'}`)
  if (talhoes.length) dados.push(`*Talhões:* ${talhoes.join(' | ')}`)
  dados.push(`*Período:* ${fmtDataCurta('dt_inicio')} (${fmtHora('dt_inicio')} às ${fmtHora('dt_fim')})`)
  dados.push(`*Piloto:* ${form.piloto_nome||'—'}`)
  if (droneVal) dados.push(`*Drone:* ${droneVal}`)
  blocos.push(dados.join('\n'))

  if (parcial) {
    const progressoLinhas = [`Feito até agora: ${numBR(areaFeita)} de ${numBR(areaAplicada)} ha (${pctFeito}%)`]
    if (talhoes.length > 1) {
      dadosPorTalhao.forEach(({nome,total})=>{
        const feitaN = Math.max(0,parseFloat(form.area_feita_por_talhao?.[nome])||0)
        progressoLinhas.push(total!=null ? `Tal. ${nome}: ${numBR(feitaN)} de ${numBR(total)} ha` : `Tal. ${nome}: ${numBR(feitaN)} ha`)
      })
    }
    progressoLinhas.push('Operação continua — este é um relatório parcial, não o voo finalizado.')
    blocos.push(`*Progresso*\n${progressoLinhas.join('\n')}`)
  } else {
    const area = []
    if (talhoes.length > 1) {
      dadosPorTalhao.forEach(({nome,total,bord,aplicada}, i) => {
        area.push(total!=null
          ? `Tal. ${nome}: Tot ${fmtHaTxt(total)} ha | Bord ${fmtHaTxt(bord)} | Aplic ${fmtHaTxt(aplicada)} ha`
          : `Tal. ${nome}: Bord ${fmtHaTxt(bord)}`)
        if (i<dadosPorTalhao.length-1) area.push('')
      })
    } else {
      area.push(`Tot ${fmtHaTxt(areaTotal)} ha | Bord ${fmtHaTxt(bordTotal)} | Aplic ${fmtHaTxt(areaAplicada)} ha`)
    }
    blocos.push(`*Áreas*\n${area.join('\n')}`)

    if (produtosStrings.length) {
      const produtosLinhas = []
      if (talhoes.length > 1) {
        dadosPorTalhao.forEach(({nome,aplicada}, i) => {
          produtosLinhas.push(`Tal. ${nome}:`)
          calcularGastoProdutos(produtosStrings, aplicada ?? 0).filter(g=>g.nome).forEach(g=>{
            const doseTxt = g.dose!=null ? formatarDose(g.dose) : '—'
            produtosLinhas.push(`${g.nome} ${doseTxt} ${g.unidade}/ha${g.total!=null?` (${formatarTotalProduto(g.total)} ${g.unidade})`:''}`)
          })
          if (i<dadosPorTalhao.length-1) produtosLinhas.push('')
        })
      } else {
        calcularGastoProdutos(produtosStrings, areaAplicada).filter(g=>g.nome).forEach(g=>{
          const doseTxt = g.dose!=null ? formatarDose(g.dose) : '—'
          produtosLinhas.push(`${g.nome} ${doseTxt} ${g.unidade}/ha${g.total!=null?` (${formatarTotalProduto(g.total)} ${g.unidade})`:''}`)
        })
      }
      if (produtosLinhas.length) blocos.push(`*Produtos*\n${produtosLinhas.join('\n')}`)
    }
  }

  const params = []
  if (form.vazao_i) {
    let l = `Vazão: ${fmtN(form.vazao_i)} L/ha`
    if (form.tamanho_gota) l += ` | Gota: ${form.tamanho_gota}${/^\d+([.,]\d+)?$/.test(String(form.tamanho_gota).trim())?' µm':''}`
    params.push(l)
  }
  const linha2 = []
  if (form.velocidade_drone) linha2.push(`Vel: ${fmtN(form.velocidade_drone)} km/h`)
  if (form.altura) linha2.push(`Alt: ${fmtN(form.altura)}m`)
  if (form.faixa_i) linha2.push(`Faixa: ${fmtN(form.faixa_i)}m`)
  if (linha2.length) params.push(linha2.join(' | '))
  if (params.length) blocos.push(`*Parâmetros*\n${params.join('\n')}`)

  const anyIni = ['vento','umidade','temperatura','delta_t'].some(k=>form[k+'_i'])
  if(anyIni){
    blocos.push(`*Clima (Início - Fim)*\nVento: ${fmtDec1Txt(form.vento_i)} - ${fmtDec1Txt(form.vento_f)} km/h | UR: ${fmtN(form.umidade_i)}% - ${fmtN(form.umidade_f)}%\nTemp: ${fmtDec1Txt(form.temperatura_i)}°C - ${fmtDec1Txt(form.temperatura_f)}°C | ΔT: ${fmtDec1Txt(form.delta_t_i)}°C - ${fmtDec1Txt(form.delta_t_f)}°C`)
  }

  blocos.push(`*Obs:* ${form.obs1 || 'Nenhuma'}`)

  if(form.gps_lat && form.gps_lng){
    blocos.push(`*Localização:*\n${form.gps_lat}, ${form.gps_lng}\nhttps://maps.google.com/?q=${form.gps_lat},${form.gps_lng}`)
  }

  return `🚁 *RELATÓRIO OROFLY*\n${linhaDiv16Txt}\n` + blocos.join(`\n${linhaDiv16Txt}\n`)
}

function Sec({title,icon,children}){return <div style={s.section}><div style={s.sectionHeader}>{icon} {title}</div>{children}</div>}

const s={
  wrap:{maxWidth:480,margin:'0 auto',minHeight:'100vh',display:'flex',flexDirection:'column',background:'#F4F7F5',fontFamily:"'Poppins',sans-serif"},
  // ── Header verde novo design ──
  header:{background:'#00A86B',padding:`${topo(14)} 18px 12px`},
  headerInner:{display:'flex',alignItems:'center',justifyContent:'space-between'},
  logo:{display:'flex',alignItems:'center',gap:8},
  logoTxt:{fontFamily:"'Poppins',sans-serif",fontSize:19,fontWeight:700,color:'#fff',letterSpacing:-0.5},
  dot:{color:'rgba(255,255,255,0.6)'},
  headerSub:{fontSize:11,color:'rgba(255,255,255,0.7)',marginTop:3},
  logoutBtn:{background:'rgba(255,255,255,0.15)',border:'none',color:'#fff',borderRadius:16,padding:'5px 10px',fontSize:12,cursor:'pointer'},
  switchBtn:{background:'#ffb020',border:'none',color:'#0b1210',borderRadius:16,padding:'5px 10px',fontSize:12,cursor:'pointer',fontWeight:600},
  // ── Steps bar ──
  stepsBar:{background:'#00A86B',padding:'6px 18px 14px',display:'flex',flexDirection:'column',alignItems:'center',gap:4},
  stepsRow:{display:'flex',alignItems:'center',gap:0},
  stepCircle:{width:26,height:26,borderRadius:'50%',display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:700},
  stepDone:{background:'#fff',color:'#00A86B'},
  stepActive:{background:'#fff',color:'#00A86B',boxShadow:'0 0 0 3px rgba(255,255,255,0.35)'},
  stepNext:{background:'rgba(255,255,255,0.2)',color:'rgba(255,255,255,0.7)'},
  stepLine:{width:30,height:2,background:'rgba(255,255,255,0.3)'},
  stepLineDone:{width:30,height:2,background:'#fff'},
  stepLabel:{fontSize:10,color:'rgba(255,255,255,0.8)',letterSpacing:0.3},
  // ── Status / op bar ──
  statusBar:{background:'#00A86B',padding:'6px 18px',display:'flex',alignItems:'center',justifyContent:'space-between',fontSize:12,color:'rgba(255,255,255,0.85)'},
  statusDot:{display:'inline-block',width:7,height:7,background:'#ffb020',borderRadius:'50%',marginRight:5},
  opBar:{display:'flex',gap:8,padding:'10px 16px',background:'#fff',borderBottom:'1px solid #e8f0ec'},
  opBtn:{flex:1,padding:'10px 4px',border:'none',borderRadius:12,fontFamily:"'Poppins',sans-serif",fontSize:12,fontWeight:600,cursor:'pointer',color:'#fff'},
  // ── Body e cards ──
  body:{padding:14,flex:1,display:'flex',flexDirection:'column',gap:10,paddingBottom:base(80)},
  section:{background:'#fff',borderRadius:14,border:`0.5px solid ${'#dcebe3'}`,overflow:'hidden',boxShadow:'0 1px 3px rgba(0,0,0,0.04)'},
  sectionHeader:{background:'#f2f9f5',padding:'9px 14px',fontFamily:"'Poppins',sans-serif",fontSize:10,fontWeight:600,letterSpacing:1,textTransform:'uppercase',color:'#00A86B',borderBottom:`0.5px solid ${'#dcebe3'}`},
  field:{padding:'11px 14px',borderBottom:'0.5px solid #f0f5f2'},
  label:{fontSize:10,fontWeight:600,color:'#7ba38f',letterSpacing:.5,marginBottom:4,fontFamily:"'Poppins',sans-serif",textTransform:'uppercase'},
  input:{width:'100%',border:'none',outline:'none',fontFamily:"'Poppins',sans-serif",fontSize:14,color:'#0b1210',background:'transparent'},
  textarea:{width:'100%',border:'none',outline:'none',fontFamily:"'Poppins',sans-serif",fontSize:14,color:'#0b1210',background:'transparent',resize:'none'},
  select:{width:'100%',border:'none',outline:'none',fontFamily:"'Poppins',sans-serif",fontSize:14,color:'#0b1210',background:'transparent',appearance:'none',cursor:'pointer'},
  dtRow:{display:'flex',alignItems:'center',gap:6},
  dateInput:{flex:1,border:'none',outline:'none',fontFamily:"'Poppins',sans-serif",fontSize:14,color:'#0b1210',background:'transparent',appearance:'none'},
  timeSelects:{display:'flex',alignItems:'center',gap:2},
  timeSelect:{background:'#f2f9f5',border:`1px solid ${'#d7e6dc'}`,borderRadius:7,color:'#0b1210',fontSize:14,padding:'3px 4px',width:48,textAlign:'center',appearance:'none',cursor:'pointer',outline:'none'},
  timeSep:{fontSize:16,fontWeight:600,color:'#5c7568'},
  nowBtn:{background:'#f2f9f5',border:`1px solid ${'#d7e6dc'}`,color:'#00A86B',borderRadius:16,padding:'4px 10px',fontSize:12,fontWeight:500,cursor:'pointer',whiteSpace:'nowrap',flexShrink:0},
  gpsRow:{display:'flex',alignItems:'center',gap:8},
  gpsBtn:{background:'#00A86B',color:'#fff',border:'none',borderRadius:8,padding:'6px 12px',fontSize:12,fontWeight:500,cursor:'pointer',whiteSpace:'nowrap',flexShrink:0},
  mapsLink:{display:'flex',alignItems:'center',gap:4,fontSize:12,color:'#00A86B',textDecoration:'none',marginTop:6},
  tabs:{display:'flex',borderBottom:`0.5px solid ${'#dcebe3'}`},
  tab:{flex:1,padding:9,fontSize:12,fontWeight:600,textAlign:'center',cursor:'pointer',color:'#7ba38f',borderBottom:'2px solid transparent',fontFamily:"'Poppins',sans-serif",letterSpacing:.5},
  tabActive:{color:'#00A86B',borderBottomColor:'#00A86B'},
  prodInput:{background:'#F4F7F5',border:`1px solid ${'#dcebe3'}`,borderRadius:10,padding:'8px 10px',fontSize:14,fontFamily:"'Poppins',sans-serif",color:'#0b1210',outline:'none'},
  remBtn:{background:'none',border:'none',color:'#e5484d',fontSize:20,cursor:'pointer',flexShrink:0},
  addBtn:{background:'#f2f9f5',border:'1px dashed #c3e0d0',color:'#00A86B',borderRadius:10,padding:'10px 12px',fontSize:13,fontWeight:500,cursor:'pointer',width:'100%',display:'flex',alignItems:'center',justifyContent:'center'},
  obsFotos:{display:'flex',gap:8,padding:'0 14px 14px'},
  fotoSlot:{flex:1,border:`1.5px dashed ${'#d7e6dc'}`,borderRadius:12,padding:'10px 4px',textAlign:'center',cursor:'pointer',minHeight:66,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',overflow:'hidden',background:'#f8fbf9'},
  fotoSlotImg:{width:'100%',height:56,objectFit:'cover',borderRadius:8},
  photoArea:{margin:'0 14px 14px',border:`1.5px dashed ${'#d7e6dc'}`,borderRadius:12,padding:18,textAlign:'center',cursor:'pointer',display:'block',background:'#f8fbf9'},
  kmlItem:{display:'flex',alignItems:'center',gap:8,background:'#F4F7F5',borderRadius:10,padding:'8px 14px',margin:'4px 14px 0',border:`0.5px solid ${'#dcebe3'}`},
  kmlAdd:{margin:'8px 14px 14px',border:`1.5px dashed ${'#d7e6dc'}`,borderRadius:12,padding:13,textAlign:'center',cursor:'pointer',display:'block'},
  footer:{padding:'0 14px 16px',display:'flex',flexDirection:'column',gap:10},
  btnPrimary:{background:'#00A86B',color:'#fff',border:'none',borderRadius:14,padding:16,fontFamily:"'Poppins',sans-serif",fontSize:15,fontWeight:600,cursor:'pointer',position:'relative',overflow:'hidden'},
  btnAccent:{position:'absolute',bottom:0,left:0,right:0,height:3,background:'#ffb020'},
  btnSecondary:{background:'transparent',color:'#00A86B',border:'1.5px solid #00A86B',borderRadius:14,padding:13,fontSize:14,fontWeight:500,cursor:'pointer'},
  // ── Timer circular ──
  timerWrap:{display:'flex',flexDirection:'column',alignItems:'center',padding:'16px 0 10px'},
  // ── Bottom nav ──
  bottomNav:{position:'fixed',bottom:0,left:'50%',transform:'translateX(-50%)',width:'100%',maxWidth:480,background:'#fff',borderTop:`0.5px solid ${'#dcebe3'}`,display:'flex',zIndex:50,paddingBottom:'env(safe-area-inset-bottom,0px)'},
  navItem:{flex:1,display:'flex',flexDirection:'column',alignItems:'center',padding:'8px 4px 10px',gap:2,cursor:'pointer',border:'none',background:'none'},
  navIcon:{fontSize:20,color:'#b0c4b8'},
  navIconActive:{fontSize:20,color:'#00A86B'},
  navLabel:{fontSize:9,color:'#b0c4b8',fontWeight:500,fontFamily:"'Poppins',sans-serif"},
  navLabelActive:{fontSize:9,color:'#00A86B',fontWeight:700,fontFamily:"'Poppins',sans-serif"},
  // ── Modals ──
  modalOverlay:{position:'fixed',inset:0,background:'rgba(0,0,0,.55)',zIndex:100,display:'flex',alignItems:'flex-end',justifyContent:'center'},
  modal:{background:'#fff',borderRadius:'20px 20px 0 0',padding:`24px 20px ${base(32)}`,width:'100%',maxWidth:480,maxHeight:'85vh',overflowY:'auto'},
  modalTitle:{fontFamily:"'Poppins',sans-serif",fontSize:18,fontWeight:700,color:'#0b1210',marginBottom:16,display:'flex',justifyContent:'space-between',alignItems:'center'},
  modalClose:{background:'none',border:'none',fontSize:22,cursor:'pointer',color:'#5c7568'},
  shareBtn:{color:'#fff',border:'none',borderRadius:14,padding:14,fontFamily:"'Poppins',sans-serif",fontSize:14,fontWeight:600,cursor:'pointer',width:'100%'},
  toast:{position:'fixed',bottom:base(80),left:'50%',transform:'translateX(-50%)',background:'#0b1210',color:'#fff',padding:'12px 24px',borderRadius:100,fontSize:13,fontWeight:500,zIndex:200,whiteSpace:'nowrap',borderBottom:'3px solid #ffb020'},
}
