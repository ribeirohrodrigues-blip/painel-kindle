// Gera PNG de 800 × 600 em escala de cinza, próprio para a tela horizontal.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';
import { obterClima, LOCAL } from './src/clima.mjs';
import { obterCalendario } from './src/calendario.mjs';
import { paginaClima } from './src/layout.mjs';
import { paginaNova } from './src/layout-novo.mjs';
import { proximasDatas } from './src/calendario.mjs';
import { paginaGrande } from './src/layout-grande.mjs';
import { linhaIdade, obterSolar } from './src/solar.mjs';
import { cssFontes } from './src/fontes.mjs';
import { icone, NOMES_ICONES } from './src/icones.mjs';

const navegadores = [process.env.CHROME_PATH,'/usr/bin/google-chrome','/usr/bin/chromium-browser','C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe','C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].filter(Boolean);
const agora = new Date();
const atualizado = new Intl.DateTimeFormat('pt-BR',{timeZone:LOCAL.fuso,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(agora);
const [clima, cal, solar] = await Promise.all([obterClima(),obterCalendario(agora),obterSolar().catch(e=>{console.error('Solar indisponível:',e.message);return {erro:String(e.message).replace(/[\r\n]/g,' ').replace(/Headers\.[^]*$/,'cabeçalho inválido').slice(0,300)};})]);
const fontesCSS = await cssFontes();
const html = paginaClima({clima,cal,atualizado,fontesCSS});
const htmlGrande = paginaGrande({clima,cal,solar,fontesCSS});
await mkdir('saida',{recursive:true});
await writeFile('saida/painel.html',html);
await writeFile('saida/NotoSans-OFL.txt',await readFile(new URL('./node_modules/@fontsource/noto-sans/LICENSE',import.meta.url)));
const navegador = await puppeteer.launch({executablePath:navegadores.find(p=>existsSync(p)),headless:true,args:['--no-sandbox','--font-render-hinting=none']});
const iso = `${cal.ano}-${String(cal.mes).padStart(2,'0')}-${String(cal.dia).padStart(2,'0')}`;
let png, pngGrande, pngV2;
try {
  const pagina = await navegador.newPage();
  await pagina.setViewport({width:800,height:600,deviceScaleFactor:1});
  await pagina.setContent(html,{waitUntil:'domcontentloaded',timeout:30000});
  await pagina.evaluate(()=>document.fonts.ready);
  png = await pagina.screenshot({type:'png'});
  // Painel grande (letras maiores). Fica em painel-grande.png até o Kindle receber os scripts novos.
  await pagina.setContent(htmlGrande,{waitUntil:'domcontentloaded',timeout:30000});
  await pagina.evaluate(()=>document.fonts.ready);
  pngGrande = await pagina.screenshot({type:'png'});
  await pagina.setContent(paginaNova({clima,cal,solar,fontesCSS}),{waitUntil:'domcontentloaded',timeout:30000});
  await pagina.evaluate(()=>document.fonts.ready);
  pngV2 = await pagina.screenshot({type:'png'});
} finally { await navegador.close(); }
// Ícones soltos para o Kindle redesenhar "agora" e a previsão por horário com dados próprios
// (o agendamento do GitHub às vezes passa horas sem rodar). g = 105 px, p = 34 px.
await mkdir('saida/icones',{recursive:true});
for (const nome of NOMES_ICONES) {
  for (const [suf, px, traco] of [['g',105,1.45],['p',34,1.8],['gg',128,1.4],['pp',60,1.7],['a',146,1.4],['h',62,1.7]]) {
    await sharp(Buffer.from(icone(nome, px, traco))).flatten({background:'#ffffff'}).toColourspace('b-w').png().toFile(`saida/icones/${nome}-${suf}.png`);
  }
}
const imagemGrande = await sharp(pngGrande).grayscale().toColorspace('b-w').png({compressionLevel:9,palette:false}).toBuffer();
const imagem = await sharp(png).grayscale().toColorspace('b-w').png({compressionLevel:9,palette:false}).toBuffer();
await Promise.all([
  writeFile('saida/painel.png',imagem),
  writeFile('saida/painel-horizontal.png',imagem),
  writeFile('saida/painel-grande.png',imagemGrande),
  writeFile('saida/painel-v2.png',await sharp(pngV2).grayscale().toColorspace('b-w').png({compressionLevel:9,palette:false}).toBuffer()),
  // O Kindle junta estes feriados com os aniversários, que ficam só no aparelho.
  writeFile('saida/datas.txt',[`G|${iso}`,linhaIdade({agora,atualizado,cal,solar,hoje:clima.hoje}),...proximasDatas(iso).map(d=>`${d.lembrete?'D':'F'}|${d.iso}|${d.nome}`)].join('\n')+'\n'),
  writeFile('saida/painel-grande.html',htmlGrande),
  writeFile('saida/estado.json',JSON.stringify({gerado:agora.toISOString(),atualizado,largura:800,altura:600,orientacao:'horizontal',fonte:clima.fonte,temp:clima.atual.temp,feriado:cal.feriado,fato:cal.fato,solar:solar??(process.env.SOLAR_TOKEN?null:'sem SOLAR_TOKEN')},null,2)),
]);
console.log(`ok: ${atualizado} · horizontal 800x600 · clima via ${clima.fonte} · ${clima.atual.temp}° ${clima.atual.descricao}`);
