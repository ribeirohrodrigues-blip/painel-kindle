// Calendário do dia e próximas datas: feriados calculados e lembretes. Não consulta a internet.
import { LOCAL } from './clima.mjs';

const p2 = (n) => String(n).padStart(2, '0');

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

// Data de hoje no fuso de Janaúba.
export function hojeLocal(agora = new Date()) {
  const [a, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: LOCAL.fuso }).format(agora).split('-').map(Number);
  const semana = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  return { ano: a, mes: m, dia: d, semana };
}

// Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher).
function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(ano, mes - 1, dia));
}
const somarDias = (dt, n) => new Date(dt.getTime() + n * 86400000);
const chaveData = (dt) => `${p2(dt.getUTCMonth() + 1)}-${p2(dt.getUTCDate())}`;

// Feriados e pontos facultativos do ano, com nomes curtos para caber em letra grande.
function feriadosDoAno(ano) {
  const p = pascoa(ano), movel = (n) => chaveData(somarDias(p, n));
  return {
    '01-01': 'Ano-Novo',
    '04-21': 'Tiradentes',
    '05-01': 'Trabalhador',
    '09-07': 'Independência',
    '10-12': 'Aparecida',
    '11-02': 'Finados',
    '11-15': 'República',
    '11-20': 'Consc. Negra',
    '12-25': 'Natal',
    // Municipais de Janaúba (Portaria Conjunta TJMG 1.798/2026; o calendário da Justiça Federal confirma).
    '06-24': 'São João',
    '12-27': 'Aniv. Janaúba',
    [movel(-48)]: 'Carnaval',
    [movel(-47)]: 'Carnaval',
    [movel(-46)]: 'Cinzas',
    [movel(-2)]: 'Sexta Santa',
    [movel(60)]: 'Corpus Christi', // feriado municipal
    [movel(68)]: 'Sagr. Coração', // padroeiro
  };
}

// Datas que não são feriado, mas entram na lista do painel.
const LEMBRETES = { '08-11': 'Dia do Advogado', '10-18': 'Dia do Médico' };
// Feriados, facultativos e lembretes dos próximos dias: [{ iso, nome, dias, lembrete }].
export function proximasDatas(iso, janela = 120) {
  const base = new Date(iso), out = [];
  for (let n = 0; n <= janela; n++) {
    const dt = somarDias(base, n), k = chaveData(dt), dia = dt.toISOString().slice(0, 10);
    const nome = feriadosDoAno(dt.getUTCFullYear())[k];
    if (nome) { if (out.at(-1)?.nome !== nome) out.push({ iso: dia, nome, dias: n }); } // Carnaval ocupa dois dias: uma linha só
    else if (LEMBRETES[k]) out.push({ iso: dia, nome: LEMBRETES[k], dias: n, lembrete: true });
  }
  return out;
}
