// Novidades por versão — o que alimenta a tela Desenvolvedor → Novidades.
//
// Como adicionar: crie um objeto novo no TOPO da lista (a tela mostra na ordem daqui,
// da mais recente pra mais antiga) e suba o APP_VERSION em src/lib/version.js junto.
// A tela marca como "atual" a versão que bate com o APP_VERSION, então as duas coisas
// precisam andar juntas — se divergirem, nenhuma entrada aparece como atual.
//
// `tipo` decide a cor da tag: 'novo' (verde), 'melhoria' (azul), 'correcao' (âmbar).
// `ir` (opcional) é a aba do painel aonde a novidade leva — vira o botão "Abrir" na tela;
// `ancora`, o id do bloco dentro da aba, quando a função fica no meio dela; `subaba`, a
// sub-aba de Fazendas & Clientes (ex.: 'apontamento'), quando `ir` é 'fazendas'.

export const NOVIDADES = [
  {
    versao: '13.9',
    data: '2026-12-18',
    itens: [
      { tipo: 'correcao', titulo: 'Formulário Nardini: o total da Diferença é a soma da coluna', ir: 'relatorios',
        texto: 'O total da coluna Diferença, e a Diferença de área do resumo, eram calculados como área menos aplicada. Quando um talhão tinha mais área aplicada que o próprio tamanho, como o mesmo talhão lançado em dois voos, o excesso descontava a diferença dos outros talhões e o total não batia com a coluna. Agora o total é a soma da coluna: a área não aplicada de cada talhão. Avisado pelo Rodolfo.' },
    ],
  },
  {
    versao: '13.8',
    data: '2026-12-18',
    itens: [
      { tipo: 'correcao', titulo: 'Formulário Nardini com vários voos: área e bordadura de cada talhão', ir: 'relatorios',
        texto: 'Ao juntar voos, se um deles tinha vários talhões sem a área de cada um, a folha repartia o total entre todos os talhões pelo tamanho: talhão com mais área aplicada que o próprio tamanho e bordadura em talhão que não teve. Agora a folha juntada é a soma, talhão a talhão, dos formulários de cada voo. Com mais de 12 talhões, a bordadura fica só na coluna Diferença e não se repete nas observações. E a janela avisa quando um talhão soma mais que a própria área nos voos marcados, sinal de voo repetido. Pedido do Rodolfo.' },
    ],
  },
  {
    versao: '13.7',
    data: '2026-12-18',
    itens: [
      { tipo: 'novo', titulo: 'Vários voos num Formulário Nardini só', ir: 'relatorios',
        texto: 'O Formulário Nardini agora junta voos de talhões diferentes da mesma fazenda numa folha só. Ao gerar, aparecem os outros voos da fazenda até 7 dias antes ou depois: você marca os que entram (há atalho para todos do dia e para os do mesmo piloto) e sai um formulário com os talhões de todos, em ordem. Voos de dias diferentes saem com a data "16/12 a 17/12/2026", e a OS e as observações vêm de todos os voos. Se os voos marcados usaram produtos diferentes, cada produto sai com a quantidade do voo em que foi usado. Pedido do Rodolfo.' },
    ],
  },
  {
    versao: '13.6',
    data: '2026-12-18',
    itens: [
      { tipo: 'correcao', titulo: 'Talhão novo sumia depois do + Add', ir: 'fazendas', subaba: 'fazendas',
        texto: 'Desde a tarde de 17/12 o cadastro passou de 1000 talhões, e o banco entrega no máximo 1000 por vez: os últimos da ordem alfabética não chegavam a nenhuma tela. O + Add gravava o talhão, mas ele não aparecia na fazenda nem na lista do piloto, e as contagens e áreas das fazendas ficavam menores. Agora as listas vêm em partes, até o fim. O mesmo limite cortava o Log de Atividades (parava em 1000 ações) e o resumo de uso do Início em trimestre e ano; e os relatórios de voo, que bateriam nele em alguns meses, já ficam livres. No app do piloto, a partir da atualização 13.6 na loja. Avisado pelo Rodolfo.' },
    ],
  },
  {
    versao: '13.5',
    data: '2026-12-16',
    itens: [
      { tipo: 'novo', titulo: 'WhatsApp no Editar e no celular', ir: 'relatorios',
        texto: 'O texto do WhatsApp do relatório agora sai também pelo painel no celular: botão 📲 WhatsApp no cartão do relatório e na tela Editar — este já com o que foi mudado, mesmo antes de salvar (mudou o horário, manda de novo). Antes só existia no menu ⋯ da tabela, no computador. No iPhone vai só o texto, porque lá o WhatsApp não aceita texto e foto juntos; o mapa sai pelo Baixar da tela Editar. Pedido do Rodolfo.' },
    ],
  },
  {
    versao: '13.4',
    data: '2026-12-05',
    itens: [
      { tipo: 'correcao', titulo: 'iPhone: topo e rodapé da tela',
        texto: 'No app do iPhone, o topo das telas ficava escondido atrás da hora e da bateria — no painel, a barra com o menu e os botões; no app do piloto, o cabeçalho verde. Agora as telas descontam a barra de status em cima, o traço de início embaixo e o recorte da câmera com o celular deitado, e a hora fica sempre legível, em branco ou preto conforme a cor da tela. Vale a partir da próxima atualização do app na App Store. Avisado pelo Rodolfo.' },
      { tipo: 'correcao', titulo: 'Cabeçalho verde do app do piloto',
        texto: 'No app do piloto, o logo e os botões do cabeçalho verde (Novo voo, Relatórios, Tempo, Notas, Agenda e as outras telas) e as barras do editor de foto estavam colados na borda, sem a folga prevista: um erro na conta do espaçamento fazia o navegador ignorá-la desde julho. Agora têm o respiro certo. No navegador vale na hora; no app instalado, a partir da 13.4.' },
    ],
  },
  {
    versao: '13.3',
    data: '2026-12-03',
    itens: [
      { tipo: 'correcao', titulo: 'Mapa do Radar de Chuva',
        texto: 'Na tela Tempo do app do piloto, o mapa por baixo do Radar de Chuva tinha sumido: no lugar das cidades e estradas apareciam quadradinhos escritos "API KEY REQUIRED". O serviço de mapas usado ali (CARTO) passou a exigir chave paga; trocamos pelo do Esri, o mesmo do satélite do painel, que é gratuito. Pelo navegador vale na hora; no app instalado, a partir da 13.3.' },
    ],
  },
  {
    versao: '13.2',
    data: '2026-12-01',
    itens: [
      { tipo: 'novo', titulo: 'Somar os dias no Formulário Nardini', ir: 'relatorios',
        texto: 'Talhão feito em mais de um dia: o Formulário Nardini passou a perguntar, como o PDF Cliente e o Word, se é só aquele dia ou a soma. E agora acha também os voos que não foram ligados pelo "Continuar hoje" (mesma fazenda, talhão em comum, até 7 dias): você marca quais entram e as áreas somam talhão a talhão, do início do primeiro voo ao fim do último. Pedido do Rodolfo.' },
      { tipo: 'novo', titulo: 'Editar talhão por talhão', ir: 'relatorios',
        texto: 'No Editar do relatório entrou a tabela de talhões: para cada um, o feito, a bordadura, a área não aplicada com o motivo e se foi concluído, com a área aplicada já calculada. Dá pra adicionar e tirar talhão. A Área FEITA e a Bordadura do relatório passam a ser a soma da tabela, e o status ganhou a opção Finalizado Parcial. Pedido do Rodolfo.' },
      { tipo: 'novo', titulo: 'Devolver o relatório pro piloto corrigir', ir: 'relatorios',
        texto: 'No ⋯ do relatório (no celular, no card aberto): "Liberar para o piloto corrigir". O voo aparece em "Voos abertos" no app do piloto, que confere os passos, corrige e finaliza de novo — a data e o horário do voo continuam os mesmos. Na lista aparece "com o piloto" até ele fechar o voo. Precisa do app 13.2. Pedido do Rodolfo.' },
    ],
  },
  {
    versao: '13.1',
    data: '2026-11-16',
    itens: [
      { tipo: 'novo', titulo: 'OS da fazenda', ir: 'fazendas', subaba: 'fazendas',
        texto: 'No cadastro da fazenda entrou o campo "OS da fazenda": o número da ordem de serviço do cliente (na Nardini, a OS da listagem de ordens de serviço, ex.: 19399 — pode ter mais de uma, como "19399 / 19400"). Cada voo guarda a OS que a fazenda tiver quando ele é feito, então a OS seguinte não muda os relatórios antigos; o admin pode corrigir no Editar relatório. Ela sai no "Nº da O.S. e Operação" do Formulário Nardini, no "O.S." do Apontamento diário e como campo do Apontamento (Beta). Sem OS cadastrada, esses campos continuam em branco.' },
      { tipo: 'correcao', titulo: 'Fotos e mapas corrompidos no relatório',
        texto: 'Desde a 12.8 (11/11), as fotos de observação e o mapa que passavam pela memória do aparelho antes de subir chegavam estragados ao servidor: no painel apareciam quebradas e, baixadas, davam "formato não suportado". O mesmo valia para a foto da nota de despesa e a do incidente enviadas pela fila. Corrigido; as fotos tiradas daqui pra frente sobem inteiras. As que subiram estragadas nesse período precisam ser enviadas de novo pelo piloto ou trocadas no Editar relatório.' },
    ],
  },
  {
    versao: '13.0',
    data: '2026-11-15',
    itens: [
      { tipo: 'novo', titulo: 'Apontamento personalizado (Beta)', ir: 'fazendas', subaba: 'apontamento_beta',
        texto: 'Em Fazendas & Clientes > Apontamento (Beta): monte o seu apontamento arrastando os campos para o Cabeçalho, a Matriz (uma linha por fazenda, talhão, voo, dia ou piloto) ou o Rodapé. Tem os campos do banco (áreas, diferença e motivo, talhões, códigos, pilotos, drones, horários, OS, produtos com dose e com quantidade, vazão) e o "Inserir campo novo", que cria um campo com nome e valor fixo (ex.: OS-ANATEL) no lugar escolhido. No cabeçalho e no rodapé, os campos valem pro período inteiro. Cada campo pode ser renomeado e reordenado, o modelo fica salvo e sai em texto (copiar ou WhatsApp) e em Excel. No celular, toque no campo pra escolher onde ele entra, ou segure e arraste. O modelo Padrão é igual ao Apontamento diário, que continua como estava.' },
      { tipo: 'melhoria', titulo: 'Apontamento diário de mais de um dia', ir: 'fazendas', subaba: 'apontamento',
        texto: 'Em Fazendas & Clientes > Apontamento diário entrou o campo "Até". Igual ao dia, é o apontamento de sempre; mudando, soma todos os dias do período: cada fazenda junta os talhões e as áreas dos dias, e no fim sai o rendimento de cada dia e o total do período, também no texto pra mandar à usina. Serve pra frente que começou num dia e teve parte dos relatórios com a data do outro. Pedido do Rodolfo.' },
      { tipo: 'melhoria', titulo: 'Formulário Nardini com muitos talhões', ir: 'relatorios',
        texto: 'Com mais de 12 talhões, a tabela de talhões do Formulário Nardini sai em blocos lado a lado (Talhão, Área, Aplicada e Diferença) e o total fica logo embaixo, então tudo cabe numa folha, com produtos, observações e assinatura. Antes, a partir de uns 30 talhões, a assinatura saía da página. Acima de uns 50, a lista completa vai pra uma 2ª página e a 1ª mostra o total. A observação de cada talhão passa pro quadro de Observações. Pedido do Rodolfo.' },
    ],
  },
  {
    versao: '12.9',
    data: '2026-11-14',
    itens: [
      { tipo: 'melhoria', titulo: 'WhatsApp: relatório com vários talhões mais curto e com o total aplicado',
        texto: 'Com mais de um talhão, o relatório do WhatsApp traz o "Total aplicado" logo no topo, as áreas compactas (três talhões por linha; só quem tem bordadura ou área não aplicada aparece com Tot, Bord e Aplic) e cada produto uma vez só, com a quantidade para a área toda. O da Nardini, com 28 talhões, caiu de mais de 200 linhas pra umas 30. Pedido do Rodolfo.' },
      { tipo: 'novo', titulo: 'App: checklist de saída e abastecimento do veículo',
        texto: 'Na tela inicial do app, o botão Veículo abre o checklist de saída (o veículo e o kit da operação: drones, baterias, gerador, EPI e documentos) e o registro de abastecimento. Item crítico com problema bloqueia o veículo até o gestor liberar em Gestão > Frota. O supervisor também passou a ver a Frota.' },
      { tipo: 'novo', titulo: 'Frota', ir: 'frota',
        texto: 'Em Gestão > Frota: os veículos, geradores e baterias que levam o drone até a fazenda. Painel com custo da frota no mês (combustível, manutenção, IPVA/seguro/licenciamento e depreciação), custo por km e alertas; cadastro completo (tipo, horímetro do gerador, consumo esperado, base, documentos e vencimentos); abastecimentos com consumo real (km/L ou L/h); planos de manutenção por km, horas ou meses com aviso de próxima e vencida; viagens por cliente, fazenda e OS com custo estimado; checklist de saída (veículo + kit da operação) em que item crítico reprovado bloqueia o veículo até a liberação; baterias com ciclos e garantia; CNH dos motoristas; Excel do mês.' },
      { tipo: 'novo', titulo: 'Gestão financeira (Beta)', ir: 'financeiro',
        texto: 'Em Administrativo & Financeiro > Gestão financeira (Beta), só para admin: lançamentos a pagar e a receber (previsto, realizado e vencido, com importação por planilha e exportação em Excel), dashboard com saldo em caixa, fluxo de caixa e próximos vencimentos, DRE por competência ou caixa (clicando na linha aparecem os lançamentos), orçamento mensal com orçado × realizado e cascata do EBITDA, e o simulador de preço por hectare (frota, baterias, gerador, caminhonetes, equipe, administrativo, impostos, margem e risco), que gera a proposta em PDF e vira conta a receber. O botão "Trazer do Orofly" cria as contas a receber pelos hectares voados × preço do cliente e as despesas pelas notas dos pilotos, sem duplicar.' },
      { tipo: 'melhoria', titulo: 'Ficha de clima: uma ficha por dia quando o voo vira a noite', ir: 'monitclima',
        texto: 'Voo que começou num dia e terminou no outro (ex.: das 17h do dia 6 às 11h do dia 7) saía num cabeçalho só, com a data do primeiro dia e as baterias dos dois dias misturadas. Agora o PDF e o Excel separam por dia: cada data vira uma ficha com o próprio cabeçalho e a numeração dos voos recomeça. Com a área ou o volume da planilha do drone, cada dia leva a soma das baterias dele. Se a "Data na ficha" for preenchida, vale ela e a ficha não se divide. Pedido do Rodolfo.' },
      { tipo: 'melhoria', titulo: 'Ficha de clima: data e piloto editáveis', ir: 'monitclima',
        texto: 'Na ficha de um voo, em Monitoramento Climático > Editar, entraram os campos "Data na ficha" e "Piloto na ficha". Em branco, saem a data e o piloto do voo; preenchidos, é o que sai no PDF e no Excel. Pedido do Rodolfo.' },
      { tipo: 'melhoria', titulo: 'Formulário Nardini com o código de prestador', ir: 'relatorios',
        texto: 'O quadro de Observações do Formulário Nardini sai sempre com "Rural - 33" (o código da Orofly na Usina) na primeira linha. Pedido do Rodolfo.' },
    ],
  },
  {
    versao: '12.8',
    data: '2026-11-10',
    itens: [
      { tipo: 'correcao', titulo: 'iPhone: fotos não chegavam pelo site',
        texto: 'No Safari do iPhone, a foto guardada no aparelho antes do envio voltava vazia, e o servidor recusava: o voo chegava, mas o mapa e as fotos não. Agora o app guarda a foto de outro jeito, que funciona em qualquer navegador. Vale também para as fotos das notas de despesa e dos incidentes.' },
      { tipo: 'novo', titulo: 'Um relatório por dia no talhão feito em vários dias', ir: 'relatorios',
        texto: 'No app, o Finalizado Parcial ganhou o botão "Continuar hoje": ele abre o voo do dia, já preenchido com o cliente, a fazenda, o talhão com o que falta, os produtos e o drone, e o parcial anterior fica como o relatório do dia em que foi feito. Antes, retomar somava tudo no mesmo relatório e o do segundo dia saía com o talhão inteiro. No painel, o relatório mostra "dia 1 de 2" e o PDF Cliente e o Word perguntam se é só aquele dia ou o talhão completo, com os dias somados. Pedido do Rodolfo: a Bracell quer a produção por dia.' },
    ],
  },
  {
    versao: '12.7',
    data: '2026-11-04',
    itens: [
      { tipo: 'melhoria', titulo: 'Relatórios: hectares aplicados na lista e busca por hectare', ir: 'relatorios',
        texto: 'A lista de Relatórios ganhou a coluna "ha aplicado" (a área aplicada sem a bordadura; quando tem bordadura, aparece embaixo quanto foi voado e quanto foi bordadura), o total de hectares dos relatórios filtrados no topo e um campo pra buscar pelo hectare: digitando o número do extrato do cliente (ex.: 12,94), aparece o voo. Pedido do Rodolfo, pra conferir o extrato da Usina Nardini, que não traz fazenda nem talhão.' },
    ],
  },
  {
    versao: '12.6',
    data: '2026-10-31',
    itens: [
      { tipo: 'melhoria', titulo: 'Ficha de clima: você escolhe de onde vêm a área e o volume', ir: 'monitclima',
        texto: 'Na hora de emitir o PDF ou o Excel do Monitoramento Climático, a área aplicada e o volume consumido do cabeçalho podem vir do que foi digitado na ficha (o padrão), do relatório do voo, da planilha do drone importada ou sair em branco. A lista mostra o valor de cada fonte, com a escolhida em negrito. Nenhum dos dois é obrigatório. Pedido do Rodolfo.' },
      { tipo: 'correcao', titulo: 'Preenchimento do relatório no celular',
        texto: 'No celular não dá pra passar o mouse: agora o card aberto do relatório mostra o percentual e o que falta preencher.' },
    ],
  },
  {
    versao: '12.5',
    data: '2026-10-29',
    itens: [
      { tipo: 'melhoria', titulo: 'Peso de cada item na nota de preenchimento', ir: 'configuracoes',
        texto: 'Em Configurações do Sistema, o bloco Nota de Preenchimento dos Relatórios define quanto vale cada item (início do voo, talhão e área, produtos, clima, fotos, mapa...). Peso 0 tira o item da nota. Vale para a pílula de % em Relatórios e a coluna Preenchimento do Uso do App.' },
      { tipo: 'novo', titulo: 'Relatórios: nível de preenchimento e rascunhos à parte', ir: 'relatorios',
        texto: 'Cada relatório mostra quanto está preenchido (início do voo, talhão e área, produtos, clima inicial e final, fotos do início e do fim, mapa, clima durante o voo e encerramento). Passando o mouse aparece o que falta. Rascunho (voo nunca iniciado) saiu da lista e fica no botão Rascunhos; o filtro de status ganhou Finalizado Parcial e Incompletos (abaixo de 80%). No Uso do App entrou a média de preenchimento de cada piloto.' },
      { tipo: 'melhoria', titulo: 'Novidades com atalho pra função',
        texto: 'Novidade que tem lugar no painel ganhou o botão "Abrir", que leva direto pra tela dela.' },
      { tipo: 'novo', titulo: 'Dashboard: Uso do App por piloto', ir: 'dashboard', ancora: 'uso-do-app',
        texto: 'Ranking de quem usa o app de verdade: interações (ações no app, notas lançadas e fotos), voos registrados ao vivo (abertos no app durante o trabalho) e voos com clima automático. O usuário admin e contas de teste ficam de fora.' },
    ],
  },
  {
    versao: '12.4',
    data: '2026-10-28',
    itens: [
      { tipo: 'melhoria', titulo: 'Voo lancado depois: ficha de clima pela planilha do drone', ir: 'monitclima',
        texto: 'A leitura de clima automatica so acontece com o voo aberto no app (do Iniciar ao Finalizar). Voo iniciado e finalizado em minutos, depois do trabalho, agora avisa isso no resumo, e a planilha do drone importada na ficha pega as baterias do dia inteiro, com o clima pelo GPS. O selo de clima da lista abre a ficha de qualquer voo.' },
      { tipo: 'melhoria', titulo: 'Ficha de clima: cabecalho igual ao relatorio do voo', ir: 'monitclima',
        texto: 'A planilha do drone so preenche as colunas de cada bateria. A area aplicada do cabecalho sai do relatorio do voo (o que o piloto lancou) e o volume consumido fica em branco pra equipe preencher na ficha quando precisar, sem conta automatica: a soma do drone e a vazao x area as vezes nao batiam com o que a equipe reporta. Pedido do Rodolfo.' },
    ],
  },
  {
    versao: '12.3',
    data: '2026-10-23',
    itens: [
      { tipo: 'novo', titulo: 'Clonar fazenda', ir: 'fazendas',
        texto: 'Gestao > Fazendas: o botao de clonar cria outra fazenda igual (talhoes, mapa, documentos e padroes) com outro nome ou cliente, pra lancar com outra operacao. O progresso da nova comeca do zero e a original nao muda. Pedido do Rodolfo.' },
      { tipo: 'novo', titulo: 'Documentos da fazenda pra fiscalizacao', ir: 'fazendas',
        texto: 'No cadastro da fazenda, igual ao mapa, da pra subir documentos (solicitacao de voo, do piloto, da aeronave). O piloto ve no app, na tela do Mapa, e eles ficam guardados no celular pra abrir sem sinal; da pra compartilhar com o fiscal. Pedido do Rodolfo.' },
    ],
  },
  {
    versao: '12.2',
    data: '2026-10-22',
    itens: [
      { tipo: 'novo', titulo: 'Kestrel na ficha de clima', ir: 'monitclima',
        texto: 'Em Monitoramento Climatico > Editar ficha do voo, "Importar Kestrel" le o CSV da sessao exportado pelo app Kestrel LiNK: cada bateria (ou leitura) fica com a media de temperatura, umidade e vento que a Kestrel mediu no horario dela. "Tirar Kestrel" volta ao clima de antes.' },
    ],
  },
  {
    versao: '12.1',
    data: '2026-10-22',
    itens: [
      { tipo: 'correcao', titulo: 'Ficha de clima: area do cabecalho igual a do drone', ir: 'monitclima',
        texto: 'Com a planilha do drone, a area total soma o numero que veio da planilha, sem arredondar bateria por bateria (dava 42,45 onde o drone diz 42,43).' },
    ],
  },
  {
    versao: '12.0',
    data: '2026-10-22',
    itens: [
      { tipo: 'melhoria', titulo: 'App do piloto: so o drone dele',
        texto: 'Piloto com drone atribuido no Inventario ve so o drone dele, ja marcado, e "Outro drone" pra digitar quando estiver com outro (o campo sugere os nomes da frota). Quem troca o drone de piloto e o admin, no Inventario. Pedido do Pastor.' },
      { tipo: 'novo', titulo: 'Planilha do drone na ficha de clima', ir: 'monitclima',
        texto: 'Em Monitoramento Climatico > Editar ficha do voo, "Importar planilha" le o registro de voo da DJI (SmartFarm): cada bateria vira um voo da ficha, com horario, altura e area do drone, e o clima da leitura mais perto. A area e o volume do cabecalho passam a ser os do drone. Pedido do Rodolfo.' },
      { tipo: 'melhoria', titulo: 'Ficha de clima com a area aplicada da operacao', ir: 'monitclima',
        texto: 'O cabecalho de cada operacao (do inicio ao fim ou parcial do talhao) mostra a area aplicada total, sem a bordadura, e o volume consumido sai dela x a vazao. Da pra digitar outra na ficha. Pedido do Pastor.' },
    ],
  },
  {
    versao: '11.9',
    data: '2026-10-22',
    itens: [
      { tipo: 'melhoria', titulo: 'Relatorios: leituras de clima no resumo do voo', ir: 'relatorios',
        texto: 'O resumo de cada voo ganhou o bloco Clima, com quantas leituras foram automaticas e quantas manuais, e o atalho "Abrir no Monitoramento", que ja abre a ficha daquele voo. O selo da lista mostra a quantidade.' },
      { tipo: 'melhoria', titulo: 'Monitoramento Climatico: area (ha) opcional na ficha', ir: 'monitclima',
        texto: 'Na exportacao (PDF e Excel), a linha "Area aplicada (ha)" so sai marcando "Linha de area (ha)". Pedido do Pastor.' },
    ],
  },
  {
    versao: '11.8',
    data: '2026-10-21',
    itens: [
      { tipo: 'melhoria', titulo: 'Formulario Nardini sem o nome do piloto',
        texto: 'Os campos "Piloto Responsavel" e o quadro PILOTO (nome e assinatura) saem em branco, pra preencher a mao. Pedido do Rodolfo.' },
    ],
  },
  {
    versao: '11.7',
    data: '2026-10-21',
    itens: [
      { tipo: 'melhoria', titulo: 'Reforco de seguranca',
        texto: 'Revisao geral: permissoes de perfil e de estoque mais restritas no banco, funcoes do servidor conferindo o login de quem chama e usuario desativado sem nenhum acesso, nem pela API.' },
    ],
  },
  {
    versao: '11.6',
    data: '2026-10-21',
    itens: [
      { tipo: 'correcao', titulo: 'Formulario Nardini: nome da empresa cabe no quadro',
        texto: 'Com a razao social inteira, o nome passava por cima do CNPJ e era cortado no fim do quadro de Observacoes. Agora o bloco se ajusta (a letra e o logo diminuem se precisar) e o CNPJ sai formatado.' },
    ],
  },
  {
    versao: '11.5',
    data: '2026-10-20',
    itens: [
      { tipo: 'novo', titulo: 'Apontamento diario pra usina',
        texto: 'Gestao > Fazendas & Clientes > Apontamento diario: escolhe o dia e o cliente e sai o fechamento no modelo da usina, por fazenda (codigo, talhoes, area total, aplicada e diferenca) e o rendimento total do dia, com botoes de copiar e WhatsApp. A area total e a da OS (sem o que ficou como "Outro"); a diferenca e a bordadura e os outros motivos.' },
      { tipo: 'melhoria', titulo: 'Monitoramento climatico oculto, de 15 em 15 min',
        texto: 'Em todo voo o app guarda o clima sozinho, sem cartao nem liga/desliga pro piloto. Na Bracell o piloto tem o botao "Capturar clima agora". O intervalo (15 min por padrao) fica em Configuracoes do Sistema, com botoes de 5, 10, 15 e 30 min.' },
    ],
  },
  {
    versao: '11.4',
    data: '2026-10-20',
    itens: [
      { tipo: 'novo', titulo: 'Assinatura no Meu Perfil, nos relatorios em PDF',
        texto: 'Em Meu Perfil da para enviar a foto da assinatura (papel branco, o fundo some sozinho) ou desenhar com o dedo. Ela sai no campo de assinatura do Relatorio do voo, dos trechos compartilhados e do Formulario Nardini. Sem assinatura, segue o nome escrito.' },
      { tipo: 'melhoria', titulo: 'Formulario Nardini: O.S. em branco pra Usina',
        texto: 'O campo "N da O.S. e Operacao" sai em branco, pra Usina preencher. A OS do Orofly continua no rodape.' },
    ],
  },
  {
    versao: '11.3',
    data: '2026-10-20',
    itens: [
      { tipo: 'correcao', titulo: 'WhatsApp mostra obstaculo, vento e outros motivos por talhao',
        texto: 'Alem da bordadura, a linha de cada talhao mostra a area nao aplicada por outro motivo (ex.: "Obstaculo / Fiacao 1,20"; o Outro sai como "Nao aplic.") e a area aplicada e o produto descontam esse valor, igual ao Formulario Nardini (pedido do Rodolfo). Lembrete: o WhatsApp sai com o que esta salvo naquela hora; corrigiu o relatorio no painel, gere de novo.' },
      { tipo: 'melhoria', titulo: 'Formulario Nardini com a empresa no quadro de Observacoes',
        texto: 'O canto do quadro de Observacoes ja sai com o logo e o nome da empresa (razao social, CNPJ e telefone de Configuracoes do Sistema).' },
    ],
  },
  {
    versao: '11.2',
    data: '2026-10-19',
    itens: [
      { tipo: 'novo', titulo: 'Leituras do clima automaticas a cada 10 min',
        texto: 'Com o voo em andamento, o app grava sozinho temperatura, umidade e vento da internet a cada 10 min (o admin troca em Configuracoes). O piloto nao preenche nem edita nada: so ve a lista; quem corrige e o admin no Monitoramento Climatico. Leitura perdida (sem sinal, app em segundo plano) e preenchida depois com o clima daquele horario. Inicio e fim continuam como antes, no Passo 3.' },
      { tipo: 'correcao', titulo: 'Finalizar com varios talhoes pergunta a bordadura',
        texto: 'Em talhao fechado o campo agora e a bordadura, igual ao talhao unico. Antes perguntava o pulverizado e digitar 5 virava "5 pulverizado + 95 bordadura".' },
      { tipo: 'correcao', titulo: 'Voo lancado depois (data retroativa)',
        texto: 'O inicio ajustado em "Editar Horario" antes de iniciar nao e mais trocado pela hora atual, e o fim acompanha. O Formulario Nardini sai com a data certa.' },
      { tipo: 'melhoria', titulo: 'Relatorios dentro de Fazendas & Clientes', ir: 'relatorios',
        texto: 'Relatorios de Voo saiu de Administrativo & Financeiro e virou a aba "Relatorios" em Gestao > Fazendas & Clientes. Cada voo mostra o selo do Monitoramento Climatico: automatico, editado pelo admin ou sem ficha.' },
      { tipo: 'melhoria', titulo: 'Fazendas: mais recentes primeiro e talhao logo apos cadastrar',
        texto: 'A lista de fazendas abre pelas mais recentes (da para voltar a ordem alfabetica). Fazenda nova ja abre com o campo de talhao.' },
      { tipo: 'correcao', titulo: 'Relatorio por fazenda (PDF)',
        texto: 'Quando os talhoes nao cabem na capa, a lista completa sai na pagina seguinte (antes so dizia "+N talhoes"). O nome do drone nao invade mais a linha de baixo no Rendimento por piloto.' },
    ],
  },
  {
    versao: '11.1',
    data: '2026-10-19',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'Relatorios de Voo: mais recentes primeiro e filtro por codigo da fazenda',
        texto: 'A lista abre pelos voos mais recentes e, no mesmo dia, o ultimo lancado fica no topo (antes a ordem do dia parecia embaralhada). Ganhou o filtro "Cod. fazenda" e o codigo aparece ao lado da OS de cada voo. Fazendas de nome repetido mostram os dois codigos (ex.: 1422/1759).',
      },
    ],
  },
  {
    versao: '11.0',
    data: '2026-10-19',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'Motivo "Outro": desconta da area aplicada, sem texto',
        texto: 'Correcao da 10.9: o "Outro" estava contando a area como aplicada. Agora ele funciona como a bordadura nos numeros (a area aplicada do talhao cai e a diferenca aparece no Formulario Nardini), mas sem o nome Bordadura e com a observacao do talhao em branco. Quem marcou Outro na 10.9 precisa redigitar a area nao aplicada e salvar de novo.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Buscar fazenda pelo codigo',
        texto: 'Nas buscas de fazenda do painel (Equipes, Fazendas e Clientes, distribuicao por piloto) da para digitar o codigo da fazenda (ex.: 5698). Em Equipes, o codigo aparece embaixo do nome, o que separa as fazendas com o mesmo nome.',
      },
    ],
  },
  {
    versao: '10.9',
    data: '2026-10-19',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'Motivo "Outro" da area nao aplicada fica zerado',
        texto: 'Escolher Outro nao escreve mais "Area nao aplicada (...): Outro" na Observacao e nao conta como bordadura: a area conta como aplicada, sem diferenca no Formulario Nardini e com a observacao do talhao em branco. Se quiser explicar, e so escrever na Observacao. Vale para todos os clientes (pedido do Pastor). Depois de trocar o motivo, salve o voo antes de gerar o relatorio.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Motivo da area nao aplicada fica salvo no voo',
        texto: 'Obstaculo, vento, fim de insumo e problema tecnico agora ficam guardados no voo (antes so como texto na Observacao) e voltam marcados ao reabrir. Trocar de motivo troca a linha da Observacao em vez de empilhar outra.',
      },
    ],
  },
  {
    versao: '10.8',
    data: '2026-10-18',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Retomar voo parcial sem sinal',
        texto: 'Os voos em aberto e os ultimos 30 do historico ficam guardados no aparelho, inteiros. O piloto retoma no talhao, sem sinal, o Finalizado Parcial do dia anterior; antes a lista vinha vazia e abrir dizia "Voo nao encontrado".',
      },
      {
        tipo: 'melhoria',
        titulo: 'Agenda, historico e previsao do tempo sem sinal',
        texto: 'Mostram o que foi baixado da ultima vez com sinal. A previsao avisa de quando e ("previsao de 18/10, 21:23").',
      },
      {
        tipo: 'novo',
        titulo: 'Incidente sem sinal fica guardado',
        texto: 'Registrado sem internet, o incidente (com as fotos) fica no aparelho e sobe sozinho quando o sinal volta, como as notas de despesa. Aparece na tela inicial e no atalho Incidente ("1 sem sinal, a enviar"). Antes dava "Failed to fetch" e se perdia.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Log de atividades feitas sem sinal',
        texto: 'As acoes feitas sem internet ficam guardadas e entram no Log de Atividades depois, com a hora em que aconteceram.',
      },
      {
        tipo: 'correcao',
        titulo: 'Aba Voos com voo em aberto',
        texto: 'Na tela inicial, tocar em Voos com voo em aberto nao mostrava nada (com ou sem sinal). Agora abre o "Qual voo continuar?".',
      },
    ],
  },
  {
    versao: '10.7',
    data: '2026-10-18',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'Voo finalizado sem sinal nao se perde mais',
        texto: 'Tocar em "Novo voo" com um voo que ainda nao tinha subido apagava esse voo. Agora ele vai para a fila do aparelho e sobe sozinho quando o sinal volta, com aviso na tela inicial e o botao "Enviar agora".',
      },
      {
        tipo: 'correcao',
        titulo: 'Sincronizacao subia versao antiga do voo',
        texto: 'Ao voltar o sinal, o app podia enviar o formulario de um momento anterior (ex.: o voo pausado em vez do finalizado). Agora envia sempre o atual, com o status certo.',
      },
      {
        tipo: 'novo',
        titulo: 'Fotos guardadas no aparelho',
        texto: 'Foto do mapa, de observacao e evidencias do clima ficam guardadas na hora em que sao tiradas: voltam ao reabrir o app e sobem sozinhas quando o sinal volta. Antes ficavam so na memoria e se perdiam ao fechar o app.',
      },
      {
        tipo: 'correcao',
        titulo: 'Baixa de estoque de voo sem sinal e de parcial retomado',
        texto: 'Voo finalizado sem sinal nunca descontava o estoque; agora a baixa fica pendente e e feita uma unica vez quando o voo sobe. E o parcial retomado descontava o estoque de novo, porque o salvamento seguinte apagava o quanto ja tinha sido descontado (area_deduzida).',
      },
      {
        tipo: 'melhoria',
        titulo: 'Login e PDF sem sinal',
        texto: 'O app abre na hora com o login guardado; sem sinal e com o token vencido ficava 25 s no carregamento e depois caia no login. O PDF e o Formulario Nardini saem sem internet, do que esta no aparelho. Envios com sinal fraco desistem em 20 s em vez de ficar em "Aguarde..." para sempre.',
      },
    ],
  },
  {
    versao: '10.6',
    data: '2026-10-18',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'Intervalo das leituras de clima configuravel',
        texto: 'Configuracoes do Sistema ganhou o bloco Monitoramento Climatico: intervalo entre leituras (padrao 30 min) e colunas por operacao na ficha (padrao 10). O piloto pode trocar o intervalo em cada voo, no cartao do Passo 4. Na hora de exportar a ficha, da para agrupar as leituras a cada X min (area somada, clima da ultima leitura do periodo) e escolher quantas colunas cada operacao tem (4 a 15).',
      },
    ],
  },
  {
    versao: '10.5',
    data: '2026-10-18',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Leitura do clima a cada 30 minutos no voo',
        texto: 'Com o voo rodando, a cada 30 min o app abre a Leitura do clima (e o celular avisa, mesmo bloqueado): temperatura, umidade e vento ja vem da previsao pelo GPS, e o piloto confere e completa inicio, fim, altura e area. Da para informar o total do controle DJI que o app calcula a area do periodo. Ligado por padrao nos voos da Bracell e liga/desliga no cartao Monitoramento Climatico do Passo 4. As leituras entram na ficha do Monitoramento Climatico (Beta).',
      },
    ],
  },
  {
    versao: '10.4',
    data: '2026-10-18',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Monitoramento Climatico (Beta)',
        texto: 'Ficha de aplicacao voo a voo (pedido da Bracell): no app, o Passo 4 ganhou o cartao Monitoramento Climatico, onde o piloto lanca cada voo com inicio, fim, altura, area, temperatura, umidade e vento, mais auxiliar, tecnico regional e supervisor. No painel, Gestao > Monitoramento Climatico (Beta) junta as fichas dos voos e as digitadas a mao (ligadas ou nao a um voo) e exporta em PDF e Excel no layout da ficha. Por enquanto e manual; a ideia e depois puxar da telemetria do drone.',
      },
    ],
  },
  {
    versao: '10.3',
    data: '2026-10-15',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'Drone do piloto no topo da lista',
        texto: 'No Passo 1, o drone atribuido ao piloto aparece primeiro e marcado como "seu drone" (alem de ja vir escolhido). Os outros drones continuam na lista para quando ele precisar trocar.',
      },
    ],
  },
  {
    versao: '10.2',
    data: '2026-10-15',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'Padrao por fazenda direto no cadastro do cliente',
        texto: 'No Editar Cliente, o bloco Preenchimento padrao ganhou o campo "Aplicar a": o cliente todo ou uma fazenda dele. Da para definir a vazao, altura, velocidade, faixa e gota de cada fazenda ali mesmo, sem abrir o cadastro da fazenda; as que tem padrao proprio aparecem marcadas.',
      },
    ],
  },
  {
    versao: '10.1',
    data: '2026-10-15',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Menu Regulamentacao: planilha do MAPA',
        texto: 'Em Administrativo & Financeiro > Regulamentacao, a planilha mensal de operacoes do MAPA aparece montada com os voos do mes (UF, municipio, aeronave, prefixo, horas, cultura, tipo de servico, classe, area, produto, volume e dose), com os totais no topo e o botao de exportar o Excel do mes ou do ano (12 abas). A tela avisa o que falta: drone sem prefixo, produto sem tipo, fazenda sem municipio e voo com horario suspeito (mais de 12 h).',
      },
      {
        tipo: 'novo',
        titulo: 'Drone com prefixo e piloto responsavel',
        texto: 'No Inventario, cada drone ganhou o prefixo (registro da aeronave, que vai para o MAPA) e o piloto responsavel. O app desse piloto ja abre o voo novo com o drone dele escolhido.',
      },
      {
        tipo: 'novo',
        titulo: 'Preenchimento padrao por cliente e por fazenda',
        texto: 'Cliente e fazenda ganharam vazao, altura, velocidade, faixa e gota padrao. No app do piloto vale a fazenda, depois o cliente, depois o drone; o que estiver em branco cai para o proximo, e tudo continua editavel.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Produto com tipo e classe do MAPA; fazenda com municipio',
        texto: 'Produto ganhou o tipo (agrotoxico, bioinsumo, fertilizante, adjuvante) e a classe da lista oficial do MAPA. Fazenda ganhou municipio e UF, com botao para preencher pelo GPS; a tela de Regulamentacao completa sozinha as que estiverem em branco.',
      },
    ],
  },
  {
    versao: '10.0',
    data: '2026-10-15',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Formulario Nardini (Via de Campo) preenchido',
        texto: 'Voos da Usina Nardini ganham o botao "Formulario Nardini": gera o Formulario de Aplicacao Aerea - Via de Campo no mesmo layout do papel, ja preenchido com data, codigo da fazenda, O.S., piloto, area de cada talhao (cadastrada e aplicada), diferenca e motivo, produtos com dose e quantidade, temperatura e vento do inicio e espaco para assinatura. Fica no menu de acoes e na janela de edicao do relatorio no painel, e no app do piloto ao finalizar o voo.',
      },
    ],
  },
  {
    versao: '9.9',
    data: '2026-10-12',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'Areas com 2 casas no painel',
        texto: 'Em Fazendas & Clientes a fazenda de 6,04 + 6,63 ha aparecia com 12,7 ha. Agora o total da fazenda, os talhoes, o avanco de cada fazenda, a atribuicao de talhoes, a agenda e o detalhe do voo mostram a area com 2 casas. Os graficos e medias do inicio seguem com 1 casa.',
      },
    ],
  },
  {
    versao: '9.8',
    data: '2026-10-12',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'Dose do produto nao e mais arredondada no relatorio',
        texto: 'A dose era arredondada para 2 casas antes de calcular o total: 0,035 L/ha de VANTACOR virava 0,04 e o relatorio pedia 14% a mais de produto (0,76 L em vez de 0,66 L em 18,9 ha). Agora a dose aparece como foi digitada e o total e a conta exata, no PDF, no Word, no WhatsApp e na expectativa de gasto do Passo 5.',
      },
      {
        tipo: 'correcao',
        titulo: 'Areas com 2 casas no app do piloto',
        texto: 'O talhao de 6,78 ha aparecia como 6,8 no Finalizar voo, no Passo 5 e na selecao de talhoes, e nao batia com a caderneta de campo. Agora toda area aparece com 2 casas.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Finalizar voo com varios talhoes, um por um',
        texto: 'Cada talhao tem o seu campo de pulverizado e o seu botao Fechar: da para fechar um e deixar o outro para outro voo. Em talhao fechado, o que faltar do pulverizado para completar vira bordadura sozinho. A barra do total soma o que foi digitado (antes mostrava 100% pulverizado mesmo com menos), e o saldo de cada talhao passa a usar o numero digitado nele, nao uma divisao proporcional.',
      },
    ],
  },
  {
    versao: '9.7',
    data: '2026-10-12',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'Novo Cliente voltou a funcionar',
        texto: 'Em Fazendas & Clientes, o botao "+ Novo Cliente" (e o "Editar" de cada cliente) nao abria nada desde 21/09, e aparecia um ")}" solto embaixo dos cartoes. A janela de cadastro tinha sido apagada sem querer junto com a reforma da aba Equipes; voltou como era, com nome, observacoes, precos por tipo de servico e ativo/inativo.',
      },
    ],
  },
  {
    versao: '9.6',
    data: '2026-10-12',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'Calculadora de calda nao arredonda mais o produto',
        texto: 'A calculadora mostrava tudo em litros ou quilos com 2 casas: 15 mL/ha em 1,3 ha (19,5 mL) aparecia como 0,02 L. Agora, abaixo de 1 L ou 1 kg o total aparece em mL ou g, e acima disso com ate 3 casas. A area que a agua disponivel cobre passou a ser arredondada para baixo, para a calda nao acabar antes do fim do talhao.',
      },
    ],
  },
  {
    versao: '9.5',
    data: '2026-10-05',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Perfil Administrativo',
        texto: 'Novo perfil para o escritorio: entra direto no Financeiro, ve as notas de despesa de todos e confere (aprova) cada uma. Nao altera valor nem categoria e nao apaga nota - isso continua com admin e supervisor. Para usar, troque o perfil do usuario em Usuarios.',
      },
      {
        tipo: 'correcao',
        titulo: 'Seguranca das funcoes de usuarios',
        texto: 'As funcoes que listam usuarios, criam, excluem, trocam senha, perfil e time passaram a exigir o login de quem pede, e so atendem admin (listar e mudar de time, tambem supervisor).',
      },
    ],
  },
  {
    versao: '9.4',
    data: '2026-10-05',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Direcao do vento no relatorio de voo',
        texto: 'O passo 3 do voo (Condicoes) ganhou a direcao do vento no inicio e no fim, dentro do cartao do Vento. O botao Clima (GPS) preenche sozinho, junto com vento, umidade e temperatura, e da para escolher na mao. A direcao sai no PDF e no Word do relatorio (inclusive nos trechos), no texto do WhatsApp e no painel.',
      },
      {
        tipo: 'correcao',
        titulo: 'PDF cortava o Delta T e o 4o produto',
        texto: 'No PDF do relatorio, o bloco Configuracao do Drone cobria a ultima linha das condicoes climaticas (o Delta T saia cortado) e o quarto produto, quando havia quatro. Agora as linhas se ajustam ao espaco e tudo aparece.',
      },
    ],
  },
  {
    versao: '9.3',
    data: '2026-10-05',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Direcao do vento na tela Tempo',
        texto: 'A tela Tempo ganhou a aba Direcao: uma bussola mostra de onde o vento vem e para onde a calda deriva, o dia aparece de 2 em 2 horas (toque numa hora para ver) e os cartoes da semana mostram a direcao de cada dia. O resumo do topo tambem mostra a direcao (ex.: 7 km/h NE). A aba Precipitacao passou a se chamar Chuva, para as cinco caberem na tela.',
      },
      {
        tipo: 'correcao',
        titulo: 'Velocidade do vento da previsao estava errada',
        texto: 'Quando a previsao vinha da Meteoblue ou da Tomorrow.io, a tela Tempo mostrava o vento cerca de 3,6 vezes mais fraco do que o real: as duas mandam a velocidade em metros por segundo e o numero aparecia como km/h. Agora tudo sai em km/h. O vento dos relatorios de voo nao foi afetado (vem de outra fonte, ja em km/h).',
      },
    ],
  },
  {
    versao: '9.2',
    data: '2026-10-04',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'Quanto foi de cada combustivel',
        texto: 'Com mais de um combustivel marcado na mesma nota, o app pede quanto foi de cada (ex.: diesel R$ 250,00 e gasolina R$ 62,40) e confere se a soma bate com o valor da nota; um toque completa o que falta. No painel, a nota mostra a divisao e o Financeiro ganhou o quadro Combustivel por Tipo, com o total de cada combustivel no periodo. Pedido do Pastor.',
      },
    ],
  },
  {
    versao: '9.1',
    data: '2026-10-04',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'Notas lancadas no visual novo',
        texto: 'A aba Notas lancadas do app do piloto ganhou o visual do modelo: resumo do mes no topo, grafico de gastos por mes (verde e o que o financeiro ja conferiu, laranja o que falta conferir; tocar num mes escolhe o periodo), categorias com icone e cor, selo de conferencia em cada nota e o botao + para lancar uma nova.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Mais de um combustivel na mesma nota',
        texto: 'Quando o mesmo cupom tem diesel e gasolina (diesel na picape, gasolina no gerador), o piloto marca os dois tipos de combustivel. Pedido do Pastor.',
      },
    ],
  },
  {
    versao: '9.0',
    data: '2026-10-04',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'Notas do piloto em duas abas',
        texto: 'A tela de notas do app do piloto ganhou duas abas: Nova Despesa (o formulario) e Notas lancadas. A lista, que ficava no fim da tela embaixo do formulario inteiro, virou uma aba propria, com o total do mes, filtro por categoria, escolha do mes e um cartao por nota com o status da conferencia do financeiro. Os tres pontinhos abrem os detalhes e o comprovante; a foto so e baixada quando a nota e aberta. O atalho Notas da tela inicial abre direto na lista.',
      },
      {
        tipo: 'correcao',
        titulo: 'Data da nota lancada a noite',
        texto: 'Depois das 21h a nota nova ja vinha com a data do dia seguinte, e o voo retomado a noite aparecia no formulario com o dia errado. Agora vale a data do Brasil.',
      },
      {
        tipo: 'correcao',
        titulo: 'Falso "Erro ao excluir" no rascunho',
        texto: 'Ao excluir um rascunho de voo, o app apagava certo mas mostrava "Erro ao excluir". Corrigido.',
      },
    ],
  },
  {
    versao: '8.9',
    data: '2026-10-04',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'Sequencia mostra o progresso total da fazenda',
        texto: 'O status, o "falta" e o progresso passaram a considerar a campanha inteira da fazenda (desde o inicio do ciclo), e nao so o periodo escolhido. Uma fazenda que fez os ultimos 20% nos ultimos 3 dias agora aparece como Finalizada. A tabela mostra as duas coisas: o que foi feito no periodo e o realizado total. O PDF e o WhatsApp seguem o mesmo criterio.',
      },
    ],
  },
  {
    versao: '8.8',
    data: '2026-10-04',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'Sequencia virou o Relatorio de Operacoes',
        texto: 'A tela Sequencia do painel ganhou o novo layout: indicadores de total de hectares, em execucao, finalizados, realizados, na sequencia e drones em operacao; barra de progresso geral; e uma tabela por fazenda com tratamento, area, drones, area realizada, quanto falta, progresso e status. O periodo agora e escolhido numa regua de 1 a 90 dias (ou por datas). O relatorio mostra as fazendas em operacao no periodo; as demais ficam num bloco a parte, pra colocar na sequencia. O PDF e o WhatsApp saem com os mesmos numeros da tela.',
      },
      {
        tipo: 'correcao',
        titulo: 'Relatorio da noite contava o dia errado',
        texto: 'Depois das 21h o relatorio considerava que ja era o dia seguinte, e um voo das 21h30 entrava na conta do outro dia. Agora vale a data do Brasil.',
      },
    ],
  },
  {
    versao: '8.7',
    data: '2026-10-03',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Nota lancada sem sinal fica guardada e sobe sozinha',
        texto: 'Sem internet no talhao, a nota agora fica guardada no aparelho, com a foto, em vez de dar erro. Ela aparece num quadro amarelo "Guardada no aparelho" e sobe sozinha quando o sinal volta: ao reabrir o app, ao voltar pra ele ou a cada 20 segundos. Tem tambem o botao "Enviar agora". Se o sinal cair no meio do envio, a nota nao entra duplicada. O atalho Notas da tela inicial avisa quantas estao esperando. Se o sistema recusar alguma, ela mostra o motivo e da pra tentar de novo ou descartar.',
      },
      {
        tipo: 'correcao',
        titulo: 'A lista de notas nao some mais sem sinal',
        texto: 'Sem internet, a lista "Notas Recentes" ficava vazia ("Nenhuma nota cadastrada ainda") e parecia que as notas tinham sumido. Agora ela mantem o que ja estava carregado.',
      },
    ],
  },
  {
    versao: '8.6',
    data: '2026-10-03',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Valor e data conferidos na SEFAZ',
        texto: 'Quando o app consegue a chave de acesso da nota (pelo QR Code ou pelo texto impresso), ele consulta a SEFAZ e preenche o valor e a data OFICIAIS da nota, junto com o nome de quem emitiu. Aparece uma caixa verde "Conferido na SEFAZ", e a leitura do texto da foto nem precisa rodar. Hoje vale para nota de SP em qualquer caso, e para os outros estados quando o QR Code e lido. Sem internet, ou se a SEFAZ nao responder, o app segue com a leitura da foto, como antes. Se a nota estiver cancelada, a caixa avisa.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Leitura do texto muito melhor em foto com sombra',
        texto: 'Antes de ler, o app agora tira da foto a sombra da mao, das dobras do cupom e do fundo escuro. Numa nota real em que antes nao saia nenhum numero, agora saem valor, data e chave de acesso.',
      },
      {
        tipo: 'correcao',
        titulo: 'O app nao lanca mais numero chutado',
        texto: 'Quando cada leitura da foto da um numero diferente para o total (cupom amassado, vinco em cima do numero), o campo de valor fica vazio e aparece um aviso com os numeros que o app viu, para o piloto digitar o certo. Tambem deixou de confundir a aliquota do imposto ("18,00%") com o valor da despesa, e a chave de acesso passou a ser conferida tambem pela estrutura, alem do digito verificador.',
      },
      {
        tipo: 'correcao',
        titulo: 'Trocar a foto troca os dados',
        texto: 'Ao apagar ou trocar a foto da nota, o valor e a chave de acesso que o app tinha preenchido a partir dela saem junto. Antes, trocar a foto errada pela certa deixava o valor e a chave da errada. O que o piloto digitou continua intocado.',
      },
    ],
  },
  {
    versao: '8.5',
    data: '2026-10-03',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'O app aproveita o que conseguir ler da nota',
        texto: 'Antes, se a linha do TOTAL nao saisse legivel, o campo ficava vazio mesmo que o SUBTOTAL estivesse perfeitamente visivel. Agora ele usa o que conseguir: primeiro o total, depois o subtotal, e por fim uma leitura so dos numeros do cupom. Sempre que o valor nao vier da linha do total, aparece um aviso em amarelo dizendo de onde veio e pedindo conferencia — e o campo continua editavel.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Leitura extra so com numeros',
        texto: 'Em nota fotografada de longe o app costuma acertar o rotulo ("TOTAL R$") e errar o numero ao lado. Entrou uma tentativa final que le apenas digitos, sem letras: assim o leitor para de confundir 5 com S e 0 com O. Ela roda so quando as outras falham.',
      },
    ],
  },
  {
    versao: '8.4',
    data: '2026-10-03',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'O valor era recusado quando o OCR trocava a virgula',
        texto: 'A leitura achava a palavra TOTAL mas descartava o numero do lado, porque so aceitava o formato com virgula (35,90). Na pratica o OCR devolve "35.90" ou ate o formato invertido, e isso era jogado fora. Agora esses formatos sao aceitos. Numero sem separador (3590) e numero separado por espaco continuam recusados de proposito: 3590 tanto pode ser 35,90 quanto 3.590,00, e o espaco fazia a hora da nota (01/10/2026 08:22) virar o valor 2026,08.',
      },
    ],
  },
  {
    versao: '8.2',
    data: '2026-10-03',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'A leitura do texto estava usando a foto reduzida',
        texto: 'O leitor de texto rodava na copia ja reduzida da foto, onde cada letra do cupom fica com cerca de 10 pontos — pequeno demais pra ler. Por isso o QR funcionava (esse sempre usou a foto original) e o texto nao. Agora os dois usam a foto como ela veio da camera.',
      },
      {
        tipo: 'novo',
        titulo: 'Valor e data chegam preenchidos',
        texto: 'Depois de anexar a nota, o app le o QR Code e, em seguida, o texto impresso — sem voce pedir. O valor e a data entram nos campos sozinhos, e CONTINUAM EDITAVEIS: se a leitura errar, e so corrigir por cima. O QR das notas de hoje nao traz o valor (e regra da nota fiscal), e por isso o texto e lido logo depois.',
      },
    ],
  },
  {
    versao: '8.1',
    data: '2026-10-03',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'A miniatura da nota cortava a foto na tela',
        texto: 'Depois de anexar, a imagem aparecia cortada na miniatura — muitas vezes sem o QR Code — mesmo com o arquivo guardado inteiro. Era so a forma de exibir. Agora a miniatura mostra a nota inteira.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Leitura do texto aproveita fotos maiores',
        texto: 'A foto era reduzida antes da leitura do texto, e isso jogava fora justamente o detalhe dos numeros da chave, que sao pequenos. O limite subiu, entao foto de celular com mais resolucao passa a ajudar em vez de ser desperdicada.',
      },
    ],
  },
  {
    versao: '8.0',
    data: '2026-10-03',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'O editor cortava a nota e comia o QR Code',
        texto: 'Foto de nota fiscal e comprida e estreita, e o editor nao reduzia a imagem pra caber: ele ampliava e cortava justamente o rodape, que e onde fica o QR Code. Era por isso que o app "nao lia" notas que estavam perfeitas na foto original. Agora a nota aparece inteira, com os quatro cantos do codigo visiveis, em qualquer formato de foto.',
      },
      {
        tipo: 'melhoria',
        titulo: 'A foto da nota entra direto',
        texto: 'Antes toda foto abria o editor antes de ser anexada. Agora ela entra direto — nota e comprovante, quase nunca precisa de edicao. Quem quiser riscar algo ou recortar pra ajudar a leitura do QR tem o botao "Editar ou recortar" no canto da foto. A reducao de tamanho continua acontecendo, entao a foto nao fica pesada.',
      },
    ],
  },
  {
    versao: '7.9',
    data: '2026-10-03',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'Recortar a foto pra achar o QR agora funciona',
        texto: 'Quando o app dizia que nao achou o QR, o jeito natural era recortar a foto deixando o codigo grande — mas nao adiantava, porque a leitura tinha acontecido antes do editor, na foto inteira. Agora, se a primeira tentativa falhar, o app le de novo depois que voce corta.',
      },
      {
        tipo: 'melhoria',
        titulo: 'O aviso explica por que o QR nao foi lido',
        texto: 'O QR Code so pode ser lido se aparecer INTEIRO na foto, com os quatro cantos: faltando um pedaco de canto que seja, nenhum leitor do mundo consegue — nao e limitacao do app. O aviso agora diz isso, em vez de so avisar que nao achou.',
      },
    ],
  },
  {
    versao: '7.8',
    data: '2026-10-03',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'A leitura da nota mostrava um CNPJ que nao existia nela',
        texto: 'Ao ler o texto de um cupom, o app juntava todos os numeros do papel e montava uma "chave de acesso" com pedacos do codigo do produto, do valor e da hora. O resultado passava na conferencia por acaso e aparecia um CNPJ que nao estava na nota, com cara de certeza. Agora so vale sequencia que esta junta no papel, com preferencia pra que vem logo depois de "Chave de Acesso". Testado com um cupom de verdade: le a chave certa.',
      },
      {
        tipo: 'correcao',
        titulo: 'O valor nao era preenchido em cupom de coluna quebrada',
        texto: 'Em muito cupom o texto sai numa coluna e os numeros em outra, entao "VALOR TOTAL" ficava numa linha e o valor em outra, e o app nao achava. Agora ele procura tambem nas linhas seguintes e, em ultimo caso, usa o maior valor do cupom (avisando que foi deducao). Troco, dinheiro recebido e tributos continuam de fora da conta.',
      },
      {
        tipo: 'melhoria',
        titulo: 'O botao Camera abre a camera mesmo',
        texto: 'No celular, tocar em "Camera" as vezes abria a galeria de fotos. O app passou a usar a camera do proprio sistema em vez de pedir pelo navegador, que tratava o pedido como sugestao. Vale tambem pro atalho de ler o QR Code.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Mais tentativas pra achar o QR Code',
        texto: 'Nota amassada, desbotada ou fotografada de longe fazia o app desistir rapido. Agora ele tenta a foto inteira, ampliada, so o rodape (onde fica o QR), o miolo, e por fim em preto e branco. Conferido em 6 situacoes, incluindo QR bem pequeno e cupom com pouco contraste.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Aba Viagem desativada por enquanto',
        texto: 'A aba Viagem saiu da tela de Notas a pedido da operacao. Nada foi apagado: os lancamentos de viagem ja feitos continuam no sistema e a aba pode voltar quando precisar.',
      },
    ],
  },
  {
    versao: '7.7',
    data: '2026-10-02',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'Tela de lancar despesa com a cara nova',
        texto: 'As categorias viraram uma grade de 4 colunas com o icone em cima do nome, o que deixa o alvo do dedo maior. No topo entrou o atalho "Ler QR Code da nota", e o anexo do comprovante virou uma area tracejada com os tres caminhos dentro: Camera, Galeria e PDF. O aviso diz que a leitura do QR funciona SEM INTERNET, porque e verdade e e o que importa no campo: ela acontece no proprio aparelho, de graca.',
      },
    ],
  },
  {
    versao: '7.6',
    data: '2026-10-02',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Grafico Recebido x Gasto por mes',
        texto: 'No painel, em Custos, entrou o grafico dos ultimos 6 meses comparando o que entrou com o que saiu. Recebido e o faturamento da operacao (area voada x preco por hectare do cliente), nao dinheiro na mao do piloto. Gasto sao as despesas lancadas no mes. O grafico mostra o mes inteiro e NAO segue os filtros da tela de proposito — filtrar por um piloto deixaria a barra vermelha menor por recorte, e nao por resultado. Voo parcial e cobrado pelo que foi voado de verdade, nao pelo tamanho do talhao.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Aviso quando falta preco no cadastro do cliente',
        texto: 'Se algum voo do periodo for de cliente sem preco por hectare cadastrado, o grafico avisa quantos voos e quantos hectares ficaram de fora da conta. Sem esse aviso a barra verde apareceria menor que a realidade e daria a impressao de prejuizo.',
      },
    ],
  },
  {
    versao: '7.5',
    data: '2026-10-02',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Forma de pagamento e tipo de combustivel',
        texto: 'Ao lancar a despesa, agora voce informa como pagou: Pix, Cartao, Dinheiro ou Boleto. Escolhendo Cartao, aparece o campo pra dizer QUAL cartao — e ele sugere os que voce ja usou antes, sem precisar digitar tudo de novo. Quando a categoria e Combustivel, da pra separar Diesel, Gasolina, Etanol ou Arla: o mesmo abastecimento leva diesel pra camionete e gasolina pro gerador ou pro drone.',
      },
      {
        tipo: 'novo',
        titulo: 'Conferencia do financeiro',
        texto: 'No painel, em Custos, cada despesa ganhou o botao "Conferir". Ele serve pro financeiro marcar que o lancamento bate com a fatura do cartao — nao e status de pagamento, porque o piloto ja pagou na hora. Clicar de novo desfaz, e fica guardado quem conferiu e quando. Tem filtro pra ver so o que falta conferir. O piloto nao consegue marcar a propria despesa como conferida.',
      },
      {
        tipo: 'melhoria',
        titulo: 'A chave da nota agora trava duplicata de verdade',
        texto: 'A chave lida do QR Code passou a ter lugar proprio no cadastro. Antes o aviso de "essa nota ja foi lancada" so enxergava as notas que estavam carregadas na tela; agora vale pra equipe toda.',
      },
    ],
  },
  {
    versao: '7.4',
    data: '2026-10-02',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'As datas das despesas apareciam um dia antes',
        texto: 'Uma nota lancada no dia 12 aparecia como 11 — no app do piloto, no painel, nas viagens e nas manutencoes. Era erro de fuso horario: a data vinha do banco sem hora e era lida como horario de Londres, o que no Brasil cai no dia anterior. Pior que o texto errado: a despesa do dia 1o do mes caia no mes anterior e sumia do filtro "este mes", sem ninguem perceber. Corrigido em todos os lugares.',
      },
      {
        tipo: 'novo',
        titulo: 'Categorias novas de despesa',
        texto: 'Entraram Combustivel, Alimentacao, Manutencao, Pecas e Ferramentas, junto com Hotel, Pedagio e Outros. As notas ja lancadas continuam como estao (com Almoco e Gasolina) pra nao bagunçar os relatorios antigos — elas seguem aparecendo normalmente, com o icone certo.',
      },
      {
        tipo: 'novo',
        titulo: 'Total e filtros junto da lista de notas',
        texto: 'Na lista de notas do piloto agora tem o total em destaque, com os botoes Este mes / 30 dias / Tudo, e botoes de categoria pra ver quanto saiu so de combustivel, so de hotel e assim por diante. Antes esse total so existia numa tela separada.',
      },
      {
        tipo: 'novo',
        titulo: 'Comprovante em PDF',
        texto: 'Alem de camera e galeria, da pra anexar um PDF — que e como o posto costuma mandar a nota por e-mail. O arquivo e guardado com a extensao certa e aparece identificado na lista.',
      },
    ],
  },
  {
    versao: '7.3',
    data: '2026-10-01',
    itens: [
      {
        tipo: 'novo',
        titulo: 'O app le o valor e a data do texto da nota',
        texto: 'Depois de fotografar a nota, aparece o botao "Ler valor e data do texto da nota". Ele le o que esta impresso e preenche o valor total e a data — inclusive em nota SEM QR Code, como DANFE e comprovante de pedagio. Em DANFE ele tambem le a chave de acesso impressa e tira dela o CNPJ. Funciona offline e nao gasta internet. Leva uns segundos, por isso fica sob botao: voce decide quando vale. CONFIRA O VALOR antes de salvar — leitura automatica erra de vez em quando, principalmente em cupom apagado.',
      },
    ],
  },
  {
    versao: '7.2',
    data: '2026-10-01',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Tirar o piloto da fazenda sem abrir uma por uma',
        texto: 'Em Fazendas & Clientes > Equipes, ao escolher um piloto aparecem dois botoes no cartao dele. "Tirar o que ja terminou" remove so os talhoes ja concluidos, em todas as fazendas de uma vez, e mantem o que ainda falta — fazenda inteira so sai quando TODOS os talhoes dela fecharam. "Liberar de tudo" tira o piloto de tudo de uma vez, com confirmacao. Antes era preciso abrir fazenda por fazenda pra achar o botao de limpar. Desvincular nao apaga voo nem relatorio: so tira da lista, e da pra atribuir de novo.',
      },
      {
        tipo: 'novo',
        titulo: 'O app le o QR Code da nota fiscal',
        texto: 'Ao tirar a foto de uma nota no Cadastro de Notas, o app procura o QR Code sozinho. Achando, mostra o numero da nota, o CNPJ de quem emitiu e o mes da emissao, e avisa se essa nota JA foi lancada antes — o erro mais comum em prestacao de contas. O botao "Usar estes dados" preenche o que a nota informou e guarda a chave na observacao. Importante: o QR das notas de hoje (versao 2) traz a chave mas NAO traz o valor nem o dia exato, entao esses dois continuam sendo preenchidos a mao; em nota de emissor antigo (versao 1) o valor vem junto. Nada disso e obrigatorio: se nao ler, preenche como sempre e a foto e guardada igual.',
      },
    ],
  },
  {
    versao: '7.1',
    data: '2026-09-28',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Corte livre na foto, alem do retangular',
        texto: 'No editor de foto, "Cortar" agora tem dois jeitos. RETANGULO e o de sempre, arrastando os cantos verdes. LIVRE e novo: voce contorna com o dedo a parte que quer manter e o contorno fecha sozinho — bom pra recortar um talhao torto, que nunca cabe num retangulo. O que fica fora do contorno sai branco, e a foto e cortada no menor retangulo que envolve o seu desenho, sem sobrar moldura. Se nao gostou, "Desfazer" volta a foto inteira.',
      },
    ],
  },
  {
    versao: '7.0',
    data: '2026-09-28',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'Pincel bem mais grosso pra PINTAR',
        texto: 'No editor de foto o pincel ia ate 30 pixels, bom pra riscar e ruim pra pintar area — preencher uma gleba virava dezenas de passadas. O teto subiu pra 128 pixels (10% da largura da foto). No mapa tambem aumentou. A bolinha ao lado da barra continua mostrando o tamanho real antes de voce riscar.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Altitude junto da coordenada no mapa',
        texto: 'A altitude saiu da linha de baixo e passou a ficar colada na coordenada da mira, que e onde o piloto olha. Quando a tela e estreita ela desce uma linha em vez de espremer a coordenada — a longitude nunca fica cortada.',
      },
    ],
  },
  {
    versao: '6.9',
    data: '2026-09-28',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'Voltar pra terminar um voo parcial agora mostra o que falta',
        texto: 'Quem parava um talhao de 100 ha com 70 feitos e voltava depois pra terminar via a barra dizendo "faltam 100" — como se nada tivesse sido feito. Agora os campos perguntam o de HOJE e a barra mede o que RESTA do voo: volta marcando 30, e ao marcar "Fiz o talhao todo" fecha em 100%. Embaixo da barra aparece o tamanho real do talhao e quanto ja foi feito antes.',
      },
      {
        tipo: 'correcao',
        titulo: 'Confirmar sem digitar nada nao apaga mais o que ja foi feito',
        texto: 'No mesmo caso acima, se o piloto abrisse o voo parcial e confirmasse sem preencher, o app gravava zero por cima do que ja estava salvo e o trabalho do dia anterior sumia do relatorio. Agora o que voce informa e SOMADO ao que o voo ja tinha, nunca substitui. Vale tambem pra bordadura.',
      },
    ],
  },
  {
    versao: '6.8',
    data: '2026-09-28',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Desenhar no mapa',
        texto: 'O mapa ganhou lapis. Abra o menu de tres pontinhos e escolha "Desenhar no mapa" pra riscar em cima da folha: contornar um obstaculo, marcar onde parou, circular a area que ficou pra tras. Um dedo risca e dois dedos continuam movendo e girando o mapa; no PC tem o botao "Mover" pra arrastar. Os riscos ficam colados no mapa, entao acompanham zoom, arraste e rotacao, e ficam guardados NO APARELHO junto com aquele mapa — nao vao pro servidor, nao gastam internet e continuam la quando voce abrir de novo. Tem Desfazer e Limpar.',
      },
      {
        tipo: 'novo',
        titulo: 'Pincel de qualquer grossura e qualquer cor',
        texto: 'No mapa e tambem no editor de foto, a grossura do traco virou uma barra que vai de fino a bem grosso, com uma bolinha mostrando o tamanho real antes de riscar. As 4 cores fixas viraram 5 atalhos (vermelho, amarelo, verde, branco e preto) mais uma barra em degrade pra escolher qualquer cor do arco-iris.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Zoom do mapa com bem mais detalhe',
        texto: 'O mapa passou a ser aberto em resolucao quase o dobro da anterior (de 2200 para 4000 pixels no lado maior), entao da pra aproximar muito mais e ainda ler o numero do talhao. Como o mapa fica guardado no aparelho e e usado offline, isso nao gasta internet nenhuma. Em aparelho que nao aguentar a resolucao maxima, o app reduz sozinho em vez de abrir o mapa em branco.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Altitude em destaque no mapa',
        texto: 'A altitude ja existia, mas ficava no fim de uma linha cinza e ninguem achava. Agora aparece como uma etiqueta propria na barra de baixo. O "~" lembra que o GPS do celular erra bem mais na altura do que na posicao — a diferenca pode passar de dezenas de metros.',
      },
    ],
  },
  {
    versao: '6.7',
    data: '2026-09-28',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'Quem continua um talhao parcial agora ve 100%',
        texto: 'Num talhao de 100 ha com 30 ja feitos por outro voo, o piloto fechava os 70 que faltavam e a barra ainda dizia "Falta 30,00" — o talhao estava fechado e o desenho insistia que nao. A barra media contra o talhao inteiro; agora a referencia e o SALDO que voce pegou, entao fechar o que faltava da 100%. O tamanho real do talhao e o quanto ja foi feito antes aparecem como legenda embaixo da barra.',
      },
      {
        tipo: 'correcao',
        titulo: 'Os percentuais das faixas agora somam 100',
        texto: 'Num talhao de 100 ha com 96,5 pulverizados e 3,5 de bordadura, a barra mostrava 97% + 4% = 101% — os dois valores terminavam em ",5" e arredondavam pra cima juntos. Agora a sobra do arredondamento e distribuida pra fechar 100 certinho.',
      },
    ],
  },
  {
    versao: '6.6',
    data: '2026-09-27',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'No parcial, a bordadura SOMA ao que voce pulverizou',
        texto: 'O campo perguntava "quanto voce percorreu hoje" e descontava a bordadura de dentro desse numero. So que o piloto le o numero do controle da DJI, que e o PULVERIZADO: quem digitava 2 e 1 esperava 3 ha entregues e via 1. Agora a pergunta e "quanto voce pulverizou hoje" e a bordadura soma — pulverizado + bordadura e o pedaco do talhao resolvido hoje. Quem marca "Fiz o talhao todo" segue como antes, com a bordadura saindo de dentro da area do talhao.',
      },
      {
        tipo: 'melhoria',
        titulo: 'A barra do talhao mostra hectare e percentual',
        texto: 'Cada faixa passou a mostrar o percentual dentro da propria cor e, na legenda, o hectare junto com o percentual. No rodape entrou o total entregue — o numero que o piloto procurava e nao existia em lugar nenhum da tela. Faixa pequena demais pra arredondar mostra "<1%" em vez de "0%", que parecia erro de conta.',
      },
      {
        tipo: 'correcao',
        titulo: 'Exportar a Sequencia voltou a funcionar',
        texto: 'Os botoes de PDF e WhatsApp da tela Sequencia davam erro e nao geravam nada. Junto, nomes com travessao (como "CAMBUI II - ANGATUBA") saiam sem o traco no PDF, porque a fonte padrao nao tem esse caractere.',
      },
    ],
  },
  {
    versao: '6.5',
    data: '2026-09-27',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Exportar a Sequencia em PDF e WhatsApp',
        texto: 'A tela Sequencia ganhou os dois botoes. O PDF sai no formato da planilha que a operacao ja usava: uma faixa por modalidade, cada fazenda numa linha com talhoes, area, realizado, em aberto e percentual, fechamento de cada grupo e total geral no rodape. O WhatsApp manda o mesmo conteudo em texto, com uma barra de avanco e um icone por fazenda (concluida, executando ou na fila), e leva o PDF anexado junto. Os dois exportam exatamente o que esta na tela — se voce escolheu fazendas, vao so elas.',
      },
    ],
  },
  {
    versao: '6.4',
    data: '2026-09-27',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'Finalizar voo: um botao so, e agora com desenho',
        texto: 'Acabou a escolha entre "Finalizar" e "Finalizado Parcial" — o parcial ainda ficava escondido num menu de tres pontinhos. Agora e um botao so. Ao finalizar, a primeira coisa que aparece e a pergunta "Fiz o talhao todo", ja marcada. Marcada: voce so informa a bordadura e o talhao fecha. Desmarcada: informa quanto percorreu hoje, e o resto fica pra outro voo.',
      },
      {
        tipo: 'novo',
        titulo: 'Desenho do talhao na hora de finalizar',
        texto: 'Entrou uma barra com tres faixas que sempre somam o talhao inteiro: verde e o que foi PULVERIZADO, amarelo e a BORDADURA e listrado e o que FALTA. Ela responde a duvida que mais confundia: a bordadura conta como talhao entregue, so nao recebeu produto. Antes isso era texto; agora da pra ver. A barra muda enquanto voce digita, entao erro de preenchimento aparece na hora — se o desenho nao fechar o talhao, tem numero errado.',
      },
    ],
  },
  {
    versao: '6.3',
    data: '2026-09-27',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Menu Sequencia',
        texto: 'Nova tela em Voos & Operacoes > Sequencia, pra montar a rodada de trabalho. Escolha o periodo (ultimo dia, 7 dias, 15 dias ou personalizado), marque as fazendas que entram e acompanhe, por modalidade, quantos talhoes, quanta area, quanto ja saiu e quanto falta — com o percentual de cada fazenda, o total de cada modalidade e o geral. Cada fazenda mostra o status: Executando quando teve voo no periodo, Sequencia quando foi escolhida e ainda nao comecou, Concluida quando fechou. A contagem de talhoes mostra o total e, em verde, quantos foram trabalhados no periodo.',
      },
      {
        tipo: 'novo',
        titulo: 'Cadastro de culturas',
        texto: 'Entrou a aba Culturas no Inventario. Antes a lista era fixa no codigo e, pior, eram DUAS listas diferentes: o app do piloto tinha 14 culturas e a calculadora do painel tinha 8. Agora e um cadastro so, usado pelos dois. Da pra incluir, renomear, desativar e definir a ordem em que aparecem pro piloto. As 14 que ja existiam foram carregadas na mesma ordem de antes.',
      },
    ],
  },
  {
    versao: '6.2',
    data: '2026-09-27',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'Data em branco no Relatorio do Periodo = todo o historico',
        texto: 'Antes, gerar sem preencher as datas dava o aviso "Escolha o periodo" e nao saia nada. Agora campo em branco quer dizer sem limite: deixando os dois vazios entra todo o historico da fazenda, e a tela avisa isso em verde. Da pra preencher so um lado tambem — so o DE traz dali em diante, so o ATE traz tudo ate aquela data.',
      },
    ],
  },
  {
    versao: '6.1',
    data: '2026-09-27',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Atalho "Todo o periodo" no Relatorio do Periodo',
        texto: 'Entrou o botao "Todo o periodo" junto de Ultimos 7d, 30d e Mes atual. Ele comeca no primeiro voo daquela fazenda, entao pega tudo sem voce precisar saber a data e digitar na mao. Faz diferenca em fazenda que ficou parada um tempo: a ESTIVA, por exemplo, tem 12 voos e nenhum deles cai dentro dos ultimos 30 dias.',
      },
    ],
  },
  {
    versao: '6.0',
    data: '2026-09-27',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'Fazenda mostrava porcentagem menor que a do relatorio',
        texto: 'A GLEBA B aparecia com 73% na lista de Fazendas e 99,99% no relatorio da mesma fazenda. O relatorio estava certo: a lista ignorava os voos em Finalizado Parcial, e havia um voo assim com 52,74 ha aplicados. Voo parcial aplicou area de verdade — o piloto voou, o produto saiu, so nao terminou o talhao naquele dia. Agora ele conta em todo lugar que mede area, progresso ou horas: lista de fazendas, dashboard, area do periodo e horas por drone. So nao conta na notificacao de "finalizou um voo", que e evento e nao medida. Alguns numeros do dashboard vao SUBIR por isso — estavam menores que a realidade.',
      },
    ],
  },
  {
    versao: '5.9',
    data: '2026-09-25',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Medir area e distancia no mapa',
        texto: 'No menu do mapa entraram "Medir area (hectares)" e "Medir distancia". Funciona pela mira do centro: arraste o mapa ate o canto que quer marcar e toque em "Marcar ponto na mira" — no celular, mirar e mais preciso que acertar o dedo na tela. A area aparece em hectares com o perimetro, e a distancia em metros ou km, atualizando a cada ponto. Tem Desfazer, e o desenho acompanha zoom e rotacao. So aparece com o mapa calibrado, porque sem calibracao a conta seria inventada.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Altitude do GPS no mapa',
        texto: 'A altitude aparece junto da distancia ate a mira. Vem com "~" de proposito: a altitude do GPS de celular erra dezenas de metros, bem mais que a posicao no plano, entao serve de referencia e nao para decisao.',
      },
      {
        tipo: 'correcao',
        titulo: 'GPS deslocado ao reaproveitar um mapa ja usado',
        texto: 'Quando o mapa da fazenda era trocado por um novo, o celular continuava desenhando o mapa ANTIGO — e a bolinha do GPS saia fora do lugar. Subir o mapa na hora funcionava porque ali o arquivo novo estava em memoria. A causa: o arquivo no servidor tem caminho fixo e o mapa guardado no aparelho era identificado so pela fazenda, entao trocar o mapa nao invalidava nada. Agora cada envio gera uma versao e o aparelho busca o arquivo certo. Os mapas ja guardados vao ser baixados de novo na primeira abertura, o que ja corrige quem esta com mapa errado hoje.',
      },
      {
        tipo: 'novo',
        titulo: 'Apagar o mapa do aparelho',
        texto: 'No menu do mapa entrou "Apagar mapa do aparelho", pra liberar espaco no celular depois que o servico acaba. O mapa continua guardado no sistema e e baixado de novo na proxima vez que abrir. Trocar o mapa tambem passa a limpar sozinho as versoes antigas, que antes ficavam ocupando espaco pra sempre.',
      },
      {
        tipo: 'correcao',
        titulo: 'Coordenada da mira e centro do mapa errados no mapa da fazenda',
        texto: 'No mapa vindo do cadastro da fazenda, a leitura de coordenada da mira saia corrompida e o centro do mapa dava resultado invalido. Os limites do mapa vem do banco como texto, e em JavaScript somar texto com numero junta os dois em vez de somar — "-22,80481" + 0,007 virava "-22,804810,007". O mapa carregado direto do aparelho nunca teve isso, porque ali os numeros vem do proprio arquivo.',
      },
    ],
  },
  {
    versao: '5.8',
    data: '2026-09-25',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'Finalizado Parcial: da pra ver o saldo e fechar o talhao',
        texto: 'Ao retomar um voo parcial, o campo se chamava AREA FEITA ATE AGORA e o piloto entendia que era o total do talhao. So que ele so aceita o saldo daquele voo — quem digitava 100 num talhao de 100 via o numero virar 65 sem nenhuma explicacao. Agora o campo se chama AREA FEITA NESTE VOO, aparece em cima quanto o talhao tem, quanto ja foi aplicado antes e qual o saldo, e embaixo a soma acumulada com um visto verde quando o talhao fecha. Se o numero digitado passar do saldo, a tela diz que cortou e por que. E entrou o botao "Fiz o talhao todo", que preenche o saldo inteiro de uma vez.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Pincel da marcacao de foto mais grosso',
        texto: 'O traco fino saia com 0,3 mm no PDF impresso, quase invisivel. Agora sao tres espessuras (Fino, Medio e Grosso), o padrao e o Medio, e a espessura acompanha o tamanho da foto — antes o mesmo traco ficava fino numa foto grande e grosso numa pequena.',
      },
    ],
  },
  {
    versao: '5.7',
    data: '2026-09-23',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'As fotos do Relatorio do Periodo agora ficam guardadas',
        texto: 'Antes as fotos so existiam enquanto o modal estava aberto: fechou, perdeu, e pra reemitir o relatorio era preciso escolher tudo de novo. Agora cada foto e salva assim que voce escolhe, fica vinculada aquela fazenda e volta sozinha na proxima emissao. O X remove de vez. As fotos sao reduzidas antes de subir — uma foto de celular de 4 MB vira cerca de 260 KB, sem perda visivel no PDF, que era o cuidado que faltava pra nao repetir o estouro de banda de agosto.',
      },
    ],
  },
  {
    versao: '5.6',
    data: '2026-09-23',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'Lista de fazendas errada no app do piloto',
        texto: 'Dois pilotos viram listas erradas: um enxergou TODAS as fazendas mesmo com 4 talhoes atribuidos, e outro nao viu NENHUMA. Eram dois lados do mesmo problema — o app decidia a permissao antes dos dados chegarem. Lista de atribuicao vazia significa "sem restricao, ve tudo", entao enquanto a consulta nao voltava (ou o piloto estava sem sinal) o app liberava tudo. E quem tinha fazenda cadastrada ha poucos dias nao a via, porque o aparelho ainda tinha a lista antiga guardada. Agora a permissao tem memoria propria no aparelho, e o app so libera a lista inteira quando confirma que o piloto realmente nao tem restricao. Quando a fazenda atribuida nao chega no aparelho, aparece um aviso com botao de atualizar, em vez de a tela ficar em branco sem explicacao.',
      },
      {
        tipo: 'novo',
        titulo: 'Filtro de situacao dos talhoes na atribuicao',
        texto: 'Na coluna de talhoes entrou o filtro Todos / Pendentes / Feitos, com a contagem em cada botao. Pendentes e a lista que interessa na hora de distribuir servico; Feitos serve pra conferir o que ja saiu.',
      },
    ],
  },
  {
    versao: '5.5',
    data: '2026-09-22',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'Atribuicao de pilotos com cara nova',
        texto: 'A tela ganhou os tres passos no topo (Piloto, Fazenda, Talhoes) mostrando onde voce esta, busca nas tres colunas, avatar com as iniciais de cada piloto, e cadeado nas etapas ainda bloqueadas. A coluna da fazenda mostra a area total e quantos outros pilotos respondem por ela; a dos talhoes tem o rodape com "X de Y selecionados" e a area somada. Embaixo, um resumo do que esta atribuido. O "Fazenda inteira" saiu da coluna do meio e virou a primeira linha da coluna de talhoes, que e onde a decisao acontece.',
      },
      {
        tipo: 'novo',
        titulo: 'Filtrar fazendas por situacao na atribuicao',
        texto: 'A coluna da fazenda ganhou tres filtros: Todas, Deste piloto (pra revisar o que alguem ja tem sem rolar 60 fazendas) e Sem piloto, que mostra no proprio botao quantas ficaram de fora — a pergunta que ninguem conseguia responder olhando a lista inteira.',
      },
      {
        tipo: 'novo',
        titulo: 'Marcar talhoes em lote e ver o que ja foi aplicado',
        texto: 'Cada talhao agora mostra se ja esta FEITO ou PARCIAL no ciclo atual, usando a mesma conta do relatorio do cliente (inclusive o rateio de voo que cobriu varios talhoes). E dao pra marcar em lote: Marcar todos, Limpar, e So pendentes — que marca de uma vez apenas os talhoes que ainda faltam aplicar, que e o caso normal de atribuicao. Com a busca ativa, os botoes agem so nos talhoes visiveis.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Tudo salva sozinho, sem botao de confirmar',
        texto: 'Cada caixinha marcada grava na hora, e o rodape mostra "Salvo automaticamente". Nao existe botao de confirmar de proposito: numa tela de marcar caixinha, o que se perde por esquecer de confirmar custa mais do que a confirmacao protege.',
      },
    ],
  },
  {
    versao: '5.4',
    data: '2026-09-21',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'Fazenda pronta aparecia como Parcial com a barra em 100%',
        texto: 'FAZENDA ALAMBARI e MONTE ALTO mostravam o selo Parcial com a barra cheia em 100%. Duas causas. A primeira: faltavam 0,01 ha (100 m2) na ALAMBARI e o selo exigia 100% exato, entao sobra de arredondamento segurava a fazenda em Parcial pra sempre. Agora vale uma tolerancia de 0,05 ha. A segunda: a barra e o % ja somavam a bordadura, mas os hectares ao lado mostravam so a area aplicada — por isso "342,5 / 367,7" aparecia junto de "100%" sem fechar. Agora os dois usam a mesma base (aplicada + bordadura), e passando o mouse aparece a divisao entre as duas.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Tamanho da gota tambem vem do cadastro do drone',
        texto: 'O bloco PARAMETROS DE APLICACAO do drone ganhou TAMANHO DA GOTA (micras), junto de velocidade, altura, faixa e vazao. Ao escolher o drone, o piloto ja encontra os cinco preenchidos no Passo 3.',
      },
    ],
  },
  {
    versao: '5.3',
    data: '2026-09-21',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'Campos do drone e do produto sumiam ao reabrir o cadastro',
        texto: 'Os parametros do drone (velocidade, altura, faixa, vazao) e a FUNCAO/CLASSE do produto salvavam no banco, mas voltavam em branco ao reabrir o cadastro — parecia que nao tinham sido salvos. O formulario montava uma lista fixa de campos e descartava esses. Agora eles aparecem preenchidos. Quem ja tinha cadastrado os parametros nao perdeu nada: o dado estava la o tempo todo.',
      },
    ],
  },
  {
    versao: '5.2',
    data: '2026-09-21',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Atribuicao de pilotos em 3 colunas, ate o talhao',
        texto: 'Fazendas & Clientes > Equipes virou uma tela de tres colunas: escolhe o piloto, depois a fazenda, e marca a fazenda inteira ou so os talhoes dele. A mesma fazenda pode ter varios pilotos, cada um com os seus talhoes — a coluna do meio mostra quantos outros pilotos respondem por ela, e a dos talhoes mostra quem mais divide o mesmo talhao. Marcar a fazenda inteira vale tambem pros talhoes cadastrados depois. O Kanban e a visao por Times sairam.',
      },
      {
        tipo: 'novo',
        titulo: 'Parametros padrao por drone',
        texto: 'No cadastro do drone (Inventario) entrou o bloco PARAMETROS DE APLICACAO: velocidade, altura, faixa e vazao. Ao escolher o drone, o piloto ja encontra os quatro preenchidos no Passo 3, e pode alterar. Em branco, continua valendo o padrao geral de Configuracoes do Sistema — o do drone e mais especifico e ganha dele.',
      },
      {
        tipo: 'novo',
        titulo: 'Excluir fazendas em lote',
        texto: 'Na Visao Geral de Fazendas apareceu uma caixinha por linha e o botao Excluir selecionadas. O "marcar todas" respeita o filtro e a busca ativos. Antes de apagar, a confirmacao mostra quantos talhoes vao junto (eles somem com a fazenda) e quantos voos ficam sem cadastro — os voos continuam em Relatorios, mas o consolidado daquela fazenda deixa de calcular progresso.',
      },
    ],
  },
  {
    versao: '5.1',
    data: '2026-09-21',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Produtos padrao por fazenda',
        texto: 'No cadastro da fazenda (Fazendas & Clientes) entrou o bloco PRODUTOS PADRAO: escolha os produtos que aquela fazenda usa e a dose de cada um. Ao selecionar a fazenda, o piloto ja encontra tudo preenchido no Passo 2 — e pode trocar, ajustar a dose ou remover normalmente, e so um ponto de partida. A dose vem sozinha do cadastro do produto quando voce escolhe, mas da pra ajustar ali: e a dose daquela fazenda, que nem sempre e a mesma do inventario. Fazenda sem produtos padrao continua como antes, com o campo em branco.',
      },
    ],
  },
  {
    versao: '5.0',
    data: '2026-09-20',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Varias fotos no Relatorio do Periodo',
        texto: 'O campo de foto da fazenda agora aceita quantas fotos voce quiser: da pra escolher varias de uma vez, e cada clique em "Adicionar mais fotos" acrescenta sem perder as que ja estavam. As miniaturas aparecem numeradas e cada uma tem o X pra remover. No PDF elas saem numa grade na pagina "Geral da Fazenda", sem legenda. Se escolher "Na pagina 1", a capa continua enxuta com uma foto so ao lado do mapa e as demais vao pra pagina de fotos. Passando de 10 fotos, o relatorio abre uma folha de continuacao.',
      },
    ],
  },
  {
    versao: '4.9',
    data: '2026-09-20',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Ordenar e filtrar a lista de Relatorios de Voo',
        texto: 'Clique no cabecalho de qualquer coluna (Cliente, Fazenda, Talhao, Piloto, Drone, Status, Data, Tempo ou Custo) pra ordenar; clique de novo pra inverter. Entrou tambem um filtro por Talhao ao lado dos outros — digitando "002" acha todos os 002-xx. Voo sem o dado da coluna (sem tempo calculado, sem despesa, sem talhao) fica sempre no fim da lista, nas duas direcoes: ordenando por menor tempo o que interessa e o voo mais curto, nao um bloco de linhas em branco na frente.',
      },
      {
        tipo: 'melhoria',
        titulo: 'A lista de voos passa a mostrar a data do voo',
        texto: 'A coluna DATA e o filtro De/Ate usavam a data em que o registro foi criado, nao a do voo. Eram a mesma coisa ate a data virar editavel — hoje 25 dos 179 voos ja tem as duas diferentes, ate 3 dias. Agora os dois usam a data de inicio do voo, a mesma que manda no consolidado da fazenda, no dashboard e no relatorio do periodo. Corrigir a data de um voo passa a mover ele na lista tambem.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Talhoes em ordem em todas as listas',
        texto: 'Os talhoes sao uma mistura: a maioria vem zerada a esquerda (001-01 a 037-01), mas tem TALHAO 01 a 06 e alguns com nome livre. Em ordem de texto, TALHAO 10 vinha antes de TALHAO 2, e o " 017-01" (cadastrado com um espaco na frente) pulava pro topo de toda lista. Agora a ordem e natural em todas as telas, e os talhoes de um voo saem em ordem em vez da ordem de clique.',
      },
    ],
  },
  {
    versao: '4.8',
    data: '2026-09-19',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'Data e hora do voo agora sao editaveis',
        texto: 'No Editar Relatorio apareceu a secao Data e Hora, com inicio e fim do voo. E a data de inicio que coloca o voo no periodo — ela manda no filtro de datas, no consolidado da fazenda e no dashboard — e a diferenca entre as duas e o tempo de voo. Se o fim ficar antes do inicio, a tela avisa antes de salvar.',
      },
    ],
  },
  {
    versao: '4.7',
    data: '2026-09-15',
    itens: [
      {
        tipo: 'novidade',
        titulo: 'Log de Atividades (Desenvolvedor)',
        texto: 'Nova tela em Desenvolvedor > Log de Atividades, so para admin: mostra quem entrou no app e o que cada um usou, com filtro de periodo, por pessoa e por funcionalidade. Serve para medir o que esta sendo usado de verdade antes de decidir onde investir. O registro comecou em 15/09/2026 — datas anteriores nao tem dados.',
      },
    ],
  },
  {
    versao: '4.6',
    data: '2026-09-13',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'Acesso aos dados operacionais agora respeita o perfil',
        texto: 'Sete tabelas — despesas, viagens, veículos, manutenções, agendamentos, estoque e registro de localização — estavam liberadas para qualquer um que tivesse o endereço do sistema, mesmo sem entrar. Agora cada uma respeita o perfil de quem pede: o piloto enxerga o que é dele, admin e supervisor enxergam tudo, e quem não está logado não enxerga nada. Nada muda no dia a dia de quem usa o app — cada tela continua mostrando exatamente o que mostrava.',
      },
    ],
  },
  {
    versao: '4.5',
    data: '2026-09-13',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'App parou de rebaixar a mesma foto várias vezes',
        texto: 'Cada tela que mostrava uma foto pedia um endereço novo pro Supabase, e endereço novo faz o navegador baixar tudo de novo. Rolar uma lista, reabrir um relatório ou gerar o consolidado duas vezes rebaixava as mesmas imagens: 16,67 GB de tráfego num mês com 590 MB de fotos guardadas — cada arquivo desceu 28 vezes. Foi isso que estourou a cota e derrubou o app em agosto. Agora o endereço é reaproveitado e a segunda visualização não custa tráfego nenhum.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Fotos mais leves, sem perder nada no relatório',
        texto: 'A foto agora é guardada com até 1280px e cerca de 400 KB, em vez de 1920px e 1 MB. No PDF ela sai com 7 a 13 cm de largura, o que a 200 dpi pede uns 1000px — o que foi cortado era detalhe que nunca chegava ao papel, mas pesava em toda visualização. O piloto não muda nada no que faz.',
      },
    ],
  },
  {
    versao: '4.4',
    data: '2026-09-11',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Ordenar a lista de fazendas',
        texto: 'Em Fazendas & Clientes → Visão Geral dá pra ordenar por fazenda, progresso, área ou data do ciclo, crescente ou decrescente. Clique no cabeçalho da coluna na tabela, ou use o seletor ao lado de Tabela/Cards — que também funciona no modo Cards e no celular, onde a tabela rola pro lado. Fazenda sem talhão cadastrado e fazenda sem ciclo iniciado ficam sempre no fim da lista, nas duas direções: ordenando por progresso crescente o que interessa é quem tem menos avanço, não um bloco de linhas sem dado na frente.',
      },
    ],
  },
  {
    versao: '4.3',
    data: '2026-09-08',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'Bordadura volta a sair de dentro da área feita',
        texto: 'A bordadura é lançada como parte do que o piloto percorreu, não ao lado dela: percorreu 20 ha e 5 foram bordadura, então aplicou 15. Essa conta chegou a ser invertida por engano e o relatório passou a somar a bordadura por fora. Voltou ao certo. Junto, a linha de áreas passou a abrir o PERCORRIDO em vez do escopo do voo: onde saía Tot 23,47 · Bord 5,00 · Aplic 20,00 — e 23,47 era o saldo que o piloto pegou, não o que ele voou — agora sai Tot 20,00 · Bord 5,00 · Aplic 15,00, com os três números fechando entre si. Vale no PDF, no Word e no texto do WhatsApp. No Passo 5 o piloto passa a ver os três enquanto digita.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Relatório da fazenda inteiro na horizontal',
        texto: 'A primeira página era a única em pé: quem abria o PDF girava a tela nela e desgirava na seguinte. Agora o documento todo sai deitado. Deitada, a folha ganha largura e perde altura, então o resumo passou de duas para três colunas — talhões, pilotos e insumos lado a lado — e a barra de avanço virou o quinto cartão da linha de indicadores. Nada saiu do relatório, só mudou de lugar. Na página de fotos, a imagem da fazenda e o mapa também ficam lado a lado.',
      },
      {
        tipo: 'correcao',
        titulo: 'Nome comprido escrevia por cima da assinatura',
        texto: 'Na faixa de assinatura do relatório de voo, nome que passava de 55mm vazava por cima do texto ao lado — acontecia com PAULO HENRIQUE SERRA MUNIZ e com ISAEL MATEUS SERRA MUNIZ. Agora a letra diminui o quanto precisar para caber, em vez de cortar ou invadir.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Texto do WhatsApp mostra só o que aquele piloto fez',
        texto: 'Num talhão dividido entre duas frentes, a linha de áreas trazia o tamanho cadastrado ao lado ("Talhão 50,87 ha | Neste voo 39,17 ha") e o cliente lia o número maior como pendência daquele piloto. Agora sai só o voo: Tot 39,17 | Bord 1,37 | Aplic 37,80 — e os três fecham entre si. Quem soma o montante do talhão é o relatório consolidado da fazenda.',
      },
      {
        tipo: 'correcao',
        titulo: 'Talhão continuado por outro piloto vinha com a área cheia',
        texto: 'Quem pegava um talhão já iniciado herdava o escopo inteiro do primeiro piloto — um talhão de 50,87 ha com 11,7 já feitos abria de novo com 50,87. Agora o campo ÁREA já vem com o saldo (39,17 no exemplo), e a lista de talhões mostra em destaque quanto falta, não o tamanho total. O atalho "Continuar (nome do piloto)" saiu: cada frente lança o que fez, e o consolidado soma.',
      },
      {
        tipo: 'correcao',
        titulo: 'Avanço da fazenda não chegava a 100%',
        texto: 'A barra de avanço media só a área pulverizada, então uma fazenda com todos os talhões fechados parava em 94% por causa da bordadura. Agora o avanço mede a área coberta (aplicada + bordadura) e o resumo mostra as duas parcelas separadas.',
      },
      {
        tipo: 'correcao',
        titulo: 'Bordadura estava sendo descontada duas vezes',
        texto: 'A área aplicada de um voo já vem sem a bordadura — ela é lançada à parte. O sistema descontava de novo no PDF, no texto do WhatsApp e na baixa de estoque, então saía menos hectare e menos produto do que o piloto usou de fato, e o talhão aparecia como parcial mesmo estando fechado. Agora os números fecham: aplicada + bordadura = a área do voo. Basta gerar o relatório de novo.',
      },
      {
        tipo: 'novo',
        titulo: 'Coluna de talhão na lista de relatórios',
        texto: 'Em Administrativo & Financeiro → Relatórios, o talhão agora aparece em coluna própria, sem precisar abrir o detalhe de cada voo.',
      },
    ],
  },
  {
    versao: '4.2',
    data: '2026-09-05',
    itens: [
      {
        tipo: 'melhoria',
        titulo: 'Mapa do relatório com imagem de satélite',
        texto: 'O mapa da fazenda no relatório consolidado agora sai sobre imagem de satélite, com os trajetos por cima. Dá pra usar os KML dos próprios voos ou enviar arquivos na hora de gerar — um KML com a fazenda inteira ou vários, um por talhão, dá no mesmo. Sem internet, o mapa sai como desenho: o relatório nunca fica sem ele.',
      },
      {
        tipo: 'correcao',
        titulo: 'Talhão que só deixou bordadura estava saindo como parcial',
        texto: 'A área aplicada já desconta a bordadura, então um talhão percorrido por inteiro aparecia com área menor que a cadastrada e era marcado PARCIAL. Agora bordadura conta como coberto: se só ela ficou, o talhão está FINALIZADO.',
      },
      {
        tipo: 'novo',
        titulo: 'Voo compartilhado entre dois pilotos',
        texto: 'No Passo 1 o piloto escolhe se vai cobrir o talhão sozinho ou dividido com outra frente. Em compartilhado, o campo ÁREA passa a ser a parcela dele — não o talhão inteiro —, e é ela que o relatório usa pra dividir a área entre os pilotos. Quem termina em Finalizado Parcial vira compartilhado automaticamente, porque o saldo vai sobrar pra outra frente. No relatório, o talhão dividido aparece com "2 frentes" ao lado do nome.',
      },
      {
        tipo: 'correcao',
        titulo: 'Erro ao salvar edição com vírgula decimal',
        texto: 'Digitar uma área como "12,06" no painel derrubava o salvamento com erro do banco. Nos campos que aceitavam era pior: salvava e o sistema lia 12, perdendo os centavos sem avisar. Agora vírgula e ponto valem os dois.',
      },
      {
        tipo: 'correcao',
        titulo: 'Voo parcial ficava de fora do relatório da fazenda',
        texto: 'O consolidado só considerava voo finalizado, então o hectare aplicado em Finalizado Parcial não entrava e o avanço da fazenda parecia menor do que era. Agora os dois contam.',
      },
      {
        tipo: 'melhoria',
        titulo: 'Tabela de talhões mostra total, aplicada e bordadura',
        texto: 'A tabela do consolidado ganhou as colunas Área Total e Bordadura, e o status passou a distinguir FINALIZADO de PARCIAL pela área coberta — não pelo rótulo do voo. Ao gerar o relatório dá pra escolher se os talhões não iniciados entram na tabela, com o status NÃO INICIADO.',
      },
      {
        tipo: 'novo',
        titulo: 'Relatório consolidado abre com um resumo executivo',
        texto: 'A primeira página do relatório da fazenda deixou de ser uma folha de rosto e virou um painel: área aplicada, volume, vazão média e tempo total em destaque, barra de avanço da fazenda, balanço de talhões com os pendentes, rendimento por piloto e equipamento, e o balanço de insumos do período. As páginas seguintes seguem com o detalhe de cada voo, como antes.',
      },
      {
        tipo: 'novo',
        titulo: 'Função / classe do produto',
        texto: 'O cadastro de produtos ganhou o campo Função / Classe (Herbicida, Adjuvante, Fungicida...). Ele aparece na tabela de insumos do relatório consolidado. Produto sem classe preenchida sai com "—".',
      },
      {
        tipo: 'novo',
        titulo: 'Dados cadastrais da empresa no rodapé',
        texto: 'Configurações → Dados da Empresa agora guarda razão social, CNPJ, cidade/UF e os registros MAPA e ANAC, que passam a sair no rodapé do relatório consolidado. O que ficar em branco simplesmente não é impresso.',
      },
    ],
  },
  {
    versao: '4.1',
    data: '2026-09-04',
    itens: [
      {
        tipo: 'correcao',
        titulo: 'Área somava em dobro no relatório consolidado',
        texto: 'Quando o mesmo talhão era trabalhado por mais de um piloto, cada voo carregava a área do talhão inteiro e o consolidado somava o dobro — um talhão de 15,26 ha aparecia com 30,52. Agora as parcelas de cada talhão nunca ultrapassam o tamanho cadastrado, e o resumo da fazenda passou a bater com a tabela de talhões.',
      },
      {
        tipo: 'novo',
        titulo: 'Área feita e bordadura editáveis no painel',
        texto: 'É a área FEITA que o relatório usa pra calcular dose, produto e o consolidado. Em voo antigo ela vem vazia, e aí o sistema assume o talhão inteiro. Agora dá pra preencher no painel — é o que faz a divisão por piloto sair correta num talhão dividido entre dois.',
      },
      {
        tipo: 'novo',
        titulo: 'Produtos aplicados podem ser corrigidos no painel',
        texto: 'Quando o piloto finaliza o voo sem preencher o produto, o PDF saía com a seção vazia e não havia como completar. Agora o admin edita a lista de produtos e a dose, e reemite o relatório.',
      },
      {
        tipo: 'novo',
        titulo: 'Enquadrar e aproximar a foto do mapa',
        texto: 'Botão "Enquadrar" na edição do relatório: corta e aproxima a imagem do mapa antes de salvar, pra o talhão ficar legível no PDF. É o mesmo editor que o app do piloto já usa.',
      },
      {
        tipo: 'correcao',
        titulo: 'Datas do relatório do período',
        texto: 'O cabeçalho e o nome do arquivo mostravam o intervalo escolhido no filtro, mesmo que fosse bem maior que o período real. Agora mostram a data do primeiro e do último voo que de fato aconteceram.',
      },
    ],
  },
  {
    versao: '4.0',
    data: '2026-08-29',
    itens: [
      {
        tipo: 'novo',
        titulo: 'Calendário na Agenda',
        texto: 'A Agenda ganhou uma visão de calendário, além da lista de sempre. O mês inteiro aparece de uma vez, cada agendamento vira uma etiqueta colorida por piloto, e clicar num dia já abre o planejamento daquela data com o formulário preenchido. Só no painel do admin.',
      },
      {
        tipo: 'novo',
        titulo: 'Esta tela de Novidades',
        texto: 'Um lugar pra acompanhar o que mudou em cada versão, sem precisar perguntar.',
      },
      {
        tipo: 'correcao',
        titulo: 'Versão do app estava errada no painel',
        texto: 'O rodapé do painel admin mostrava v3.8 enquanto a tela de login já dizia v4.0. Agora os dois leem do mesmo lugar e não têm como divergir de novo.',
      },
    ],
  },
]
