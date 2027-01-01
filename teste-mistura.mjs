// node teste-mistura.mjs: as mesmas entradas dadas ao código do aplicativo Clima (Regras.java 1.0) têm de dar a mesma resposta.
// Previsão de 31/12/2026 com chuva sorteada por cima. "modo": g Google, o outras fontes, b nuvens e sol, e estação.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { misturar } from './src/mistura.mjs';
const { amostra, casos } = JSON.parse(readFileSync(new URL('teste-mistura.json', import.meta.url)));
const min = s => s.slice(0, 2) * 60 + +s.slice(3);
for (const c of casos) {
  const q = Object.fromEntries(Object.entries(amostra).map(([k, v]) => [k, c.modo.includes(k[0]) ? v : null]));
  const r = misturar(q, c.agora), nome = `${c.modo} ${new Date(c.agora).toISOString()}`;
  assert.deepEqual([r.atual.temp, r.atual.sensacao, r.atual.umidade, r.atual.ceu, !!r.estacao], c.atual, nome);
  assert.deepEqual([r.hoje, r.amanha].map(d => [d.max, d.min, d.chuva, d.ceu, min(d.nascer), min(d.por)]), c.dias, nome);
  assert.deepEqual(r.horas.map(h => [h.temp, h.chuva, h.ceu]), c.horas, nome);
}
console.log('mistura ok');
