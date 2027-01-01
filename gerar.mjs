// Gera PNG de 800 × 600 em escala de cinza, próprio para a tela horizontal.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';
import { obterClima, paraKindle, LOCAL } from './src/clima.mjs';
import { hojeLocal, proximasDatas } from './src/calendario.mjs';
import { paginaNova } from './src/layout-novo.mjs';
import { linhaIdade, obterSolar } from './src/solar.mjs';
import { cssFontes } from './src/fontes.mjs';
import { icone, NOMES_ICONES } from './src/icones.mjs';

const navegadores = [process.env.CHROME_PATH,'/usr/bin/google-chrome','/usr/bin/chromium-browser','C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe','C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].filter(Boolean);
const agora = new Date();
const atualizado = new Intl.DateTimeFormat('pt-BR',{timeZone:LOCAL.fuso,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(agora);
const cal = hojeLocal(agora);
const [clima, solar] = await Promise.all([obterClima(),obterSolar().catch(e=>{console.error('Solar indisponível:',e.message);return {erro:String(e.message).replace(/[\r\n]/g,' ').replace(/Headers\.[^]*$/,'cabeçalho inválido').slice(0,300)};})]);
const html = paginaNova({clima,cal,solar,fontesCSS:await cssFontes()});
const iso = `${cal.ano}-${String(cal.mes).padStart(2,'0')}-${String(cal.dia).padStart(2,'0')}`;
const navegador = await puppeteer.launch({executablePath:navegadores.find(p=>existsSync(p)),headless:true,args:['--no-sandbox','--font-render-hinting=none']});
let png;
try {
  const pagina = await navegador.newPage();
  await pagina.setViewport({width:800,height:600,deviceScaleFactor:1});
  await pagina.setContent(html,{waitUntil:'domcontentloaded',timeout:30000});
  await pagina.evaluate(()=>document.fonts.ready);
  png = await pagina.screenshot({type:'png'});
} finally { await navegador.close(); }
// Ícones soltos para o Kindle redesenhar "agora" (a, 146 px) e a previsão por horário (h, 62 px) com dados próprios.
await mkdir('saida/icones',{recursive:true});
for (const nome of NOMES_ICONES) {
  for (const [suf, px, traco] of [['a',146,1.4],['h',62,1.7]]) {
    await sharp(Buffer.from(icone(nome, px, traco))).flatten({background:'#ffffff'}).toColourspace('b-w').png().toFile(`saida/icones/${nome}-${suf}.png`);
  }
}
await Promise.all([
  writeFile('saida/index.html',html),
  writeFile('saida/painel-v2.png',await sharp(png).grayscale().toColorspace('b-w').png({compressionLevel:9,palette:false}).toBuffer()),
  // O Kindle junta estes feriados com os aniversários, que ficam só no aparelho.
  writeFile('saida/datas.txt',[`G|${iso}`,linhaIdade({agora,atualizado,cal,solar,hoje:clima.hoje}),...proximasDatas(iso).map(d=>`${d.lembrete?'D':'F'}|${d.iso}|${d.nome}`)].join('\n')+'\n'),
  // O clima desta geração, que o Kindle desenha por cima da imagem.
  writeFile('saida/agora.txt',paraKindle(clima,agora)),
  // O solar daqui é reaproveitado por solar.mjs quando a Growatt falha.
  writeFile('saida/estado.json',JSON.stringify({gerado:agora.toISOString(),atualizado,temp:clima.atual.temp,clima:clima.fonte,solar:solar??(process.env.SOLAR_TOKEN?null:'sem SOLAR_TOKEN')},null,2)),
]);
console.log(`ok: ${atualizado} · ${clima.atual.temp}° ${clima.atual.descricao} · ${clima.fonte}`);
