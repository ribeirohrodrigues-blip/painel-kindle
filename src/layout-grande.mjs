// Página de 800 × 600 para ler de longe: data, agora, hoje/amanhã, 5 horários e o próximo feriado.
// As posições do bloco "agora" e dos horários são repetidas em kindle/agora.sh (o Kindle redesenha por cima).
import { icone } from './icones.mjs';
import { MESES, SEMANA } from './calendario.mjs';

const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const grau = n => Number.isFinite(n) ? `${n}°` : '–';
const numero = n => Number.isFinite(n) ? n : '–';
const hm = s => s ? s.replace(/^0/, '') : '–';
const curta = i => SEMANA[i].split('-')[0].replace(/^./, x => x.toUpperCase());

function feriado(cal) {
  const f = cal.proximoFeriado;
  if (!f) return `<div class="fer nada">Sem feriado em ${MESES[cal.mes - 1]}</div>`;
  const tipo = f.tipo === 'feriado' ? 'Feriado' : 'Ponto facultativo';
  if (f.faltam === 0) return `<div class="fer forte">Hoje: ${esc(f.nome)}</div>`;
  const quando = f.faltam === 1 ? 'amanhã' : `${curta(f.semana).toLowerCase()} ${f.dia}`;
  // Na semana: faixa preta; mais adiante no mês: texto simples.
  return `<div class="fer${f.faltam <= 6 ? ' forte' : ''}">${tipo} ${quando}: ${esc(f.nome)}</div>`;
}

const kwh = n => Number.isFinite(n) ? n.toLocaleString('pt-BR', { maximumFractionDigits: n < 100 ? 1 : 0 }) : '–';

export function paginaGrande({ clima: c, cal, solar, fontesCSS = '' }) {
  const dia = (rotulo, d) => `<div class="dia"><b class="rot">${rotulo}</b>${icone(d?.tipo, 58, 1.7)}<div><div class="mm">${grau(d?.max)}<span> / ${grau(d?.min)}</span></div><div class="ch">Chuva ${numero(d?.chuva)}%</div></div></div>`;
  const horas = c.horas.slice(0, 5).map(h => `<div class="hora"><span class="hh">${esc(h.hora)}</span>${icone(h.tipo, 60, 1.7)}<b>${grau(h.temp)}</b><span class="ch">${numero(h.chuva)}%</span></div>`).join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=800">
<!-- Noto Sans, SIL Open Font License. Licença em NotoSans-OFL.txt. -->
<style>${fontesCSS}</style>
<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:800px;height:600px;background:#fff;color:#000;font-family:'Noto Sans',Arial,sans-serif;overflow:hidden;position:relative}
.data{position:absolute;left:20px;top:4px;width:450px;font-size:36px;line-height:50px;font-weight:700;white-space:nowrap}
.l{position:absolute;background:#000}
/* agora: x 20–420, y 64–296 (o Kindle redesenha esta área) */
.agora{position:absolute;left:20px;top:64px;width:400px;height:232px;display:flex;flex-direction:column;align-items:center}
.big{display:flex;align-items:center;gap:4px;height:150px}.big svg{width:128px;height:128px}
.temp{font-size:140px;font-weight:700;line-height:1;letter-spacing:-6px}
.desc{font-size:32px;line-height:42px;white-space:nowrap}
.sens{font-size:26px;line-height:34px}
.dias{position:absolute;left:444px;top:64px;width:340px;height:232px;display:flex;flex-direction:column;justify-content:space-around}
.dia{display:flex;align-items:center;gap:6px}.rot{font-size:28px;width:122px}
.mm{font-size:44px;font-weight:700;line-height:50px;letter-spacing:-1px}.mm span{font-size:34px;font-weight:400}
.ch{font-size:25px;line-height:30px}
/* horários: y 304–470, 5 colunas de 152 px a partir de x=20 (o Kindle redesenha esta área) */
.horas{position:absolute;left:20px;top:304px;width:760px;height:166px;display:grid;grid-template-columns:repeat(5,1fr)}
.hora{display:flex;flex-direction:column;align-items:center}.hh{font-size:26px;line-height:34px}.hora svg{width:60px;height:60px}.hora b{font-size:40px;line-height:44px}
.rodape{position:absolute;left:20px;top:486px;width:760px;height:100px;display:flex;align-items:center;justify-content:space-between;gap:16px}
.fer{font-size:32px;line-height:42px;font-weight:700;padding:4px 12px;max-width:430px}.fer.forte{background:#000;color:#fff}.fer.nada{font-weight:400;padding-left:0}
.solar{display:flex;align-items:center;gap:10px;white-space:nowrap}.solar svg{width:58px;height:58px;flex-shrink:0}.solar div{font-size:28px;line-height:38px}.solar b{font-size:34px}
</style></head><body>
<div class="data">${curta(cal.semana)}, ${cal.dia} de ${MESES[cal.mes - 1]}</div><!-- à direita do topo o Kindle escreve a hora e a bateria -->
<div class="l" style="left:20px;top:58px;width:760px;height:3px"></div>
<section class="agora"><div class="big">${icone(c.atual.tipo, 128, 1.4)}<strong class="temp">${grau(c.atual.temp)}</strong></div><p class="desc">${esc(c.atual.descricao)}</p><p class="sens">Sensação ${grau(c.atual.sensacao)}</p></section>
<div class="l" style="left:430px;top:72px;width:2px;height:216px"></div>
<section class="dias">${dia('Hoje', c.hoje)}${dia('Amanhã', c.amanha)}</section>
<div class="l" style="left:20px;top:299px;width:760px;height:3px"></div>
<section class="horas">${horas}</section>
<div class="l" style="left:20px;top:474px;width:760px;height:3px"></div>
<footer class="rodape">${feriado(cal)}<div class="solar">${icone('sol', 58, 1.7)}<div>Hoje <b>${kwh(solar?.hoje)} kWh</b><br>Mês <b>${kwh(solar?.mes)} kWh</b></div></div></footer>
</body></html>`;
}
