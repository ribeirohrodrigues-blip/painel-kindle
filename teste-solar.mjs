// node teste-solar.mjs
import assert from 'node:assert';
import { geradoHoje, inicioCiclo, reaproveitar } from './src/solar.mjs';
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
const { rotuloSolar } = await import('./src/layout-novo.mjs');
assert.deepEqual(rotuloSolar({ hoje: 0, ultima: 48.4, leitura: '2026-12-21 18:29:04' }, '2026-12-22'), { rotulo: 'Solar ontem', valor: 48.4 });
assert.deepEqual(rotuloSolar({ hoje: 29.7, ultima: 29.7, leitura: '2026-12-22 12:35:44' }, '2026-12-22'), { rotulo: 'Solar às 12:35', valor: 29.7 });
assert.equal(rotuloSolar(null, '2026-12-22').valor, undefined);
console.log('solar ok');
