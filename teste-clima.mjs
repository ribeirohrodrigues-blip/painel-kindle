// node teste-clima.mjs
import assert from 'node:assert';
import { json, obterClima } from './src/clima.mjs';
import { avisoChuva } from './src/layout-novo.mjs';
console.error = () => {};
let vezes = 0;
const site = (...respostas) => { vezes = 0; globalThis.fetch = async (_, o) => { assert.ok(o.signal, 'sem limite de tempo'); const r = respostas[vezes++]; if (r instanceof Error) throw r; return new Response(JSON.stringify(r.corpo ?? {}), { status: r.status ?? 200 }); }; };
site({ status: 503 }, new Error('caiu'), { corpo: { ok: 1 } });
assert.deepEqual(await json('x', 0), { ok: 1 });
assert.equal(vezes, 3);
site({ status: 503 }, { status: 503 }, { status: 503 });
await assert.rejects(json('x', 0), /503/);
assert.equal(vezes, 3);

// Dois dias de previsão têm de bastar para os 7 horários mesmo às 23h59.
const meiaNoite = Date.parse('2026-12-24T03:00:00Z') / 1000, h48 = f => Array.from({ length: 48 }, (_, i) => f(i));
Date.now = () => Date.parse('2026-12-25T02:59:00Z');
site({ corpo: {
  current: { temperature_2m: 28.6, apparent_temperature: 31.4, weather_code: 2, is_day: 0 },
  hourly: { time: h48(i => meiaNoite + i * 3600), temperature_2m: h48(i => i), precipitation_probability: h48(() => null), weather_code: h48(() => 0), is_day: h48(() => 1) },
  daily: { time: [0, 1], temperature_2m_max: [36, 37], temperature_2m_min: [22, 23], precipitation_probability_max: [5, null], sunrise: [meiaNoite + 19200, 0], sunset: [meiaNoite + 66240, 0], weather_code: [0, 61] },
} });
const c = await obterClima();
assert.deepEqual(c.atual, { temp: 29, sensacao: 31, descricao: 'Parcialmente nublado', tipo: 'nuvem-lua' });
assert.deepEqual(c.horas.map(x => x.hora), ['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00']);
assert.deepEqual([c.hoje.nascer, c.hoje.por, c.amanha.tipo], ['05:20', '18:24', 'garoa']);

// 24/12/2026 às 10h20: o topo dizia "Sem chuva" com 80% às 22h na própria tela.
const horas = (...p) => p.map((chuva, i) => ({ hora: `${String((10 + i * 3) % 24).padStart(2, '0')}:00`, chuva }));
assert.deepEqual(avisoChuva(horas(0, 0, 0, 0, 80, 90, 0)), { forte: true, texto: 'Chuva provável às 22h' });
assert.deepEqual(avisoChuva(horas(0, 30, 0, 60, 0, 0, 0)), { forte: true, texto: 'Chuva provável às 19h' });
assert.deepEqual(avisoChuva(horas(0, 0, 0, 20, 0, 0, 0)), { forte: false, texto: 'Chance de chuva às 19h' });
assert.deepEqual(avisoChuva(horas(0, 19, 0, 0, 0, 0, 90)), { forte: false, texto: 'Sem chuva à vista' });
console.log('clima ok');
