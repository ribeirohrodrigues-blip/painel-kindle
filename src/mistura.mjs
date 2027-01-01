// As contas do aplicativo Clima (Regras.java, versão 1.0, commit 90267fa do Copiloto): Google + nove fontes + estação de Janaúba.
// Só o que o painel usa. teste-mistura.mjs compara com o que o código do aplicativo respondeu; mudou lá, refazer aqui e lá.
export const FONTES = ['ecmwf_ifs', 'icon_seamless', 'gfs_seamless', 'gem_seamless', 'meteofrance_seamless', 'ukmo_seamless', 'jma_seamless', 'ecmwf_aifs025_single', 'cma_grapes_global'];
const GOOGLE = 0.6, GOOGLE_CHUVA = 0.3, N = 96; // ontem, hoje, amanhã e depois
// Quanto cada fonte erra em Janaúba, em graus, em cada hora do dia (medido em 2026 contra a estação do INMET).
const ERRO = [
  [.2, .3, .4, .4, .5, .5, .5, 0, -.4, -.1, .1, .1, .1, 0, -.1, -.1, -.3, 0, .5, .9, .6, .3, .1, .2],
  [-.3, -.1, .1, .1, .1, .2, 0, -.7, -.6, -.3, -.1, .1, .2, .3, .3, .4, .3, .6, 1, 1.1, .6, 0, -.2, -.2],
  [-.4, -.3, -.2, -.1, -.1, 0, -.1, -.5, -.8, -.4, 0, .3, .4, .5, .4, .3, 0, 0, -.3, .1, 0, -.4, -.5, -.4],
  [-1.9, -1.8, -1.7, -1.6, -1.6, -1.7, -1.7, -2.3, -2.4, -1.7, -1.1, -.7, -.5, -.4, -.2, 0, 0, .3, .7, .4, -.5, -1.3, -1.7, -1.8],
  [1.3, 1.5, 1.8, 1.9, 2.1, 2.2, 2.1, .7, -.4, -.4, -.2, -.2, -.1, -.1, 0, 0, 0, .4, 1.3, 1.6, 1.3, 1, 1, 1.1],
  [-1.2, -1.1, -.9, -.8, -.7, -.6, -.4, -.9, -1.7, -1.8, -1.8, -1.7, -1.7, -1.7, -1.6, -1.6, -1.4, -1.2, -1, -.6, -.8, -1.1, -1.1, -1.1],
  [0, .2, .5, 1, 1.6, 2.4, 3, 1.9, 0, -1.1, -1.8, -2, -1.9, -1.5, -1.1, -.7, -.6, -.1, 1.1, 1.5, .9, .4, .1, 0],
  [-.3, -.3, -.1, .3, 1.1, 2.1, 3.1, 2.3, .8, 0, -.4, -.4, -.1, .4, .9, 1.3, 1.3, 1.6, 2.5, 2.5, 1.6, .9, .3, 0],
  [.9, 1.3, 1.7, 1.9, 1.9, 1.9, 2, .9, -.6, -1.2, -1.5, -1.5, -1.5, -1.6, -1.7, -1.6, -1.7, -1.2, .2, 1.1, 1, .7, .6, .7],
];
const SEGUNDOS_FUSO = -3 * 3600; // Janaúba não tem horário de verão
const falta = Number.isNaN;
const um = (v) => Math.round(v * 10) / 10;
const junta = (a, b) => (falta(a) ? b : falta(b) ? a : (a + b) / 2);
const maior = (v) => v.reduce((m, x) => (falta(x) || m >= x ? m : x), NaN);
const soma = (v, de, ate) => { let s = 0; for (let i = de; i < ate; i++) s += v[i]; return s; };
const media = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN);
const umidade = (t, td) => Math.min(100, 100 * Math.exp(17.625 * td / (243.04 + td) - 17.625 * t / (243.04 + t)));
const sensacao = (t, u, kmh) => t + .33 * u / 100 * 6.105 * Math.exp(17.27 * t / (237.7 + t)) - .7 * kmh / 3.6 - 4; // na sombra, com umidade e vento (Steadman)
const comGoogle = (google, outras, peso) => (falta(outras) ? google : falta(google) ? outras : peso * google + (1 - peso) * outras);

