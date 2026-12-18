// Geração solar da casa pela Open API v1 da Growatt (cabeçalho "token"). Devolve { hoje, mes } em kWh.
const BASE = 'https://openapi.growatt.com/v1/';

async function growatt(caminho, token) {
  const r = await fetch(BASE + caminho, { headers: { token } });
  if (!r.ok) throw new Error(`HTTP ${r.status} em ${caminho.split('?')[0]}`);
  const j = await r.json();
  if (j.error_code !== 0) throw new Error(`erro ${j.error_code} em ${caminho.split('?')[0]}: ${j.error_msg || ''}`);
  return j.data;
}
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : undefined; };

export async function obterSolar(agora = new Date()) {
  const token = process.env.SOLAR_TOKEN;
  if (!token) return null;
  const lista = await growatt('plant/list', token);
  const id = lista?.plants?.[0]?.plant_id;
  if (!id) throw new Error('nenhuma usina na conta Growatt');
  const erros = [];
  // 1) Resumo da usina (algumas contas não têm permissão: erro 10011).
  try {
    const d = await growatt(`plant/data?plant_id=${id}`, token);
    const r = { hoje: num(d?.today_energy), mes: num(d?.monthly_energy) };
    if (r.hoje !== undefined && r.mes !== undefined) return r;
  } catch (e) { erros.push(e.message); }
  // 2) Histórico de energia: dias do mês (máx. 7 por consulta) e o mês corrente.
  const dia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora);
  const hist = async (ini, fim, unidade) => (await growatt(`plant/energy?plant_id=${id}&start_date=${ini}&end_date=${fim}&time_unit=${unidade}&perpage=100`, token))?.energys || [];
  let hoje, mes;
  try { hoje = num((await hist(dia, dia, 'day')).find(e => e.date === dia)?.energy); } catch (e) { erros.push(e.message); }
  try { mes = num((await hist(dia.slice(0, 8) + '01', dia, 'month')).find(e => String(e.date).startsWith(dia.slice(0, 7)))?.energy); } catch (e) { erros.push(e.message); }
  if (hoje === undefined && mes === undefined) throw new Error(erros.join(' | ') || 'sem dados de energia');
  return { hoje, mes, avisos: erros.join(' | ') || undefined };
}
