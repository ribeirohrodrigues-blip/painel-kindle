// Geração solar da casa pela Open API v1 da Growatt (cabeçalho "token"). Devolve { hoje, mes } em kWh.
const BASE = 'https://openapi.growatt.com/v1/';

async function growatt(caminho, token) {
  const r = await fetch(BASE + caminho, { headers: { token } });
  if (!r.ok) throw new Error(`Growatt HTTP ${r.status} em ${caminho.split('?')[0]}`);
  const j = await r.json();
  if (j.error_code !== 0) throw new Error(`Growatt erro ${j.error_code} em ${caminho.split('?')[0]}: ${j.error_msg || ''}`);
  return j.data;
}
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : undefined; };

export async function obterSolar(agora = new Date()) {
  const token = process.env.SOLAR_TOKEN;
  if (!token) return null;
  const lista = await growatt('plant/list', token);
  const usina = lista?.plants?.[0];
  if (!usina?.plant_id) throw new Error('nenhuma usina na conta Growatt');
  const d = await growatt(`plant/data?plant_id=${usina.plant_id}`, token);
  const hoje = num(d?.today_energy);
  let mes = num(d?.monthly_energy);
  if (mes === undefined) {
    // Reserva: histórico mensal do ano corrente.
    const dia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora);
    const h = await growatt(`plant/energy?plant_id=${usina.plant_id}&start_date=${dia.slice(0, 4)}-01-01&end_date=${dia}&time_unit=month&perpage=100`, token);
    mes = num(h?.energys?.find(e => String(e.date).startsWith(dia.slice(0, 7)))?.energy);
  }
  console.log(`Solar: hoje ${hoje} kWh · mês ${mes} kWh`);
  // Campos recebidos (só os nomes) ajudam a ajustar se a Growatt mudar o formato.
  return { hoje, mes, campos: Object.keys(d || {}).join(',') };
}
