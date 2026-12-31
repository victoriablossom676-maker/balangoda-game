import { Scene, Texture } from '@babylonjs/core';

function canvasTex(scene: Scene, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): Texture {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d')!;
  draw(ctx);
  const tex = new Texture(cv.toDataURL(), scene, false, true);
  tex.anisotropicFilteringLevel = 8;
  return tex;
}

function noise(ctx: CanvasRenderingContext2D, w: number, h: number, base: string, flecks: string[], n = 9000, s = 2) {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = flecks[(Math.random() * flecks.length) | 0];
    ctx.globalAlpha = 0.12 + Math.random() * 0.3;
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * s, 1 + Math.random() * s);
  }
  ctx.globalAlpha = 1;
}

export const asphaltTex = (s: Scene) => {
  const t = canvasTex(s, 512, 512, (c) => {
    noise(c, 512, 512, '#33363a', ['#454a50', '#26292d', '#555b61', '#3d4147'], 16000, 3);
    for (let i = 0; i < 26; i++) { // cracks / patches
      c.strokeStyle = 'rgba(18,19,21,0.5)'; c.lineWidth = 1 + Math.random() * 2;
      c.beginPath(); let x = Math.random() * 512, y = Math.random() * 512; c.moveTo(x, y);
      for (let j = 0; j < 5; j++) { x += (Math.random() - 0.5) * 90; y += (Math.random() - 0.5) * 90; c.lineTo(x, y); }
      c.stroke();
    }
  });
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
  return t;
};

export const grassTex = (s: Scene) => {
  const t = canvasTex(s, 512, 512, (c) => {
    noise(c, 512, 512, '#4a7a33', ['#5d9440', '#3a6327', '#6fae4c', '#87b95c', '#2f5222'], 22000, 3);
  });
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
  return t;
};

export const dirtTex = (s: Scene) => {
  const t = canvasTex(s, 512, 512, (c) => noise(c, 512, 512, '#8a6f52', ['#9c7f5f', '#755c42', '#a98a68', '#66503a'], 14000, 4));
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
  return t;
};

export const concreteTex = (s: Scene) => {
  const t = canvasTex(s, 512, 512, (c) => {
    noise(c, 512, 512, '#b9b6ad', ['#c8c5bc', '#a5a29a', '#d2cfc6'], 8000, 3);
    c.strokeStyle = 'rgba(90,88,82,0.55)'; c.lineWidth = 3;
    for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(0, i * 128); c.lineTo(512, i * 128); c.stroke(); }
    for (let i = 0; i < 40; i++) { // weather streaks
      c.fillStyle = 'rgba(70,72,66,0.16)';
      c.fillRect(Math.random() * 512, Math.random() * 300, 3 + Math.random() * 8, 60 + Math.random() * 200);
    }
  });
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
  return t;
};

export const roofTex = (s: Scene, base = '#7a3b2e') => {
  const t = canvasTex(s, 512, 512, (c) => {
    c.fillStyle = base; c.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const g = c.createLinearGradient(x * 32, 0, x * 32 + 32, 0);
      g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(0.5, 'rgba(255,255,255,0.14)'); g.addColorStop(1, 'rgba(0,0,0,0.45)');
      c.fillStyle = g; c.fillRect(x * 32, y * 32, 32, 32);
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x * 32, y * 32 + 28, 32, 4);
    }
    noise(c, 512, 512, 'rgba(0,0,0,0)', ['#5d2d22', '#8f4a38'], 2500, 3);
  });
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
  return t;
};

export function signTex(s: Scene, title: string, sub: string, bg: string, fg = '#ffffff', accent = '#ffd23f'): Texture {
  return canvasTex(s, 1024, 256, (c) => {
    c.fillStyle = bg; c.fillRect(0, 0, 1024, 256);
    c.fillStyle = accent; c.fillRect(0, 216, 1024, 40);
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `900 ${title.length > 18 ? 74 : 96}px Arial, sans-serif`;
    c.fillText(title, 512, sub ? 92 : 118);
    if (sub) { c.font = '700 52px Arial, sans-serif'; c.globalAlpha = 0.92; c.fillText(sub, 512, 168); }
  });
}

export function billboardTex(s: Scene, title: string, sub: string, bg: string): Texture {
  return canvasTex(s, 1024, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 1024, 512);
    g.addColorStop(0, bg); g.addColorStop(1, '#10231a');
    c.fillStyle = g; c.fillRect(0, 0, 1024, 512);
    c.fillStyle = '#ffd23f'; c.fillRect(0, 0, 1024, 26);
    c.textAlign = 'center'; c.fillStyle = '#ffffff';
    c.font = '900 104px Arial, sans-serif'; c.fillText(title, 512, 190);
    c.font = '700 58px Arial, sans-serif'; c.fillStyle = '#ffe9a8'; c.fillText(sub, 512, 300);
    // portrait circles (like tuition billboards)
    for (let i = 0; i < 4; i++) {
      const x = 220 + i * 195;
      c.beginPath(); c.arc(x, 420, 62, 0, Math.PI * 2); c.fillStyle = '#e8e2d4'; c.fill();
      c.beginPath(); c.arc(x, 402, 26, 0, Math.PI * 2); c.fillStyle = '#8a5a3b'; c.fill();
      c.beginPath(); c.arc(x, 462, 40, Math.PI, Math.PI * 2); c.fillStyle = ['#2456a6', '#a62b25', '#1e7a4c', '#6b3fa0'][i]; c.fill();
    }
  });
}

export function archTex(s: Scene): Texture {
  return canvasTex(s, 2048, 256, (c) => {
    c.fillStyle = '#f4f1e8'; c.fillRect(0, 0, 2048, 256);
    c.fillStyle = '#b02a20'; c.fillRect(0, 0, 2048, 22); c.fillRect(0, 234, 2048, 22);
    c.fillStyle = '#173d24'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 104px "Noto Sans Sinhala", Arial, sans-serif';
    c.fillText('ආනන්ද මෛත්‍රෙය මධ්‍ය මහා විද්‍යාලය', 1024, 132);
  });
}

export function roadPaintTex(s: Scene, text: string): Texture {
  const t = canvasTex(s, 256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = 'rgba(240,240,235,0.92)'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 150px Arial, sans-serif'; c.fillText(text, 128, 134);
  });
  t.hasAlpha = true;
  return t;
}

export function facadeTex(s: Scene, wall: string): Texture {
  const t = canvasTex(s, 512, 512, (c) => {
    noise(c, 512, 512, wall, ['rgba(0,0,0,0.08)', 'rgba(255,255,255,0.10)'], 5000, 3);
    // window grid with frames + glass reflection
    for (let row = 0; row < 2; row++) for (let col = 0; col < 3; col++) {
      const x = 42 + col * 160, y = 52 + row * 230;
      c.fillStyle = '#3c4147'; c.fillRect(x - 6, y - 6, 112, 152);
      const g = c.createLinearGradient(x, y, x + 100, y + 140);
      g.addColorStop(0, '#7fa3b8'); g.addColorStop(0.45, '#2c3e4a'); g.addColorStop(1, '#16242e');
      c.fillStyle = g; c.fillRect(x, y, 100, 140);
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath();
      c.moveTo(x + 8, y + 140); c.lineTo(x + 58, y); c.lineTo(x + 84, y); c.lineTo(x + 34, y + 140); c.fill();
      c.fillStyle = '#2c3036'; c.fillRect(x + 47, y, 6, 140);
    }
    c.fillStyle = 'rgba(60,58,52,0.35)'; c.fillRect(0, 492, 512, 20); // plinth grime
  });
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
  return t;
}
