// Clima de Janaúba-MG: as contas do aplicativo Clima (mistura.mjs); se elas não puderem ser feitas, a previsão pronta do Open-Meteo.
import { FONTES, misturar } from './mistura.mjs';

export const LOCAL = { lat: -15.8025, lon: -43.30889, fuso: 'America/Sao_Paulo' };

// Uma falha passageira do Open-Meteo não pode derrubar a geração inteira: tenta 3 vezes, com até 15 s cada.
export async function json(url, espera = 5000) {
  for (let vez = 1; ; vez++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'painel-kindle/1.0 (projeto pessoal)' }, signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error(`${r.status} em ${url}: ${(await r.text()).slice(0, 300)}`);
      return await r.json();
    } catch (e) {
      if (vez === 3) throw e;
      console.error(`Clima: tentativa ${vez} falhou:`, e.message);
      await new Promise((ok) => setTimeout(ok, espera));
    }
  }
}

const horaLocal = (iso) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: LOCAL.fuso, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));

// Escolhe 7 horários de 3 em 3 horas: a hora atual até :29, a próxima daí em diante.
function escolherHoras(lista) {
  const futuras = lista.filter((h) => h.inicio > Date.now() - 30 * 60 * 1000);
  return futuras.filter((_, i) => i % 3 === 0).slice(0, 7);
}

const WMO = {
  0: ['Céu limpo', 'sol'], 1: ['Predominantemente limpo', 'sol'], 2: ['Parcialmente nublado', 'nuvem-sol'], 3: ['Nublado', 'nuvem'],
  45: ['Neblina', 'neblina'], 48: ['Neblina', 'neblina'],
  51: ['Garoa fraca', 'garoa'], 53: ['Garoa', 'garoa'], 55: ['Garoa forte', 'garoa'], 56: ['Garoa', 'garoa'], 57: ['Garoa', 'garoa'],
  61: ['Chuva fraca', 'garoa'], 63: ['Chuva', 'chuva'], 65: ['Chuva forte', 'chuva'], 66: ['Chuva', 'chuva'], 67: ['Chuva forte', 'chuva'],
  71: ['Neve', 'neve'], 73: ['Neve', 'neve'], 75: ['Neve', 'neve'], 77: ['Neve', 'neve'],
  80: ['Pancadas de chuva', 'chuva'], 81: ['Pancadas de chuva', 'chuva'], 82: ['Pancadas fortes', 'chuva'],
  85: ['Neve', 'neve'], 86: ['Neve', 'neve'],
  95: ['Trovoadas', 'tempestade'], 96: ['Trovoadas com granizo', 'tempestade'], 99: ['Trovoadas com granizo', 'tempestade'],
};
function wmo(code, dia = true) {
  const [desc, ic] = WMO[code] || ['—', 'nuvem'];
  const icone = !dia && ic === 'sol' ? 'lua' : !dia && ic === 'nuvem-sol' ? 'nuvem-lua' : ic;
  return { descricao: desc, tipo: icone };
}

