/**
 * Monta um carrossel: HTML -> PNG 1360x1700 -> JPEG 1080x1350.
 *
 * Uso:  node montar.js c07
 *
 * Sai em ../ig/cNN/slide-1..9.jpg, que é o que a API da Meta consome,
 * e em ./export-cNN/slide-1..9.png, o master sem perda.
 *
 * A receita foi aferida contra um export original do canvas de Design:
 * bate em 98,6% dos pixels, e o que difere é só borda de glifo.
 * Mudar qualquer um dos passos abaixo quebra a fidelidade.
 */

const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const SLIDES = 9;

(async () => {
  const nome = process.argv[2];
  if (!nome) {
    console.error('uso: node montar.js c07');
    process.exit(1);
  }

  const dir = __dirname;
  const html = path.join(dir, nome + '.html');
  if (!fs.existsSync(html)) {
    console.error('não achei ' + html);
    process.exit(1);
  }

  const outPng = path.join(dir, 'export-' + nome);
  const outJpg = path.join(dir, '..', 'ig', nome);
  fs.mkdirSync(outPng, { recursive: true });
  fs.mkdirSync(outJpg, { recursive: true });

  const browser = await chromium.launch();
  // 340x425 com deviceScaleFactor 4 sai em 1360x1700.
  // Nao troque por transform:scale(4): o texto desloca 1 a 2 px.
  const page = await browser.newPage({
    viewport: { width: 340, height: 425 },
    deviceScaleFactor: 4,
  });

  await page.goto('file://' + html);

  // sem isso a quebra de linha dos titulos muda
  await page.addStyleTag({
    content: 'h1,h2,h3{text-wrap:balance}p{text-wrap:pretty}body{-webkit-font-smoothing:antialiased}',
  });

  await page.waitForFunction(() => document.fonts.status === 'loaded', { timeout: 20000 });
  await page.waitForFunction(
    () => Array.from(document.images).every((i) => i.complete && i.naturalWidth > 0),
    { timeout: 20000 }
  );
  await page.waitForTimeout(700);

  // export: cantos retos e sem sombra
  await page.addStyleTag({ content: '.c{border-radius:0 !important;box-shadow:none !important}' });

  for (let i = 1; i <= SLIDES; i++) {
    await page.locator('#s' + i).screenshot({ path: path.join(outPng, `slide-${i}.png`) });
  }
  await browser.close();

  // PNG -> JPEG 1080x1350 q90, sem subamostragem de cor. A API só aceita JPEG.
  const sharp = require('sharp');
  for (let i = 1; i <= SLIDES; i++) {
    await sharp(path.join(outPng, `slide-${i}.png`))
      .resize(1080, 1350, { kernel: 'lanczos3' })
      .jpeg({ quality: 90, chromaSubsampling: '4:4:4' })
      .toFile(path.join(outJpg, `slide-${i}.jpg`));
  }

  console.log(`${nome}: ${SLIDES} slides em ig/${nome}/`);
})();
