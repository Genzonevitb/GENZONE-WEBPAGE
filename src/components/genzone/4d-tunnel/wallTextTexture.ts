export interface StationWallMessage {
  id: string;
  heading: string;
  message: string;
  personName: string;
  personRole?: string;
  accentHex: string;
}

export interface StationWallExtra {
  id: string;
  eyebrow: string;
  body: string;
}

export interface StationWallData {
  key: "about" | "mission" | "vision" | "experience";
  wallSide: -1 | 1;
  depthFrac: number;
  eyebrow: string;
  title: string;
  teaser: string;
  body: string;
  accentHex: string;
  extras: StationWallExtra[];
  messages: StationWallMessage[];
  hash: string;
}

const TEX_W = 860;
const TEX_H = 1660;

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Renders one tunnel text station onto a 1024x1536 offscreen canvas with:
 * - RGB = crisp unpremultiplied text/accent color
 * - Alpha = 1px-bevelled height map (letters = 255, background = 0) for WebGL normal-mapped engraving
 */
export async function buildStationWallCanvas(
  data: StationWallData,
): Promise<HTMLCanvasElement> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // continue with fallback fonts
    }
  }

  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = TEX_W;
  colorCanvas.height = TEX_H;
  const ctx = colorCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return colorCanvas;

  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = TEX_W;
  maskCanvas.height = TEX_H;
  const mCtx = maskCanvas.getContext("2d", { willReadFrequently: true });
  if (!mCtx) return colorCanvas;

  // Fill background with cream base RGB and alpha=0 so bilinear filtering never dark-halos letters
  ctx.clearRect(0, 0, TEX_W, TEX_H);
  mCtx.clearRect(0, 0, TEX_W, TEX_H);

  // Safe internal margins inside computed projective quad bounds; narrow width wraps cleanly into more lines
  const padX = Math.round(TEX_W * 0.065); // ~56px
  const maxW = TEX_W - padX * 2;
  let y = Math.round(TEX_H * 0.055);

  const drawTextRun = (
    text: string,
    x: number,
    baselineY: number,
    font: string,
    color: string,
    upper = false,
  ) => {
    const str = upper ? text.toUpperCase() : text;
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textBaseline = "top";
    ctx.fillText(str, x, baselineY);

    mCtx.font = font;
    mCtx.fillStyle = "#ffffff";
    mCtx.textBaseline = "top";
    mCtx.fillText(str, x, baselineY);
  };

  // 1. Eyebrow
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.fillRect(padX, y + 13, 36, 3);
  mCtx.fillStyle = "rgba(255,255,255,0.75)";
  mCtx.fillRect(padX, y + 13, 36, 3);

  drawTextRun(
    data.eyebrow,
    padX + 50,
    y,
    '600 26px "JetBrains Mono", monospace',
    data.accentHex,
    true,
  );
  y += 48;

  // 2. Main Heading (wraps naturally into multiple lines rather than shrinking or clipping)
  const headingFont = '900 64px "Unbounded", "Space Grotesk", sans-serif';
  ctx.font = headingFont;
  const headingLines = wrapLines(ctx, data.title.toUpperCase(), maxW);
  for (const hLine of headingLines) {
    drawTextRun(hLine, padX, y, headingFont, "#e6dccb", false);
    y += 72;
  }

  // Accent divider rule
  y += 6;
  ctx.fillStyle = data.accentHex;
  ctx.fillRect(padX, y, Math.round(maxW * 0.52), 4);
  mCtx.fillStyle = "#ffffff";
  mCtx.fillRect(padX, y, Math.round(maxW * 0.52), 4);
  y += 24;

  // 3. Teaser
  if (data.teaser.trim()) {
    const teaserFont = '600 34px "Space Grotesk", sans-serif';
    ctx.font = teaserFont;
    const teaserLines = wrapLines(ctx, data.teaser, maxW);
    for (const tLine of teaserLines) {
      drawTextRun(tLine, padX, y, teaserFont, data.accentHex, false);
      y += 44;
    }
    y += 12;
  }

  // 4. Body copy
  const bodyFont = '400 32px "Space Grotesk", sans-serif';
  ctx.font = bodyFont;
  const bodyLines = wrapLines(ctx, data.body, maxW);
  for (const bLine of bodyLines) {
    drawTextRun(bLine, padX, y, bodyFont, "#dcd3c4", false);
    y += 43;
  }

  // 5. Extra cards (if any)
  for (const ex of data.extras.slice(0, 2)) {
    y += 20;
    drawTextRun(ex.eyebrow, padX, y, '600 24px "JetBrains Mono", monospace', data.accentHex, true);
    y += 32;
    ctx.font = bodyFont;
    for (const line of wrapLines(ctx, ex.body, maxW).slice(0, 4)) {
      drawTextRun(line, padX, y, bodyFont, "#dcd3c4", false);
      y += 41;
    }
  }

  // 6. Paired Panel Message(s) below divider
  if (data.messages.length > 0) {
    y += 22;
    ctx.fillStyle = "rgba(230,220,203,0.35)";
    ctx.fillRect(padX, y, maxW, 2);
    mCtx.fillStyle = "rgba(255,255,255,0.6)";
    mCtx.fillRect(padX, y, maxW, 2);
    y += 26;

    for (const msg of data.messages.slice(0, 2)) {
      ctx.fillStyle = "rgba(255,255,255,0.4)";
      ctx.fillRect(padX, y + 15, 28, 3);
      mCtx.fillStyle = "rgba(255,255,255,0.7)";
      mCtx.fillRect(padX, y + 15, 28, 3);

      const msgHeadFont = '800 34px "Unbounded", "Space Grotesk", sans-serif';
      ctx.font = msgHeadFont;
      const msgHeadLines = wrapLines(ctx, msg.heading.toUpperCase(), maxW - 40);
      for (let hi = 0; hi < msgHeadLines.length; hi += 1) {
        drawTextRun(msgHeadLines[hi]!, padX + (hi === 0 ? 40 : 0), y, msgHeadFont, msg.accentHex, false);
        y += 40;
      }

      y += 12;
      ctx.font = bodyFont;
      const quoteLines = wrapLines(ctx, `“${msg.message}”`, maxW);
      for (const qLine of quoteLines) {
        if (y > TEX_H - 96) break;
        drawTextRun(qLine, padX, y, bodyFont, "#dcd3c4", false);
        y += 42;
      }

      y += 8;
      const attrFont = '600 24px "JetBrains Mono", monospace';
      const attrText = `— ${msg.personName}${msg.personRole ? ` · ${msg.personRole}` : ""}`;
      ctx.font = attrFont;
      for (const aLine of wrapLines(ctx, attrText.toUpperCase(), maxW)) {
        if (y > TEX_H - 42) break;
        drawTextRun(aLine, padX, y, attrFont, msg.accentHex, false);
        y += 32;
      }
      y += 20;
    }
  }

  // Generate 1px-bevelled height map in alpha channel while preserving crisp RGB colors
  const blurCanvas = document.createElement("canvas");
  blurCanvas.width = TEX_W;
  blurCanvas.height = TEX_H;
  const bCtx = blurCanvas.getContext("2d", { willReadFrequently: true });
  if (bCtx) {
    bCtx.filter = "blur(1.2px)";
    bCtx.drawImage(maskCanvas, 0, 0);
    const colorImg = ctx.getImageData(0, 0, TEX_W, TEX_H);
    const heightImg = bCtx.getImageData(0, 0, TEX_W, TEX_H);
    const cData = colorImg.data;
    const hData = heightImg.data;
    for (let i = 0; i < cData.length; i += 4) {
      cData[i + 3] = hData[i + 3]!;
    }
    ctx.putImageData(colorImg, 0, 0);
  }

  return colorCanvas;
}
