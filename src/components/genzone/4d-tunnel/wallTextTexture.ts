import { EDITORIAL_TYPE_ENABLED } from "@/components/genzone/scene1/config";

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
      if (EDITORIAL_TYPE_ENABLED) {
        await Promise.race([
          Promise.allSettled([
            document.fonts.load('700 66px "Barlow Condensed"'),
            document.fonts.load('400 32px "Instrument Sans"'),
            document.fonts.load('600 32px "Instrument Sans"'),
          ]),
          new Promise((r) => setTimeout(r, 450)),
        ]);
      }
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
    letterSpacing = "0px",
  ) => {
    const str = upper ? text.toUpperCase() : text;
    if ("letterSpacing" in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = letterSpacing;
    }
    if ("letterSpacing" in mCtx) {
      (mCtx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = letterSpacing;
    }
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textBaseline = "top";
    ctx.fillText(str, x, baselineY);

    mCtx.font = font;
    mCtx.fillStyle = "#ffffff";
    mCtx.textBaseline = "top";
    mCtx.fillText(str, x, baselineY);
  };

  if (EDITORIAL_TYPE_ENABLED) {
    // 1. Editorial kicker (at most one accented element per bay: kicker / divider mark)
    ctx.fillStyle = data.accentHex;
    ctx.fillRect(padX, y + 14, 28, 3);
    mCtx.fillStyle = "rgba(255,255,255,0.8)";
    mCtx.fillRect(padX, y + 14, 28, 3);

    drawTextRun(
      data.eyebrow,
      padX + 42,
      y,
      '600 28px "Instrument Sans", "Instrument Sans Fallback", sans-serif',
      "#d5e0ec",
      false,
      "-0.005em",
    );
    y += 46;

    // 2. Main Display Heading (Barlow Condensed 700, tight optical tracking, natural case)
    const headingFont = '700 72px "Barlow Condensed", "Barlow Condensed Fallback", sans-serif';
    ctx.font = headingFont;
    if ("letterSpacing" in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "-0.02em";
    }
    const headingLines = wrapLines(ctx, data.title, maxW);
    for (const hLine of headingLines) {
      drawTextRun(hLine, padX, y, headingFont, "#e6dccb", false, "-0.02em");
      y += 74;
    }

    // Single subtle accent rule below heading (only colored mark per bay)
    y += 6;
    ctx.fillStyle = data.accentHex;
    ctx.fillRect(padX, y, Math.round(maxW * 0.42), 3);
    mCtx.fillStyle = "#ffffff";
    mCtx.fillRect(padX, y, Math.round(maxW * 0.42), 3);
    y += 26;

    // 3. Subhead / teaser (high contrast stone cream)
    if (data.teaser.trim()) {
      const teaserFont = '600 32px "Instrument Sans", "Instrument Sans Fallback", sans-serif';
      ctx.font = teaserFont;
      if ("letterSpacing" in ctx) {
        (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "-0.01em";
      }
      const teaserLines = wrapLines(ctx, data.teaser, maxW);
      for (const tLine of teaserLines) {
        drawTextRun(tLine, padX, y, teaserFont, "#eae1d2", false, "-0.01em");
        y += 42;
      }
      y += 12;
    }

    // 4. Body copy (Instrument Sans 400, crisp high-contrast warm cream)
    const bodyFont = '400 31px "Instrument Sans", "Instrument Sans Fallback", sans-serif';
    ctx.font = bodyFont;
    if ("letterSpacing" in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px";
    }
    const bodyLines = wrapLines(ctx, data.body, maxW);
    for (const bLine of bodyLines) {
      drawTextRun(bLine, padX, y, bodyFont, "#dcd3c4", false, "0px");
      y += 42;
    }

    // 5. Extra cards
    for (const ex of data.extras.slice(0, 2)) {
      y += 20;
      drawTextRun(
        ex.eyebrow,
        padX,
        y,
        '600 26px "Instrument Sans", "Instrument Sans Fallback", sans-serif',
        "#d5e0ec",
        false,
        "-0.005em",
      );
      y += 34;
      ctx.font = bodyFont;
      for (const line of wrapLines(ctx, ex.body, maxW).slice(0, 4)) {
        drawTextRun(line, padX, y, bodyFont, "#dcd3c4", false, "0px");
        y += 41;
      }
    }

    // 6. Paired panel notes below divider (high-contrast neutral stone ink)
    if (data.messages.length > 0) {
      y += 24;
      ctx.fillStyle = "rgba(230,220,203,0.32)";
      ctx.fillRect(padX, y, maxW, 2);
      mCtx.fillStyle = "rgba(255,255,255,0.6)";
      mCtx.fillRect(padX, y, maxW, 2);
      y += 26;

      for (const msg of data.messages.slice(0, 2)) {
        const msgHeadFont = '700 40px "Barlow Condensed", "Barlow Condensed Fallback", sans-serif';
        ctx.font = msgHeadFont;
        if ("letterSpacing" in ctx) {
          (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "-0.02em";
        }
        const msgHeadLines = wrapLines(ctx, msg.heading, maxW);
        for (const hLine of msgHeadLines) {
          drawTextRun(hLine, padX, y, msgHeadFont, "#e6dccb", false, "-0.02em");
          y += 44;
        }

        y += 10;
        ctx.font = bodyFont;
        if ("letterSpacing" in ctx) {
          (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px";
        }
        const quoteLines = wrapLines(ctx, `“${msg.message}”`, maxW);
        for (const qLine of quoteLines) {
          if (y > TEX_H - 96) break;
          drawTextRun(qLine, padX, y, bodyFont, "#dcd3c4", false, "0px");
          y += 42;
        }

        y += 8;
        const attrFont = '500 25px "Instrument Sans", "Instrument Sans Fallback", sans-serif';
        const attrText = `— ${msg.personName}${msg.personRole ? ` · ${msg.personRole}` : ""}`;
        ctx.font = attrFont;
        for (const aLine of wrapLines(ctx, attrText, maxW)) {
          if (y > TEX_H - 42) break;
          drawTextRun(aLine, padX, y, attrFont, "#cad4e0", false, "0px");
          y += 33;
        }
        y += 20;
      }
    }
  } else {
    // Legacy typography branch (EDITORIAL_TYPE_ENABLED = false)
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
