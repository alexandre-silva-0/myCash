// Gera os ícones do MyCash (carteira branca sobre tinta, com círculo cobalto).
// Uso (na pasta mobile): node store/make-icons.cjs <pasta-de-saida> [preview]
// Depois copie os PNGs para assets/images (e o de 512 para store/).
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

const INK = [0x17, 0x17, 0x1a];
const COBALT = [0x23, 0x46, 0xd8];
const WHITE = [255, 255, 255];

const sdRoundRect = (px, py, cx, cy, hx, hy, r) => {
  const qx = Math.abs(px - cx) - hx + r;
  const qy = Math.abs(py - cy) - hy + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};
const sdCircle = (px, py, cx, cy, r) => Math.hypot(px - cx, py - cy) - r;

// Carteira em coordenadas 0..1024 (centro 512,512).
const glyph = [
  // cartão saindo por cima
  { op: 'paint', sd: (x, y) => sdRoundRect(x, y, 470, 318, 190, 30, 30) },
  // corpo
  { op: 'paint', sd: (x, y) => Math.abs(sdRoundRect(x, y, 500, 548, 262, 196, 78)) - 30 },
  // fecho: abre um buraco no corpo, depois contorno e botão
  { op: 'erase', sd: (x, y) => sdRoundRect(x, y, 712, 548, 104, 76, 44) },
  { op: 'paint', sd: (x, y) => Math.abs(sdRoundRect(x, y, 712, 548, 104, 76, 44)) - 26 },
  { op: 'paint', sd: (x, y) => sdCircle(x, y, 704, 548, 28) },
];

function render(size, { background, glyphScale, glyphColor = WHITE, rounded = 0 }) {
  const png = new PNG({ width: size, height: size });
  const u = 1024 / size; // unidades por pixel
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = (i + 0.5) * u;
      const y = (j + 0.5) * u;
      // camada do fundo
      let r = 0, g = 0, b = 0, a = 0;
      if (background) {
        r = INK[0]; g = INK[1]; b = INK[2]; a = 1;
        const c = Math.min(1, Math.max(0, 0.5 - sdCircle(x, y, 935, 95, 330) / u)) * 0.85;
        r = r * (1 - c) + COBALT[0] * c; g = g * (1 - c) + COBALT[1] * c; b = b * (1 - c) + COBALT[2] * c;
      }
      // camada da carteira (com "borracha" só dentro dela)
      let ga = 0;
      const gx = (x - 512) / glyphScale + 512;
      const gy = (y - 512) / glyphScale + 512;
      for (const s of glyphScale ? glyph : []) {
        const cov = Math.min(1, Math.max(0, 0.5 - (s.sd(gx, gy) * glyphScale) / u));
        ga = s.op === 'paint' ? ga + (1 - ga) * cov : ga * (1 - cov);
      }
      // compõe a carteira sobre o fundo
      const oa = ga + a * (1 - ga);
      if (oa > 0) {
        r = (glyphColor[0] * ga + r * a * (1 - ga)) / oa;
        g = (glyphColor[1] * ga + g * a * (1 - ga)) / oa;
        b = (glyphColor[2] * ga + b * a * (1 - ga)) / oa;
      }
      let alpha = oa;
      if (rounded) alpha *= Math.min(1, Math.max(0, 0.5 - sdRoundRect(x, y, 512, 512, 512, 512, rounded) / u));
      const k = (j * size + i) * 4;
      png.data[k] = Math.round(r); png.data[k + 1] = Math.round(g); png.data[k + 2] = Math.round(b);
      png.data[k + 3] = Math.round(alpha * 255);
    }
  }
  return PNG.sync.write(png);
}

const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });
const files = process.argv[3] === 'preview'
  ? { 'preview-icon.png': [512, { background: true, glyphScale: 0.9 }],
      'preview-foreground.png': [512, { background: false, glyphScale: 0.72 }] }
  : {
      // ícone geral (Expo) e da loja: quadrado cheio, o sistema aplica a máscara
      'icon.png': [1024, { background: true, glyphScale: 0.9 }],
      'play-store-icon-512.png': [512, { background: true, glyphScale: 0.9 }],
      // ícone adaptativo do Android: fundo + carteira dentro da zona segura
      'android-icon-background.png': [512, { background: true, glyphScale: 0 }],
      'android-icon-foreground.png': [512, { background: false, glyphScale: 0.72 }],
      'android-icon-monochrome.png': [432, { background: false, glyphScale: 0.72 }],
      // splash: logo arredondado sobre fundo tinta
      'splash-icon.png': [512, { background: false, glyphScale: 0.9 }],
      'favicon.png': [48, { background: true, glyphScale: 0.9, rounded: 230 }],
    };
for (const [name, [size, opts]] of Object.entries(files)) {
  // glyphScale 0 = sem carteira
  fs.writeFileSync(path.join(out, name), render(size, opts));
  console.log('ok', name, size);
}
