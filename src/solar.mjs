// Geração solar da casa pela chave da Growatt (segredo SOLAR_TOKEN). Devolve { hoje, mes } em kWh.
// A Open API v1 negou os dados da usina (10011) e o login do app dá 403; tenta a API v4 e o inversor MIN direto.
import { readFileSync, writeFileSync } from 'node:fs';

const BASE = 'https://openapi.growatt.com/';

const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : undefined; };
function campo(obj, re, prof = 0) {
  if (!obj || typeof obj !== 'object' || prof > 4) return;
  for (const [k, v] of Object.entries(obj)) if (re.test(k) && num(v) !== undefined) return [k, num(v)];
  for (const v of Object.values(obj)) { const r = campo(Array.isArray(v) ? v[0] : v, re, prof + 1); if (r) return r; }
}
const chaves = (obj, prof = 0) => !obj || typeof obj !== 'object' || prof > 3 ? [] :
  Object.entries(Array.isArray(obj) ? obj[0] || {} : obj).flatMap(([k, v]) => [k, ...chaves(v, prof + 1).map(x => `${k}.${x}`)]);

async function growatt(caminho, token, corpo) {
  const r = await fetch(BASE + caminho, corpo ? { method: 'POST', headers: { token }, body: new URLSearchParams(corpo) } : { headers: { token } });
  if (!r.ok) throw new Error(`HTTP ${r.status} em ${caminho}`);
  const j = await r.json();
  const codigo = j.code ?? j.error_code;
  if (codigo !== 0) throw new Error(`erro ${codigo} em ${caminho}: ${j.message ?? j.msg ?? j.error_msg ?? ''}`);
  return j.data;
}

// A v4 não dá total do período: guarda em solar-mes.json o total acumulado do inversor no início do ciclo
// da Cemig (dia ${DIA_CICLO} a dia ${DIA_CICLO}) e calcula ciclo = total de agora − total do início. O GitHub grava o arquivo.
// shortcut: se o GitHub não rodar no dia do início, o ciclo novo começa contando só a partir da 1ª execução.
export const DIA_CICLO = 10;
const ARQ_MES = new URL('../solar-mes.json', import.meta.url);
export function inicioCiclo(dataISO) {
  let [a, m, d] = dataISO.split('-').map(Number);
  if (d < DIA_CICLO) { m -= 1; if (m === 0) { m = 12; a -= 1; } }
  return `${a}-${String(m).padStart(2, '0')}-${DIA_CICLO}`;
}
function mesPeloTotal(total, hoje) {
  if (!Number.isFinite(total)) return undefined;
  const ciclo = inicioCiclo(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()));
  let base = null;
  try { base = JSON.parse(readFileSync(ARQ_MES, 'utf8')); } catch {}
  if (base?.ciclo !== ciclo) {
    base = { ciclo, totalInicio: Math.round((total - (hoje || 0)) * 10) / 10 };
    writeFileSync(ARQ_MES, JSON.stringify(base) + '\n');
  }
  return Math.max(0, Math.round((total - base.totalInicio) * 10) / 10);
}

export async function obterSolar() {
  const token = (process.env.SOLAR_TOKEN || '').trim();
  if (!token) return null;
  // Nunca repassar o conteúdo do segredo: se não parecer uma chave, para aqui com mensagem genérica.
  if (!/^[A-Za-z0-9._-]{8,200}$/.test(token)) {
    // Só o formato (tamanho e tipos de caractere), nunca o conteúdo.
    const tipos = [/[a-z]/, /[A-Z]/, /[0-9]/, /\s/, /[^A-Za-z0-9\s]/].map((r, i) => r.test(token) ? ['minúsculas', 'maiúsculas', 'números', 'espaços', 'símbolos'][i] : '').filter(Boolean);
    throw new Error(`SOLAR_TOKEN não parece uma chave: ${token.length} caracteres com ${tipos.join(', ')}`);
  }
  const erros = [];
  const HOJE = /^(eac|e)_?today$|^todayEnergy$/i, MES = /^(eac|e)_?month$|^monthEnergy$/i;
  let aparelhos = [];
  try {
    const d = await growatt('v4/new-api/queryDeviceList', token, { page: 1 });
    aparelhos = (d?.data || d?.devices || []).map(a => ({ sn: a.deviceSn ?? a.device_sn, tipo: a.deviceType ?? a.type }));
  } catch (e) { erros.push(e.message); }
  for (const a of aparelhos) {
    try {
      const d = await growatt('v4/new-api/queryLastData', token, { deviceSn: a.sn, deviceType: a.tipo });
      const h = campo(d, HOJE), m = campo(d, MES);
      if (h) return { hoje: h[1], mes: m?.[1] ?? mesPeloTotal(num(d?.min?.eacTotal ?? campo(d, /^eacTotal$/i)?.[1]), h[1]), total: num(d?.min?.eacTotal ?? campo(d, /^eacTotal$/i)?.[1]), via: 'v4' };
      erros.push(`v4 ${a.tipo} sem campo de hoje: ${chaves(d).filter(k => /today|month|eac/i.test(k)).join(',')}`);
    } catch (e) { erros.push(e.message); }
    try {
      const d = await growatt('v1/device/tlx/tlx_last_data', token, { tlx_sn: a.sn });
      const h = campo(d, HOJE), m = campo(d, MES);
      if (h) { const t = campo(d, /^eacTotal$/i)?.[1]; return { hoje: h[1], mes: m?.[1] ?? mesPeloTotal(t, h[1]), total: t, via: 'v1' }; }
      erros.push(`v1 tlx sem campo de hoje: ${chaves(d).filter(k => /today|month|eac/i.test(k)).join(',')}`);
    } catch (e) { erros.push(e.message); }
  }
  throw new Error(erros.join(' | ') || 'nenhum aparelho encontrado');
}
