// Página de 800 × 600 para ler de longe: feriado, agora, hoje/amanhã, 5 horários, data e geração solar.
// As posições do bloco "agora" e dos horários são repetidas em kindle/agora.sh (o Kindle redesenha por cima).
import { icone } from './icones.mjs';
import { MESES, SEMANA } from './calendario.mjs';

const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const grau = n => Number.isFinite(n) ? `${n}°` : '–';
const numero = n => Number.isFinite(n) ? n : '–';
const kwh = n => Number.isFinite(n) ? n.toLocaleString('pt-BR', { maximumFractionDigits: n < 100 ? 1 : 0 }) : '–';
const curta = i => SEMANA[i].split('-')[0];
const CURTOS = { 'Dia Nacional de Zumbi e da Consciência Negra': 'Consciência Negra', 'Confraternização Universal': 'Ano-Novo', 'Independência do Brasil': 'Independência', 'Proclamação da República': 'República', 'Nossa Senhora Aparecida': 'N. Sra. Aparecida', 'Quarta-feira de Cinzas': 'Cinzas' };

function feriado(cal) {
  const f = cal.proximoFeriado;
  if (!f) return `<div class="fer nada">Sem feriado nos próximos 30 dias</div>`;
  const nome = esc(CURTOS[f.nome] || f.nome);
  if (f.faltam === 0) return `<div class="fer forte">Hoje é feriado: ${nome}</div>`;
  const quando = f.faltam === 1 ? 'amanhã' : `${curta(f.semana)} ${f.dia}${f.mes !== cal.mes ? '/' + String(f.mes).padStart(2, '0') : ''}`;
  const tipo = f.tipo === 'feriado' ? 'Feriado' : 'Facultativo';
  // Na semana: faixa preta; mais adiante no mês: texto simples.
  return `<div class="fer${f.faltam <= 6 ? ' forte' : ''}">${tipo} ${quando}: ${nome}</div>`;
}

export function paginaGrande({ clima: c, cal, solar, fontesCSS = '' }) {
  const dia = (rotulo, d) => `<div class="dia"><b class="rot">${rotulo}</b>${icone(d?.tipo, 58, 1.7)}<div><div class="mm">${grau(d?.max)}<span> / ${grau(d?.min)}</span></div><div class="ch">Chuva ${numero(d?.chuva)}%</div></div></div>`;
  const horas = c.horas.slice(0, 5).map(h => `<div class="hora"><span class="hh">${esc(h.hora)}</span>${icone(h.tipo, 60, 1.7)}<b>${grau(h.temp)}</b><span class="ch">${numero(h.chuva)}%</span></div>`).join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=800">
<!-- Noto Sans, SIL Open Font License. Licença em NotoSans-OFL.txt. -->
<style>${fontesCSS}</style>
<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:800px;height:600px;background:#fff;color:#000;font-family:'Noto Sans',Arial,sans-serif;overflow:hidden;position:relative}
.l{position:absolute;background:#000}
/* topo y 0–44: feriado à esquerda; à direita (x ≥ 470) o Kindle escreve a hora e a bateria */
.topo{position:absolute;left:20px;top:2px;width:440px;height:40px;display:flex;align-items:center}
.fer{font-size:27px;line-height:36px;font-weight:700;padding:0 10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:440px}.fer.forte{background:#000;color:#fff}.fer.nada{font-weight:400;padding-left:0}
/* agora: x 20–420, y 50–282 (o Kindle redesenha esta área) */
.agora{position:absolute;left:20px;top:50px;width:400px;height:232px;display:flex;flex-direction:column;align-items:center}
.big{display:flex;align-items:center;gap:4px;height:150px}.big svg{width:128px;height:128px}
.temp{font-size:140px;font-weight:700;line-height:1;letter-spacing:-6px}
.desc{font-size:32px;line-height:42px;white-space:nowrap}
.sens{font-size:26px;line-height:34px}
.dias{position:absolute;left:444px;top:50px;width:340px;height:232px;display:flex;flex-direction:column;justify-content:space-around}
.dia{display:flex;align-items:center;gap:6px}.rot{font-size:28px;width:122px}
.mm{font-size:44px;font-weight:700;line-height:50px;letter-spacing:-1px}.mm span{font-size:34px;font-weight:400}
.ch{font-size:25px;line-height:30px}
/* horários: y 290–456, 5 colunas de 152 px a partir de x=20 (o Kindle redesenha esta área) */
.horas{position:absolute;left:20px;top:290px;width:760px;height:166px;display:grid;grid-template-columns:repeat(5,1fr)}
.hora{display:flex;flex-direction:column;align-items:center}.hh{font-size:26px;line-height:34px}.hora svg{width:60px;height:60px}.hora b{font-size:40px;line-height:44px}
/* rodapé y 466–596: data em bloco preto e geração solar */
.data{position:absolute;left:20px;top:466px;width:150px;height:130px;background:#000;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center}
.data .m{font-size:24px;line-height:26px;font-weight:700;letter-spacing:2px}.data .d{font-size:72px;line-height:72px;font-weight:700}.data .s{font-size:24px;line-height:28px}
.solar{position:absolute;left:184px;top:466px;width:286px;height:130px;display:flex;align-items:center;gap:8px}
.solar>svg{width:52px;height:52px;flex-shrink:0}
.val{display:flex;align-items:baseline;gap:8px;white-space:nowrap}.val span{font-size:24px;width:62px}.val b{font-size:40px;line-height:54px}.val small{font-size:24px;font-weight:400}
.feriados{position:absolute;left:480px;top:461px;width:304px;height:139px;border-left:2px solid #000;padding:4px 0 0 12px;display:flex;flex-direction:column;justify-content:flex-start}
.feriados h3{font-size:22px;line-height:28px}.feriados p{font-size:23px;line-height:31px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.feriados p b{margin-right:10px}
</style></head><body>
<div class="topo">${feriado(cal)}</div>
<div class="l" style="left:20px;top:44px;width:760px;height:3px"></div>
<section class="agora"><div class="big">${icone(c.atual.tipo, 128, 1.4)}<strong class="temp">${grau(c.atual.temp)}</strong></div><p class="desc">${esc(c.atual.descricao)}</p><p class="sens">Sensação ${grau(c.atual.sensacao)}</p></section>
<div class="l" style="left:430px;top:58px;width:2px;height:216px"></div>
<section class="dias">${dia('Hoje', c.hoje)}${dia('Amanhã', c.amanha)}</section>
<div class="l" style="left:20px;top:285px;width:760px;height:3px"></div>
<section class="horas">${horas}</section>
<div class="l" style="left:20px;top:458px;width:760px;height:3px"></div>
<div class="data"><span class="m">${MESES[cal.mes - 1].slice(0, 3).toUpperCase()}</span><span class="d">${cal.dia}</span><span class="s">${curta(cal.semana)}</span></div>
<section class="solar">${icone('sol', 52, 1.6)}<div><div class="val"><span>Hoje</span><b>${kwh(solar?.hoje)} <small>kWh</small></b></div><div class="val"><span>Ciclo</span><b>${kwh(solar?.mes)} <small>kWh</small></b></div></div></section>
<section class="feriados"><h3>Próximos feriados</h3>${(cal.proximosFeriados || []).map(f => `<p><b>${String(f.dia).padStart(2, '0')}/${String(f.mes).padStart(2, '0')}</b>${esc(CURTOS[f.nome] || f.nome)}</p>`).join('') || '<p>Nenhum nos próximos 45 dias</p>'}</section>
</body></html>`;
}
