// Painel de 800 × 600 para ler de longe (painel-v2.png). O Kindle redesenha por cima o topo, o bloco "agora", os horários
// e as próximas datas (kindle/agora.sh), com dados próprios: mudou posição aqui, mude lá.
import { icone } from './icones.mjs';
import { MESES, SEMANA, proximasDatas } from './calendario.mjs';
import { DIA_CICLO, inicioCiclo } from './solar.mjs';

const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const grau = n => Number.isFinite(n) ? `${n}°` : '–';
const numero = n => Number.isFinite(n) ? n : '–';
const kwh = n => Number.isFinite(n) ? n.toLocaleString('pt-BR', { maximumFractionDigits: n < 100 ? 1 : 0 }) : '–';
const h = s => `${Number(String(s).slice(0, 2))}h`;
const curta = i => SEMANA[i].split('-')[0];
const TEMPO = { 'Predominantemente limpo': 'Quase limpo', 'Parcialmente nublado': 'Parte nublado', 'Trovoadas com granizo': 'Granizo', 'Pancadas de chuva': 'Pancadas' };
const falta = n => n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`;

// Média dos dias completos do ciclo da Cemig e previsão para o fechamento.
export function resumoCiclo(solar, hojeISO) {
  if (!Number.isFinite(solar?.mes) || !Number.isFinite(solar?.hoje)) return null;
  const ini = Date.parse(inicioCiclo(hojeISO)), d = new Date(ini);
  const fim = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, DIA_CICLO);
  const passados = Math.round((Date.parse(hojeISO) - ini) / 864e5), total = Math.round((fim - ini) / 864e5);
  if (passados < 1) return null;
  const media = (solar.mes - solar.hoje) / passados;
  return { media, previsao: media * total };
}

// O GitHub às vezes passa horas sem rodar: a tela diz de quando é a leitura em vez de chamar de "hoje" um número velho.
export function rotuloSolar(solar, hojeISO) {
  const [dia, hora] = String(solar?.leitura ?? '').split(' ');
  if (!hora) return { rotulo: 'Solar hoje', valor: solar?.hoje };
  if (dia === hojeISO) return { rotulo: `Solar às ${hora.slice(0, 5)}`, valor: solar.hoje };
  const ontem = new Date(Date.parse(hojeISO) - 864e5).toISOString().slice(0, 10);
  return { rotulo: dia === ontem ? 'Solar ontem' : `Solar ${dia.slice(8)}/${dia.slice(5, 7)}`, valor: solar.ultima ?? solar.hoje };
}

export function paginaNova({ clima: c, cal, solar, fontesCSS = '' }) {
  const iso = `${cal.ano}-${String(cal.mes).padStart(2, '0')}-${String(cal.dia).padStart(2, '0')}`;
  const datas = proximasDatas(iso), f0 = datas[0], chuva = c.horas.slice(0, 4).find(x => x.chuva >= 50), r = resumoCiclo(solar, iso), s = rotuloSolar(solar, iso);
  const topo = f0?.dias <= 1 ? `<b class="forte">${f0.lembrete ? '' : 'Feriado '}${falta(f0.dias)}: ${esc(f0.nome)}</b>`
    : chuva ? `<b class="forte">Chuva provável às ${h(chuva.hora)}</b>` : `<b>Sem chuva à vista</b>`;
  const dia = (rot, d) => `<div class="dia">${icone(d?.tipo, 92, 1.5)}<div><div class="rot"><b>${rot}</b> · chuva ${numero(d?.chuva)}%</div><div class="mm">${grau(d?.max)}<span> ${grau(d?.min)}</span></div></div></div>`;
  const horas = c.horas.slice(0, 5).map(x => `<div class="hora"><span class="hh">${h(x.hora)}</span>${icone(x.tipo, 62, 1.7)}<b>${grau(x.temp)}</b><span class="ch">${numero(x.chuva)}%</span></div>`).join('');
  const fer = datas.slice(0, 2).map(f => `<div class="f"><b${f.nome.length > 12 ? ' style="font-size:25px"' : ''}>${esc(f.nome)}</b><span>${curta(new Date(f.iso).getUTCDay()).slice(0, 3)} ${+f.iso.slice(8)}/${+f.iso.slice(5, 7)} · ${falta(f.dias)}</span></div>`).join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>${fontesCSS}</style><style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:800px;height:600px;background:#fff;color:#000;font-family:'Noto Sans',Arial,sans-serif;overflow:hidden;position:relative}
.l{position:absolute;background:#000}
.topo{position:absolute;left:12px;top:2px;height:42px;display:flex;align-items:center;font-size:28px;white-space:nowrap}.topo .forte::first-letter{text-transform:uppercase}.topo .forte{display:block;background:#000;color:#fff;padding:0 12px;line-height:38px}
.agora{position:absolute;left:12px;top:50px;width:420px;height:230px;display:flex;flex-direction:column;align-items:center}
.big{display:flex;align-items:center;height:172px}.big svg{width:146px;height:146px}
.temp{font-size:172px;font-weight:700;line-height:1;letter-spacing:-9px}
.desc{font-size:31px;line-height:50px;white-space:nowrap;max-width:420px;overflow:hidden;text-overflow:ellipsis}
.dias{position:absolute;left:446px;top:50px;width:346px;height:230px;display:flex;flex-direction:column;justify-content:space-around}
.dia{display:flex;align-items:center;gap:10px}.dia svg{flex-shrink:0}.rot{font-size:25px;line-height:30px;white-space:nowrap;letter-spacing:-.5px}
.mm{font-size:66px;font-weight:700;line-height:72px;letter-spacing:-3px;white-space:nowrap}.mm span{font-size:46px;font-weight:400}
.horas{position:absolute;left:12px;top:288px;width:776px;height:172px;display:grid;grid-template-columns:repeat(5,1fr)}
.hora{display:flex;flex-direction:column;align-items:center}.hh{font-size:30px;line-height:36px}.hora b{font-size:46px;line-height:46px}.ch{font-size:27px;line-height:29px}
.data{position:absolute;left:12px;top:468px;width:150px;height:126px;background:#000;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center}
.data .d{font-size:74px;line-height:68px;font-weight:700}.data .m,.data .s{font-size:25px;line-height:26px;font-weight:700}
.solar{position:absolute;left:176px;top:466px;width:372px;height:130px;display:grid;grid-template-columns:1fr 1fr;gap:0 10px}
.v span{display:block;font-size:24px;line-height:32px;white-space:nowrap}.v b{display:block;font-size:56px;line-height:62px;letter-spacing:-2px}.v small{display:block;font-size:22px;line-height:30px;white-space:nowrap}
.fer{position:absolute;left:552px;top:461px;width:240px;height:139px;border-left:2px solid #000;padding:4px 0 0 12px}
.f b{display:block;font-size:29px;line-height:34px;white-space:nowrap}.f span{display:block;font-size:22px;line-height:30px;white-space:nowrap}
</style></head><body>
<div class="topo">${topo}</div>
<div class="l" style="left:12px;top:45px;width:776px;height:3px"></div>
<section class="agora"><div class="big">${icone(c.atual.tipo, 146, 1.4)}<strong class="temp">${grau(c.atual.temp)}</strong></div><p class="desc">${esc(TEMPO[c.atual.descricao] || c.atual.descricao)} · sente ${grau(c.atual.sensacao)}</p></section>
<div class="l" style="left:436px;top:56px;width:2px;height:220px"></div>
<section class="dias">${dia('Hoje', c.hoje)}${dia('Amanhã', c.amanha)}</section>
<div class="l" style="left:12px;top:283px;width:776px;height:3px"></div>
<section class="horas">${horas}</section>
<div class="l" style="left:12px;top:460px;width:776px;height:3px"></div>
<div class="data"><span class="m">${MESES[cal.mes - 1].slice(0, 3).toUpperCase()}</span><span class="d">${cal.dia}</span><span class="s">${curta(cal.semana)}</span></div>
<section class="solar"><div class="v"><span>${s.rotulo}</span><b>${kwh(s.valor)}</b><small>${r ? `média ${kwh(Math.round(r.media))} kWh` : 'kWh'}</small></div><div class="v"><span>Ciclo Cemig</span><b>${kwh(solar?.mes)}</b><small>${r ? `prev. ${kwh(Math.round(r.previsao))} kWh` : 'kWh'}</small></div></section>
<section class="fer">${fer}</section>
</body></html>`;
}
