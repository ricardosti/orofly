// Busca todas as linhas de uma consulta do Supabase, de 1000 em 1000.
//
// O Supabase devolve no máximo 1000 linhas por consulta (o "Max rows" da API) e
// corta o resto sem erro nenhum — só o cabeçalho da resposta avisa ("0-999/*").
// Em 17/12/2026 os talhões passaram de 1000 e os últimos da ordem alfabética
// sumiram de todas as telas, inclusive do app do piloto: o "+ Add" gravava, mas o
// talhão não aparecia, e o mesmo talhão acabou cadastrado três vezes.
//
// Uso — passe uma FUNÇÃO que monta a consulta (cada página é uma requisição nova),
// sem .limit() e com uma ordem que termine numa coluna única:
//
//   const { data, error } = await buscarTodas(() =>
//     supabase.from('talhoes').select('*').order('nome').order('id'))
//
// A ordem precisa desempatar (o 'id' no fim): com empate, o Postgres pode trazer as
// linhas de nome igual numa ordem diferente a cada página, e uma repete enquanto
// outra some.
//
// `limite` corta de propósito (o log mostra as 2.000 ações mais recentes). Erro em
// qualquer página devolve { data: null, error }: quem chama mantém a lista que já
// tinha, em vez de trocar por uma pela metade.

// Igual ao "Max rows" do Supabase. Se um dia baixarem o Max rows pra menos que isso,
// a primeira página volta incompleta e a busca para nela — mantenha os dois juntos.
export const PAGINA_SUPABASE = 1000

export async function buscarTodas(montar, { limite = 100000 } = {}) {
  const linhas = []
  while (linhas.length < limite) {
    const de = linhas.length
    const ate = Math.min(de + PAGINA_SUPABASE, limite) - 1
    const { data, error } = await montar().range(de, ate)
    if (error) return { data: null, error }
    const pagina = data || []
    linhas.push(...pagina)
    if (pagina.length < ate - de + 1) break // página incompleta: acabou
  }
  return { data: linhas, error: null }
}