// Lê uma resposta do Open-Meteo pela hora local, e não pela posição.
const serie = (r) => {
  const h = r?.hourly, ini = h ? Date.parse(h.time[0] + ':00Z') / 3600000 : 0;
  return (campo, hora) => h?.[campo]?.[hora - ini] ?? NaN;
};
// 0 limpo, 1 poucas nuvens, 2 parcialmente nublado, 3 nublado, 4 pancadas, 5 chuva, 6 tempestade, 7 neblina, 8 neve; de noite, mais 10.
const condicao = (nuvem, chove, raio, neve, nevoa) => (neve ? 8 : chove ? (raio ? 6 : nuvem < 75 ? 4 : 5) : nevoa ? 7 : nuvem >= 75 ? 3 : nuvem >= 45 ? 2 : nuvem >= 15 ? 1 : 0);
// Nuvem alta e fina quase não tapa o sol: conta só um terço.
const nuvem = (s, h) => 100 * (1 - (1 - s('cloud_cover_low', h) / 100) * (1 - s('cloud_cover_mid', h) / 100) * (1 - .35 * s('cloud_cover_high', h) / 100));

// Chance de chover 1 mm ou mais entre duas horas.
function chanceDeChuva(mm, google, de, ate) {
  if (ate <= de) return 0;
  const somas = mm.map((v) => soma(v, de, ate)).filter((x) => !falta(x)), gs = soma(google, de, ate);
  if (!somas.length && falta(gs)) return 0;
  const f = media(somas.map((x) => +(x >= 1))), m = comGoogle(gs, media(somas), GOOGLE_CHUVA), c = comGoogle(Math.min(1, Math.sqrt(gs) / 3), f, GOOGLE_CHUVA);
  return !somas.some((x) => x >= 1) && m < .2 ? 0 : 1 / (1 + Math.exp(4.4 - 6 * (c + Math.min(1, Math.sqrt(m) / 3)) / 2));
}

