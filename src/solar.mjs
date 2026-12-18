// Geração solar da casa pela Open API v1 da Growatt (cabeçalho "token"). Devolve { hoje, mes } em kWh.
const BASE = 'https://openapi.growatt.com/v1/';

async function growatt(caminho, token, corpo) {
  const r = await fetch(BASE + caminho, corpo ? { method: 'POST', headers: { token }, body: new URLSearchParams(corpo) } : { headers: { token } });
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
  const p0 = lista?.plants?.[0] || {};
  const daLista = `lista: ${Object.keys(p0).filter(k => !/name|city|country|lat|lon|address|image|peak|locale|create|operator|user/i.test(k)).join(',')}`;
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
  if (hoje !== undefined || mes !== undefined) return { hoje, mes, avisos: erros.join(' | ') || undefined };
  // 3) Direto do inversor (a permissão às vezes vale só para o aparelho).
  const LEITURA = { 1: ['device/inverter/last_new_data', 'device_sn', false], 4: ['device/max/max_last_data', 'max_sn', true],
    5: ['device/mix/mix_last_data', 'mix_sn', true], 7: ['device/tlx/tlx_last_data', 'tlx_sn', true] };
  try {
    const aparelhos = (await growatt(`device/list?plant_id=${id}&page=&perpage=`, token))?.devices || [];
    for (const a of aparelhos) {
      const l = LEITURA[a.type];
      if (!l) { erros.push(`aparelho tipo ${a.type} sem leitura`); continue; }
      try {
        let d = l[2] ? await growatt(l[0], token, { [l[1]]: a.device_sn }) : await growatt(`${l[0]}?${l[1]}=${a.device_sn}`, token);
        d = d?.[Object.keys(d || {}).find(k => /_data$|^data$/i.test(k) && typeof d[k] === 'object')] || d;
        const campo = re => Object.keys(d || {}).find(k => re.test(k));
        const kh = campo(/^e(ac)?_?today$/i), km = campo(/^e(ac)?_?month$/i);
        erros.push(`tipo ${a.type}: ${Object.keys(d || {}).filter(k => /today|month|total/i.test(k)).join(',')}`);
        if (kh || km) return { hoje: num(d[kh]), mes: num(d[km]), avisos: erros.join(' | ') };
      } catch (e) { erros.push(e.message); }
    }
  } catch (e) { erros.push(e.message); }
  if (hoje === undefined && mes === undefined) throw new Error([daLista, ...erros].join(' | '));
  return { hoje, mes, avisos: erros.join(' | ') || undefined };
}
