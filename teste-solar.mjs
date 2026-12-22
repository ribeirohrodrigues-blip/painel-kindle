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
console.log('solar ok');
