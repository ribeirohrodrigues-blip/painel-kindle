// Geração solar da casa pelo login da Growatt (mesma interface do app ShinePhone; não é a API oficial).
// Segredos: GROWATT_USUARIO e GROWATT_SENHA. Devolve { hoje, mes } em kWh.
import { createHash } from 'node:crypto';

const BASE = 'https://openapi.growatt.com/';
const AGENTE = 'Dalvik/2.1.0 (Linux; U; Android 12; painel-kindle)';

// Hash que o app usa: MD5 em hex, trocando por "c" os "0" nas posições pares.
export function hashSenha(senha) {
  const h = [...createHash('md5').update(senha, 'utf8').digest('hex')];
  for (let i = 0; i < h.length; i += 2) if (h[i] === '0') h[i] = 'c';
  return h.join('');
}

const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : undefined; };
// Primeiro campo numérico cujo nome casa com o padrão (procura também um nível abaixo).
function campo(obj, re) {
  for (const [k, v] of Object.entries(obj || {})) if (re.test(k) && num(v) !== undefined) return [k, num(v)];
  for (const v of Object.values(obj || {})) if (v && typeof v === 'object' && !Array.isArray(v)) { const r = campo(v, re); if (r) return r; }
}

export async function obterSolar() {
  const usuario = process.env.GROWATT_USUARIO, senha = process.env.GROWATT_SENHA;
  if (!usuario || !senha) return null;
  let cookies = '';
  const pedir = async (caminho, corpo) => {
    const r = await fetch(BASE + caminho, {
      method: corpo ? 'POST' : 'GET',
      headers: { 'User-Agent': AGENTE, ...(cookies && { Cookie: cookies }) },
      ...(corpo && { body: new URLSearchParams(corpo) }),
    });
    const novos = r.headers.getSetCookie().map(c => c.split(';')[0]);
    if (novos.length) cookies = [...new Set([...cookies.split('; ').filter(Boolean), ...novos])].join('; ');
    if (!r.ok) throw new Error(`HTTP ${r.status} em ${caminho.split('?')[0]}`);
    return r.json();
  };
  const login = (await pedir('newTwoLoginAPI.do', { userName: usuario, password: hashSenha(senha) }))?.back;
  if (!login?.success) throw new Error(`login recusado (${login?.msg ?? login?.error ?? 'sem motivo'})`);
  const id = login.data?.[0]?.plantId;
  if (!id) throw new Error('login sem usina');
  const energia = await pedir('newTwoPlantAPI.do?op=getUserCenterEnertyDataByPlantid', { language: 1, plantId: id });
  let h = campo(energia, /^today(Energy|Value|Power)?$|^eToday$/i), m = campo(energia, /^month(Energy|Value)?$|^eMonth$/i);
  if (!h || !m) {
    const info = await pedir(`newTwoPlantAPI.do?op=getAllDeviceListTwo&plantId=${id}&pageNum=1&pageSize=1`);
    h ??= campo(info, /^todayEnergy$|^eToday$/i); m ??= campo(info, /^monthEnergy$|^eMonth$/i);
    if (!h || !m) throw new Error(`campos não achados; energia: ${Object.keys(energia || {}).join(',')} | info: ${Object.keys(info || {}).join(',')}`);
  }
  return { hoje: h[1], mes: m[1], campos: `${h[0]},${m[0]}` };
}
