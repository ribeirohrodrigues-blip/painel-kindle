// node teste-solar.mjs
import assert from 'node:assert';
import { geradoHoje, inicioCiclo, linhaIdade, reaproveitar } from './src/solar.mjs';
assert.equal(geradoHoje(48.4, '2026-12-21 18:29:04', '2026-12-22'), 0);
assert.equal(geradoHoje(12, '2026-12-22 09:00:00', '2026-12-22'), 12);
assert.equal(geradoHoje(12, undefined, '2026-12-22'), 12);
assert.equal(inicioCiclo('2027-01-09'), '2026-12-10');
assert.equal(inicioCiclo('2027-01-10'), '2027-01-10');
const a = { hoje: 5, mes: 100, dia: '2027-01-09' };
assert.equal(reaproveitar(a, '2027-01-09').hoje, 5);
assert.equal(reaproveitar({ ...a, dia: '2027-01-08' }, '2027-01-09').hoje, undefined);
assert.equal(reaproveitar(a, '2027-01-10'), null);
assert.equal(reaproveitar({ erro: 'x' }), null);
const { resumoCiclo, ritmoSolar, rotuloSolar } = await import('./src/layout-novo.mjs');
assert.deepEqual(rotuloSolar({ hoje: 0, ultima: 48.4, leitura: '2026-12-21 18:29:04' }, '2026-12-22'), { rotulo: 'Solar ontem', valor: 48.4 });
assert.deepEqual(rotuloSolar({ hoje: 29.7, ultima: 29.7, leitura: '2026-12-22 12:35:44' }, '2026-12-22'), { rotulo: 'Solar às 12:35', valor: 29.7 });
assert.equal(rotuloSolar(null, '2026-12-22').valor, undefined);
// 24/12/2026 às 7h55: 4,4 kWh para uma média de 44 está no ritmo; às 6h16 ainda é cedo para comparar.
const ritmo = (v, h) => ritmoSolar(v, 44, h, '05:20', '18:24').texto;
assert.equal(ritmo(4.4, '07:55'), 'na média');
assert.equal(ritmo(0.2, '06:16'), 'amanhecendo');
assert.equal(ritmo(8, '12:00'), 'abaixo da média');
assert.equal(ritmo(60, undefined), 'acima da média');
assert.equal(ritmoSolar(60, 44, undefined, '05:20', '18:24').feito, 1);
assert.equal(ritmoSolar(undefined, 44, '07:55', '05:20', '18:24'), null);
assert.equal(resumoCiclo({ hoje: 4.4, mes: 616.7 }, '2026-12-24').fim, '10/1');
assert.equal(linhaIdade({ agora: new Date('2026-12-24T07:50:11Z'), atualizado: '04:50', cal: { dia: 24, mes: 12 }, solar: { leitura: '2026-12-23 18:29:00' }, hoje: { nascer: '05:20', por: '18:24' } }),
  'E|1798098611|4h50|24/12|1798061340|0605|1739');
assert.equal(linhaIdade({ agora: new Date(0), atualizado: '10:05', cal: { dia: 1, mes: 2 }, solar: null, hoje: {} }), 'E|0|10h05|1/2|0|0700|1715');
console.log('solar ok');
