// Rasterize the vector master with an existing Playwright installation.
const fs = require('node:fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const { PNG } = require('pngjs');
const root = 'assets/brand/';
const svg = fs.readFileSync(root + 'mihnati.svg', 'utf8');
async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (
      const [name, size, ratio, opaque] of [
        ['icon', 1024, .73, true],
        ['adaptive', 1024, .59, false],
        ['monochrome', 1024, .59, false],
        ['splash', 1024, .82, false],
        ['favicon', 64, .82, true],
        ['mark', 192, .94, false],
        ['touch', 180, .73, true],
      ]
    ) {
      const url = await page.evaluate(async ({ svg, size, ratio, opaque }) => {
        const image = new Image();
        image.src = 'data:image/svg+xml;charset=utf-8,' +
          encodeURIComponent(svg.replace('<svg ', '<svg width="2048" height="2048" '));
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        if (opaque) {
          ctx.fillStyle = '#0B0F19';
          ctx.fillRect(0, 0, size, size);
        }
        const dim = size * ratio, offset = (size - dim) / 2;
        ctx.drawImage(image, offset, offset, dim, dim);
        return canvas.toDataURL();
      }, { svg, size, ratio, opaque });
      const png = PNG.sync.read(Buffer.from(url.split(',')[1], 'base64'));
      if (name === 'monochrome') {
        for (let i = 0; i < png.data.length; i += 4) {
          const alpha = png.data[i + 3] * Math.min(1, Math.max(0, (png.data[i + 2] - 25) / 230));
          png.data.fill(255, i, i + 3);
          png.data[i + 3] = Math.round(alpha);
        }
      }
      fs.writeFileSync(root + name + '.png', PNG.sync.write(png, { colorType: opaque ? 2 : 6 }));
    }
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
