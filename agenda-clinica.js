/* =========================================================================
   Agenda própria (clinica.vemconsultai.com.br) no lugar do Shosp.
   (11/12/2026)

   A página de agendamento NÃO muda. Muda só para onde vão os horários e a
   marcação: em vez do Shosp, a agenda da plataforma própria.

   Nasce DESLIGADA. Só passa a valer quando existirem, no painel do Render:
     AGENDA_DESTINO   = clinica
     CLINICA_API_URL  = https://clinica.vemconsultai.com.br
     CLINICA_SITE_KEY = a SITE_API_KEY gerada no Render da plataforma
   Sem isso, o site continua no Shosp exatamente como hoje. Para voltar ao
   Shosp a qualquer momento, basta apagar AGENDA_DESTINO.

   A chave nunca fica neste arquivo: o repositório é público.
   ========================================================================= */
const FUSO = '-03:00'; // São Paulo, o mesmo fuso fixo da plataforma

const base = () => String(process.env.CLINICA_API_URL || 'https://clinica.vemconsultai.com.br').replace(/\/+$/, '');
const ligada = () => process.env.AGENDA_DESTINO === 'clinica' && String(process.env.CLINICA_SITE_KEY || '').length >= 24;

async function chama(metodo, caminho, corpo) {
  const r = await fetch(base() + '/api/publico' + caminho, {
    method: metodo,
    headers: { 'x-site-key': process.env.CLINICA_SITE_KEY || '', 'content-type': 'application/json', accept: 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const txt = await r.text();
  let j = {};
  try { j = txt ? JSON.parse(txt) : {}; } catch (e) { j = { erro: txt.slice(0, 200) }; }
  if (!r.ok) { const e = new Error('Agenda própria ' + r.status + ': ' + (j.erro || '')); e.status = r.status; throw e; }
  return j;
}

// Um instante da plataforma (ISO, UTC) vira o dia e a hora de São Paulo que a página já usa.
function noRelogioSP(iso) {
  const sp = new Date(Date.parse(iso) - 3 * 3600 * 1000).toISOString();
  return { data: sp.slice(0, 10), horario: sp.slice(11, 16) };
}
const inicioDe = (data, horario) => new Date(String(data) + 'T' + String(horario).slice(0, 5) + ':00' + FUSO).toISOString();

/* Mesmo formato que a página recebia do Shosp: { data, horario, codigoHorario }.
   O codigoHorario aqui é o próprio instante do horário. */
async function horarios(dataInicial, dias) {
  const lista = await chama('GET', '/horarios?de=' + encodeURIComponent(dataInicial) + '&dias=' + Math.min(14, Number(dias) || 14));
  return lista.map(v => ({ ...noRelogioSP(v.inicio), codigoHorario: v.inicio }));
}

// Segura o horário enquanto o Pix não é pago (a plataforma solta sozinha se ninguém pagar).
// Com código de indicação, a plataforma confere e devolve o desconto (desconto_centavos).
async function reservar({ marca, paciente, data, horario, codigoIndicacao = null, precoCentavos = null }) {
  return chama('POST', '/reservas', {
    marca: marca === 'clinico' ? 'clinico_geral' : 'consultai',
    inicio: inicioDe(data, horario),
    codigo_indicacao: codigoIndicacao || undefined,
    preco_centavos: precoCentavos || undefined,
    paciente: {
      nome: paciente.nome, cpf: paciente.cpf || null, telefone: paciente.telefone || null,
      email: paciente.email || null, nascimento: paciente.dataNascimento || null,
    },
  });
}

// Pix aprovado: a reserva vira consulta paga e ganha o link da sala do paciente.
async function confirmarPagamento(consultaId, paymentId, valor) {
  const r = await chama('POST', '/reservas/' + encodeURIComponent(consultaId) + '/pagamento', {
    pagamento_id: String(paymentId), valor_centavos: Math.round(Number(valor) * 100) || null,
  });
  return { protocolo: 'CS-' + r.consulta_id, salaUrl: salaUrl(r.codigo_sala) };
}

// Link da sala de um pagamento já confirmado (para o lembrete de 10 minutos).
async function salaDoPagamento(paymentId) {
  const r = await chama('GET', '/pagamentos/' + encodeURIComponent(String(paymentId)));
  return r.codigo_sala ? salaUrl(r.codigo_sala) : '';
}
/* O programa de indicação está ligado na plataforma?        (18/12/2026)
   Perguntar com um código vazio: desligado responde "desligado", ligado
   responde "inválido". Guardado 5 minutos para não pesar na plataforma. */
let memoInd = { em: 0, v: false };
async function indicacaoAtiva() {
  if (!ligada()) return false;
  if (Date.now() - memoInd.em < 5 * 60 * 1000) return memoInd.v;
  try { const r = await chama('POST', '/indicacao/conferir', { codigo: '' }); memoInd = { em: Date.now(), v: r.motivo !== 'desligado' }; }
  catch (e) { memoInd = { em: Date.now() - 4 * 60 * 1000, v: false }; }
  return memoInd.v;
}
const salaUrl = codigo => base() + '/sala/' + encodeURIComponent(codigo);

module.exports = { ligada, indicacaoAtiva, horarios, reservar, confirmarPagamento, salaDoPagamento, inicioDe, noRelogioSP };
