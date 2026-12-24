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
const falta = n => n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `${n} dias`;
const chuvaDia = n => n <= 10 ? 'sem chuva' : `chuva ${numero(n)}%`;

// Média dos dias completos do ciclo da Cemig e previsão para o fechamento.
export function resumoCiclo(solar, hojeISO) {
  if (!Number.isFinite(solar?.mes) || !Number.isFinite(solar?.hoje)) return null;
  const ini = Date.parse(inicioCiclo(hojeISO)), d = new Date(ini);
  const fim = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, DIA_CICLO);
  const passados = Math.round((Date.parse(hojeISO) - ini) / 864e5), total = Math.round((fim - ini) / 864e5);
  if (passados < 1) return null;
  const media = (solar.mes - solar.hoje) / passados;
  return { media, previsao: media * total, fim: `${DIA_CICLO}/${new Date(fim).getUTCMonth() + 1}` };
}

// Compara a geração com a média diária: quanto já deveria ter saído até a hora da leitura (dia inteiro se não houver hora).
// shortcut: curva de céu limpo entre o nascer e o pôr do sol, erra uns 15%; trocar por histórico real se um dia ele for guardado.
export function ritmoSolar(valor, media, hora, nascer, por) {
  if (!Number.isFinite(valor) || !(media > 0) || !nascer || !por) return null;
  const min = s => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  const x = hora ? (min(hora) - min(nascer)) / (min(por) - min(nascer)) : 1;
  const esperado = (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2, feito = valor / media, razao = feito / esperado;
  return { esperado, feito: Math.min(1, feito), texto: esperado < 0.05 ? 'amanhecendo' : razao > 1.15 ? 'acima da média' : razao < 0.85 ? 'abaixo da média' : 'na média' };
}

// O GitHub às vezes passa horas sem rodar: a tela diz de quando é a leitura em vez de chamar de "hoje" um número velho.
export function rotuloSolar(solar, hojeISO) {
  const [dia, hora] = String(solar?.leitura ?? '').split(' ');
  if (!hora) return { rotulo: 'Solar hoje', valor: solar?.hoje };
  if (dia === hojeISO) return { rotulo: `Solar às ${hora.slice(0, 5)}`, valor: solar.hoje };
  const ontem = new Date(Date.parse(hojeISO) - 864e5).toISOString().slice(0, 10);
  return { rotulo: dia === ontem ? 'Solar ontem' : `Solar ${dia.slice(8)}/${dia.slice(5, 7)}`, valor: solar.ultima ?? solar.hoje };
}

// Primeira chuva entre os horários da tela (6 primeiros). O Kindle repete esta regra em desenhar_topo.
export function avisoChuva(horas) {
  const visiveis = horas.slice(0, 6), provavel = visiveis.find(x => x.chuva >= 50), possivel = visiveis.find(x => x.chuva >= 20);
  if (provavel) return { forte: true, texto: `Chuva provável às ${h(provavel.hora)}` };
  return { forte: false, texto: possivel ? `Chance de chuva às ${h(possivel.hora)}` : 'Sem chuva à vista' };
}

export function paginaNova({ clima: c, cal, solar, fontesCSS = '' }) {
  const iso = `${cal.ano}-${String(cal.mes).padStart(2, '0')}-${String(cal.dia).padStart(2, '0')}`;
  const datas = proximasDatas(iso), f0 = datas[0], chuva = avisoChuva(c.horas), r = resumoCiclo(solar, iso), s = rotuloSolar(solar, iso);
  const q = r && ritmoSolar(s.valor, r.media, s.rotulo.startsWith('Solar às') && s.rotulo.slice(9), c.hoje?.nascer, c.hoje?.por);
  const topo = f0?.dias <= 1 ? `<b class="forte">${f0.lembrete ? '' : 'Feriado '}${falta(f0.dias)}: ${esc(f0.nome)}</b>`
    : `<b${chuva.forte ? ' class="forte"' : ''}>${chuva.texto}</b>`;
  const dia = (rot, d) => `<div class="dia">${icone(d?.tipo, 92, 1.5)}<div><div class="rot"><b>${rot}</b> · ${chuvaDia(d?.chuva)}</div><div class="mm">${grau(d?.max)}<span> ${grau(d?.min)}</span></div></div></div>`;
  // A 1ª é a hora mais próxima de agora, que já é a temperatura grande. A chuva só aparece a partir de 20%; de 50% em diante, em preto.
  const horas = c.horas.slice(1, 6).map(x => `<div class="hora"><span class="hh">${h(x.hora)}${x.chuva >= 20 ? `<span class="ch${x.chuva >= 50 ? ' forte' : ''}">${x.chuva}%</span>` : ''}</span>${icone(x.tipo, 62, 1.7)}<b>${grau(x.temp)}</b></div>`).join('');
  const barra = q ? `<div class="barra"><i style="width:${Math.round(q.feito * 134)}px"></i>${q.esperado < 1 ? `<u style="left:${Math.round(q.esperado * 134) - 2}px"></u>` : ''}<em>${Math.round(r.media)}</em></div><small>${q.texto}</small>` : '';
  // A data de hoje ou amanhã já está no topo: embaixo entram as seguintes.
  const fer = datas.slice(f0?.dias <= 1 ? 1 : 0).slice(0, 2).map(f => `<div class="f"><b${f.nome.length > 12 ? ' style="font-size:25px"' : ''}>${esc(f.nome)}</b><span>${curta(new Date(f.iso).getUTCDay()).slice(0, 3)} ${+f.iso.slice(8)}/${+f.iso.slice(5, 7)} · ${falta(f.dias)}</span></div>`).join('');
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
.hora{display:flex;flex-direction:column;align-items:center}.hh{font-size:32px;line-height:38px;display:flex;align-items:center;gap:7px}.hora b{font-size:60px;line-height:64px;letter-spacing:-2px}
.ch{font-size:25px;line-height:30px;font-weight:700;padding:0 7px;border:2px solid #000}.ch.forte{background:#000;color:#fff}
.data{position:absolute;left:12px;top:468px;width:150px;height:126px;background:#000;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center}
.data .d{font-size:74px;line-height:68px;font-weight:700}.data .m,.data .s{font-size:25px;line-height:26px;font-weight:700}
.solar{position:absolute;left:176px;top:466px;width:372px;height:130px;display:grid;grid-template-columns:1fr 1fr;gap:0 10px}
.v span{display:block;font-size:24px;line-height:28px;white-space:nowrap}.v b{display:block;font-size:54px;line-height:52px;letter-spacing:-2px;white-space:nowrap}.v b i{font-style:normal;font-size:24px;line-height:0;font-weight:400;letter-spacing:0;margin-left:6px}.v small{display:block;font-size:22px;line-height:25px;white-space:nowrap}
.barra{position:relative;width:134px;height:14px;margin:5px 0 4px;background:#cfcfcf}.barra i{position:absolute;left:0;top:0;height:14px;background:#000}.barra u{position:absolute;top:-4px;width:4px;height:22px;background:#000;box-shadow:0 0 0 2px #fff}.barra em{position:absolute;left:141px;top:-8px;font-style:normal;font-size:23px;line-height:30px}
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
<section class="solar"><div class="v"><span>${s.rotulo}</span><b>${kwh(s.valor)}<i>kWh</i></b>${barra}</div><div class="v"><span>Ciclo Cemig</span><b>${kwh(solar?.mes)}<i>kWh</i></b>${r ? `<small>prev. ${kwh(Math.round(r.previsao))}</small><small>até ${r.fim}</small>` : ''}</div></section>
<section class="fer">${fer}</section>
</body></html>`;
}