// google, outras e base: respostas do Open-Meteo com past_days=1 e forecast_days=3; estacao: resposta do INMET. Só a estação e uma das previsões podem faltar.
export function misturar({ google, outras, base, estacao }, agora = Date.now()) {
  const g = serie(google), o = serie(outras), b = serie(base);
  const ja = Math.floor((agora / 1000 + SEGUNDOS_FUSO) / 3600), ini = Math.floor(ja / 24) * 24 - 24, aqui = ja - ini;
  const horas = Array.from({ length: N }, (_, i) => i), por = (f) => horas.map((i) => f(ini + i, i));
  const mm = FONTES.map((f) => por((h) => o(`precipitation_${f}`, h))), mmG = por((h) => g('precipitation', h));
  const t = por((h, i) => comGoogle(g('temperature_2m', h), media(FONTES.map((f, k) => o(`temperature_2m_${f}`, h) - ERRO[k][i % 24]).filter((x) => !falta(x))), GOOGLE));
  const codigos = por((h) => FONTES.map((f) => o(`weather_code_${f}`, h)).filter((x) => !falta(x)));
  const parte = (regra) => codigos.map((c) => (c.length ? c.filter(regra).length / c.length : 0));
  const raio = parte((w) => w >= 95), neve = parte((w) => (w >= 71 && w <= 77) || w === 85 || w === 86), nevoa = parte((w) => w === 45 || w === 48);
  const nu = por((h) => junta(nuvem(g, h), nuvem(b, h)));
  const u = por((h, i) => umidade(t[i], Math.min(t[i], junta(g('dew_point_2m', h), b('dew_point_2m', h)))));
  const vento = por((h) => junta(g('wind_speed_10m', h), b('wind_speed_10m', h)));

  // Parte das fontes que põe meio milímetro ou mais entre a hora anterior e a seguinte. Vezes 0,7 é a chance medida em 2026.
  const concordam = por((h, i) => {
    const perto = mm.map((v) => maior(v.slice(Math.max(0, i - 1), i + 2))).filter((x) => !falta(x));
    const go = maior([-1, 0, 1].map((j) => { const p = (q) => g(`precipitation_p${q}`, h + j); return falta(p(50)) ? NaN : p(50) >= .5 ? 1 : p(75) >= .5 ? .5 : p(90) >= .5 ? .25 : 0; }));
    return comGoogle(go, media(perto.map((m) => +(m >= .5))), GOOGLE_CHUVA) || 0;
  });
  const sol = [0, 1, 2, 3].map((d) => {
    const data = new Date((ini + d * 24) * 3600000).toISOString().slice(0, 10), k = base?.daily?.time.indexOf(data) ?? -1;
    return k < 0 ? { nasce: '06:00', poe: '18:00' } : { nasce: base.daily.sunrise[k].slice(11, 16), poe: base.daily.sunset[k].slice(11, 16) };
  });
  const minutos = (s) => s.slice(0, 2) * 60 + +s.slice(3);
  const ceu = por((h, i) => {
    const s = sol[Math.floor(i / 24)], m = (i % 24) * 60, noite = m < minutos(s.nasce) - 30 || m >= minutos(s.poe);
    return condicao(nu[i], concordam[i] >= .5, raio[i] >= .25 || b('cape', h) >= 1500, neve[i] >= .3, nevoa[i] >= .4) + (noite ? 10 : 0);
  });

  const dia = (d) => {
    const de = d * 24, ate = de + 24, hoje = d === 1, v = t.slice(de, ate);
    const p = chanceDeChuva(mm, mmG, hoje ? aqui : de, ate), iniDia = Math.max(de + 6, hoje ? Math.min(aqui, de + 17) : 0);
    let pDia = chanceDeChuva(mm, mmG, iniDia, de + 18); const pNoite = chanceDeChuva(mm, mmG, de + 18, ate + 6);
    if (p >= .45 && pDia >= pNoite) pDia = Math.max(pDia, .4); // um dia de chuva provável mostra chuva no desenho
    const claras = horas.slice(de + 6, de + 18), nuvens = media(claras.map((i) => nu[i]).filter((x) => !falta(x)));
    return {
      max: Math.round(Math.max(...v) + 1.2), min: Math.round(Math.min(...v) - .8), // a máxima e a mínima de verdade caem entre duas horas cheias
      chuva: Math.round(100 * p), nascer: sol[d].nasce, por: sol[d].poe,
      ceu: condicao(falta(nuvens) ? 50 : nuvens, pDia >= .4, Math.max(...claras.map((i) => raio[i])) >= .25, media(claras.map((i) => neve[i])) >= .2, false),
    };
  };

  // A leitura da estação acerta as próximas horas: a diferença entra inteira agora e vai sumindo. Velha ou absurda, não entra.
  const e = estacao?.dados, n = (x) => (x == null || x === '' ? NaN : +x), lida = n(e?.TEM_INS);
  const quando = falta(lida) ? NaN : Date.parse(`${e.DT_MEDICAO}T${e.HR_MEDICAO.slice(0, 2)}:00Z`), desde = Math.round((quando / 1000 + SEGUNDOS_FUSO) / 3600) - ini;
  const dif = agora - quando < 3 * 3600000 && desde >= 0 && desde < N ? lida - um(t[desde]) : NaN, medido = Math.abs(dif) <= 8;
  const temp = (i) => um(t[i]) + (medido && i >= desde ? um(dif) * Math.exp(-(i - desde) / 4) : 0);
  const fracao = (agora / 1000 + SEGUNDOS_FUSO) / 3600 - ini - aqui, tAgora = temp(aqui) * (1 - fracao) + temp(aqui + 1) * fracao;
  const da = (campo, v, k = 1) => (medido && !falta(n(e[campo])) ? Math.round(n(e[campo]) * k) : Math.round(v)), uAgora = medido && !falta(n(e.UMD_INS)) ? n(e.UMD_INS) : Math.round(u[aqui]);
  return {
    atual: { temp: um(tAgora), sensacao: Math.round(sensacao(tAgora, uAgora, da('VEN_VEL', vento[aqui], 3.6))), umidade: Math.round(uAgora), ceu: ceu[aqui] },
    hoje: dia(1), amanha: dia(2),
    horas: horas.slice(aqui, 72 + 6).map((i) => ({ inicio: (ini + i) * 3600000 - SEGUNDOS_FUSO * 1000, temp: Math.round(temp(i)), chuva: Math.round(70 * concordam[i]), ceu: ceu[i] })),
    estacao: medido ? { lida, quando: new Date(quando).toISOString(), dif: um(dif) } : null,
  };
}