async function doOpenMeteo() {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${LOCAL.lat}&longitude=${LOCAL.lon}` +
    '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day' +
    '&hourly=temperature_2m,precipitation_probability,weather_code,is_day' +
    '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,weather_code' +
    `&timezone=${encodeURIComponent(LOCAL.fuso)}&forecast_days=2&timeformat=unixtime`;
  const d = await json(url);
  const c = d.current;
  const [hoje, amanha] = d.daily.time.map((_, i) => ({
    max: Math.round(d.daily.temperature_2m_max[i]),
    min: Math.round(d.daily.temperature_2m_min[i]),
    chuva: d.daily.precipitation_probability_max[i] ?? 0,
    nascer: d.daily.sunrise[i] ? horaLocal(d.daily.sunrise[i] * 1000) : null,
    por: d.daily.sunset[i] ? horaLocal(d.daily.sunset[i] * 1000) : null,
    ...wmo(d.daily.weather_code[i]),
  }));
  return {
    atual: { temp: Math.round(c.temperature_2m), sensacao: Math.round(c.apparent_temperature), umidade: c.relative_humidity_2m, ...wmo(c.weather_code, c.is_day === 1) },
    hoje,
    amanha,
    fonte: 'Open-Meteo',
    horas: escolherHoras(
      d.hourly.time.map((t, i) => ({
        inicio: t * 1000,
        hora: horaLocal(t * 1000),
        temp: Math.round(d.hourly.temperature_2m[i]),
        chuva: d.hourly.precipitation_probability[i] ?? 0,
        tipo: wmo(d.hourly.weather_code[i], d.hourly.is_day[i] === 1).tipo,
      })),
    ),
  };
}

// Os números do céu em mistura.mjs, com os textos curtos e os desenhos do painel.
const CEU = [['Céu limpo', 'sol'], ['Quase limpo', 'sol'], ['Parte nublado', 'nuvem-sol'], ['Nublado', 'nuvem'], ['Pancadas', 'chuva'], ['Chuva', 'chuva'], ['Tempestade', 'tempestade'], ['Neblina', 'neblina'], ['Neve', 'neve']];
function ceu(n) {
  const [descricao, ic] = CEU[n % 10];
  return { descricao, tipo: n < 10 ? ic : ic === 'sol' ? 'lua' : ic === 'nuvem-sol' ? 'nuvem-lua' : ic };
}

async function daMistura() {
  const onde = `latitude=${LOCAL.lat}&longitude=${LOCAL.lon}&timezone=${encodeURIComponent(LOCAL.fuso)}`, dias = `${onde}&past_days=1&forecast_days=3`;
  const nuvens = 'dew_point_2m,cloud_cover_low,cloud_cover_mid,cloud_cover_high,wind_speed_10m';
  const [google, outras, base, estacao] = await Promise.all([
    `https://ensemble-api.open-meteo.com/v1/ensemble?models=google_weathernext3_ensemble_mean&${dias}&hourly=temperature_2m,precipitation,precipitation_p50,precipitation_p75,precipitation_p90,${nuvens}`,
    `https://api.open-meteo.com/v1/forecast?models=${FONTES}&${dias}&hourly=temperature_2m,precipitation,weather_code`,
    `https://api.open-meteo.com/v1/forecast?${dias}&hourly=${nuvens},cape&daily=sunrise,sunset`,
    'https://apiprevmet3.inmet.gov.br/estacao/proxima/3135100', // Nova Porteirinha, ao lado de Janaúba
  ].map((url) => json(url).catch((e) => { console.error('Fonte de fora:', e.message); return null; })));
  if (!google?.hourly && !outras?.hourly) throw new Error('nenhuma previsão respondeu');
  if (!google?.hourly && !base?.hourly) throw new Error('sem as nuvens');
  const m = misturar({ google, outras, base, estacao });
  // Um número que faltasse apareceria como traço na tela: melhor a previsão pronta.
  if (![m.atual.temp, m.atual.sensacao, m.hoje.max, m.hoje.min, m.amanha.max, m.amanha.min, ...m.horas.slice(0, 20).map((h) => h.temp)].every(Number.isFinite)) throw new Error('conta incompleta');
  const temp = Math.round(m.atual.temp), { lida, quando } = m.estacao ?? {};
  return {
    atual: { ...m.atual, temp, ...ceu(m.atual.ceu) },
    // A máxima prevista não pode ficar abaixo do que já está fazendo.
    hoje: { ...m.hoje, max: Math.max(m.hoje.max, temp), min: Math.min(m.hoje.min, temp), ...ceu(m.hoje.ceu) },
    amanha: { ...m.amanha, ...ceu(m.amanha.ceu) },
    horas: escolherHoras(m.horas.map((h) => ({ ...h, hora: horaLocal(h.inicio), ...ceu(h.ceu) }))),
    fonte: [google?.hourly && 'Google', outras?.hourly && 'nove fontes', lida != null && `estação ${horaLocal(quando)} ${lida}°`].filter(Boolean).join(' + '),
  };
}

export const obterClima = () => daMistura().catch((e) => { console.error('Sem a mistura, vai a previsão pronta:', e.message); return doOpenMeteo(); });

// O agora.txt do Kindle (formato em kindle/agora.sh).
export const paraKindle = ({ atual: a, horas }, agora) =>
  [`A|${Math.floor(agora / 1000)}|${a.temp}|${a.sensacao}|${a.umidade}|${a.descricao}|${a.tipo}`, ...horas.map((h) => `H|${h.hora}|${h.tipo}|${h.temp}|${h.chuva}`)].join('\n') + '\n';
