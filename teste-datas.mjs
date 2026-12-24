// node teste-datas.mjs
import assert from 'node:assert';
import { proximasDatas } from './src/calendario.mjs';
const em = iso => proximasDatas(iso, 1)[0];
assert.deepEqual(em('2027-08-10'), { iso: '2027-08-11', nome: 'Dia do Advogado', dias: 1, lembrete: true });
assert.equal(em('2027-10-18').nome, 'Dia do Médico');
assert.equal(em('2026-12-27').nome, 'Aniv. Janaúba');
assert.equal(em('2027-05-27').nome, 'Corpus Christi');
assert.equal(em('2027-06-04').nome, 'Sagr. Coração');
assert.deepEqual(proximasDatas('2027-02-07', 4).map(d => d.nome), ['Carnaval', 'Cinzas']);
assert.equal(em('2027-02-09').nome, 'Carnaval');
// Em 2030 a Páscoa cai em 21/04 e escondia Tiradentes.
assert.equal(em('2030-04-21').nome, 'Tiradentes');
console.log('datas ok');
