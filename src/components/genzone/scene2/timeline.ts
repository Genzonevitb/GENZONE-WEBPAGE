/**
 * Single source of truth for the Scene 2 3D concrete street-art tunnel timeline,
 * camera zoom-and-pan stations (Pillar -> Panel Message below it), and shared CSS-3D / WebGL projection math.
 *
 * `p = 0` corresponds to the exact start of the hero particle burst (`heroProgress = 0.36`).
 * `p = 1` settles at rest in front of the real Retro TV (`scale = 1.000`).
 */

export const TUNNEL_MOBILE_V3 = true;

export type TunnelRouteMode = "mobile-v3" | "desktop";

export function readTunnelUrlOverride(): TunnelRouteMode | null {
  if (typeof window === "undefined") return null;
  try {
    const val = new URLSearchParams(window.location.search).get("tunnel")?.trim().toLowerCase();
    if (val === "mobile") return "mobile-v3";
    if (val === "desktop") return "desktop";
  } catch {
    // ignore
  }
  return null;
}

export function resolveTunnelMode(
  vw: number,
  coarsePointer: boolean,
  prevMode?: TunnelRouteMode,
): TunnelRouteMode {
  const override = readTunnelUrlOverride();
  if (override) return override;
  if (!TUNNEL_MOBILE_V3) return "desktop";

  const phoneCutoff = prevMode === "mobile-v3" ? 776 : 760;
  const tabletCutoff = prevMode === "mobile-v3" ? 1024 : 1008;

  if (vw < phoneCutoff) return "mobile-v3";
  if (coarsePointer && vw < tabletCutoff) return "mobile-v3";
  return "desktop";
}

// 0.00..0.09 entrance tea graffiti ->
// 0.14..0.28 Bay 1 Left (About + Faculty below) ->
// 0.34..0.47 Bay 2 Left (Mission + President below) ->
// 0.54..0.67 Bay 3 Right (Vision + VP below) ->
// 0.72..0.80 Bay 4 Right (Experience + extra msgs below) ->
// 0.81..1.00 Center push & CRT power-on
export const KEYS = [
  0,
  0.09,
  0.14,
  0.19,
  0.23,
  0.28,
  0.34,
  0.38,
  0.42,
  0.47,
  0.54,
  0.58,
  0.62,
  0.67,
  0.72,
  0.76,
  0.8,
  0.92,
  1,
] as const;

// Forward travel fraction along -Z (stays anchored per bay while camera pans down from Pillar to Panel Message!)
export const TRAVEL = [
  0,
  0.04,
  0.22,
  0.22,
  0.22,
  0.22,
  0.46,
  0.46,
  0.46,
  0.46,
  0.64,
  0.64,
  0.64,
  0.64,
  0.84,
  0.84,
  0.84,
  1,
  1,
] as const;

// Camera yaw in CSS degrees (< 0 turns LEFT toward left wall bays 01/02, > 0 turns RIGHT toward right wall bays 03/04)
export const YAW = [
  0,
  -12,
  -56,
  -56,
  -57,
  -56,
  -56,
  -56,
  -57,
  -56,
  56,
  56,
  57,
  56,
  56,
  56,
  57,
  0,
  0,
] as const;

// Slight vertical tilt per step (kept subtle so walls stay vertical and clean while camY pans up/down!)
export const PITCH = [
  0,
  0,
  0.2,
  0.2,
  -3.6,
  -3.6,
  0.2,
  0.2,
  -3.6,
  -3.6,
  0.2,
  0.2,
  -3.6,
  -3.6,
  0.0,
  0.0,
  -3.4,
  0,
  0,
] as const;

// Camera vertical pan in CSS px (+38 shifts world down to clear top navbar at Pillar stops, -126 pans cleanly onto Panel Message below)
export const CAM_Y_DESKTOP = [
  0,
  0,
  38,
  38,
  -126,
  -126,
  38,
  38,
  -126,
  -126,
  38,
  38,
  -126,
  -126,
  26,
  26,
  -122,
  0,
  0,
] as const;

// Camera horizontal dolly toward active concrete wall (< 0 Left wall Bay 1/2, > 0 Right wall Bay 3/4)
// Physically brings the camera close to the wall for a sharp close-up without perspective FOV distortion!
export const CAM_X_DESKTOP = [
  0,
  -25,
  -195,
  -195,
  -195,
  -195,
  -195,
  -195,
  -195,
  -195,
  195,
  195,
  195,
  195,
  195,
  195,
  195,
  0,
  0,
] as const;

// Legacy export kept at 1 so camera perspective stays locked with CSS 3D stage
export const ZOOM_DESKTOP = [
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
] as const;

export const STATION = {
  about: 0.19,
  mission: 0.38,
  vision: 0.58,
  experience: 0.76,
  tv: 0.975,
} as const;

export type TunnelStationKey = keyof typeof STATION;

export const TUNNEL_VH = {
  desktop: 780,
  mobile: 640,
} as const;

export const TUNNEL_LENGTH_PX = {
  desktop: 5400,
  mobile: 4200,
} as const;

export const TUNNEL_FOV_DEG = {
  desktop: 55,
  mobile: 62,
} as const;

export function getTunnelMetrics(vw: number, vh: number, flatMobile = false) {
  const portrait = vh > vw * 1.05 || vw < 768;
  const fovDeg = portrait ? TUNNEL_FOV_DEG.mobile : TUNNEL_FOV_DEG.desktop;
  const halfH = Math.max(1, vh * 0.5);
  const P = halfH / Math.tan(((fovDeg * 0.5) * Math.PI) / 180);
  const L = portrait ? TUNNEL_LENGTH_PX.mobile : TUNNEL_LENGTH_PX.desktop;

  // Generous concrete industrial corridor width & height
  const roomHalfW = portrait ? Math.max(vw * 0.84, 330) : Math.max(vw * 0.46, 560);
  const roomHalfH = portrait ? Math.max(vh * 0.46, 360) : Math.max(vh * 0.43, 370);

  return {
    vw,
    vh,
    portrait,
    fovDeg,
    P,
    L,
    roomHalfW,
    roomHalfH,
    // Keep desktop untouched; pull back portrait camera for wide corridor perspective showing surrounding bays
    yawScale: flatMobile ? 0 : portrait ? 38 / 56 : 1,
    pitchScale: flatMobile ? 0 : 1,
    camXScale: flatMobile ? 0 : portrait ? 0 : 1,
    camYScale: flatMobile ? 0 : portrait ? 0.58 : 1,
    zoomBoost: 1,
  };
}

export type TunnelMetrics = ReturnType<typeof getTunnelMetrics>;

export function interpolateKeyframes(
  p: number,
  keys: readonly number[],
  values: readonly number[],
): number {
  const clamped = Math.max(0, Math.min(1, p));
  for (let i = 0; i < keys.length - 1; i += 1) {
    const k0 = keys[i]!;
    const k1 = keys[i + 1]!;
    if (clamped <= k1) {
      const span = Math.max(1e-6, k1 - k0);
      const t = (clamped - k0) / span;
      const eased = t * t * (3 - 2 * t);
      const v0 = values[i]!;
      const v1 = values[i + 1]!;
      return v0 + (v1 - v0) * eased;
    }
  }
  return values[values.length - 1] ?? 0;
}

export interface WallGraffitiPlacement {
  key: "about" | "mission" | "vision" | "experience";
  wall: "left" | "right";
  approachStart: number;
  dwellStart: number;
  panMid: number;
  dwellEnd: number;
  exitEnd: number;
  accent: "pink" | "amber" | "cyan" | "lime";
}

export const WALL_PLACEMENTS: readonly WallGraffitiPlacement[] = [
  {
    key: "about",
    wall: "left",
    approachStart: 0.08,
    dwellStart: 0.13,
    panMid: 0.21,
    dwellEnd: 0.29,
    exitEnd: 0.33,
    accent: "pink",
  },
  {
    key: "mission",
    wall: "left",
    approachStart: 0.29,
    dwellStart: 0.33,
    panMid: 0.4,
    dwellEnd: 0.48,
    exitEnd: 0.52,
    accent: "amber",
  },
  {
    key: "vision",
    wall: "right",
    approachStart: 0.49,
    dwellStart: 0.53,
    panMid: 0.6,
    dwellEnd: 0.68,
    exitEnd: 0.72,
    accent: "cyan",
  },
  {
    key: "experience",
    wall: "right",
    approachStart: 0.68,
    dwellStart: 0.72,
    panMid: 0.77,
    dwellEnd: 0.81,
    exitEnd: 0.85,
    accent: "lime",
  },
];

export interface WallBayGeometry {
  key: WallGraffitiPlacement["key"];
  wall: "left" | "right";
  zWall: number;
  depthFrac: number;
  upperWidthPx: number;
  lowerWidthPx: number;
  upperY: number;
  lowerY: number;
  upperBodyPx: number;
  lowerBodyPx: number;
  headingPx: number;
  msgHeadingPx: number;
}

/**
 * Computes exact flush Left/Right concrete wall Z positions & readable scale-compensated dimensions
 * by intersecting the camera ray at the pillar's zoom focal peak (`dwellStart..panMid`) with the wall plane.
 */
export function getWallBayGeometries(metrics: TunnelMetrics): WallBayGeometry[] {
  const { vw, vh, portrait, P, L, roomHalfW, yawScale, camXScale } = metrics;
  const vhScale = portrait ? 1 : Math.max(0.76, Math.min(1, vh / 920));
  const maxScreenHalfW = portrait ? vw * 0.41 : Math.min(vw * 0.41, 440);
  return WALL_PLACEMENTS.map((pl) => {
    const mid = (pl.dwellStart + pl.panMid) * 0.5;
    const travelPx = interpolateKeyframes(mid, KEYS, TRAVEL) * L;
    const eyeZ = P - travelPx;

    const angleDeg = Math.abs(interpolateKeyframes(mid, KEYS, YAW) * yawScale);
    const turnRad = (Math.max(12, angleDeg) * Math.PI) / 180;
    const absCamX = Math.abs(interpolateKeyframes(mid, KEYS, CAM_X_DESKTOP) * camXScale);
    const wallDist = Math.max(140, roomHalfW - absCamX);

    const dz = wallDist / Math.tan(turnRad);
    const zWall = eyeZ - dz;
    const depthFrac = Math.max(0.05, Math.min(0.92, -zWall / L));
    const eyeDist = Math.hypot(wallDist, dz);
    const renderScale = P / Math.max(120, eyeDist);

    // Projected horizontal screen scale along wall X' (sin(alpha) * renderScale), clamped so near edge clears ~8% margins
    const projXScale = renderScale * Math.sin(turnRad);
    const maxNearHalfW =
      (maxScreenHalfW * eyeDist) / (P * Math.sin(turnRad) + maxScreenHalfW * Math.cos(turnRad));
    const maxWallWidthPx = Math.round(maxNearHalfW * 2);
    const targetScreenW = portrait ? Math.min(202, vw * 0.78) : Math.min(540, vw * 0.46) * vhScale;
    const lowerScreenW = portrait ? Math.min(198, vw * 0.76) : Math.min(510, vw * 0.44) * vhScale;
    const upperWidthPx = Math.min(maxWallWidthPx, Math.round(targetScreenW / Math.max(0.45, projXScale)));
    const lowerWidthPx = Math.min(maxWallWidthPx, Math.round(lowerScreenW / Math.max(0.45, projXScale)));

    const upperBodyPx = Math.max(12, Math.min(18, Math.round(((portrait ? 14.5 : 18) * vhScale) / Math.max(0.85, renderScale))));
    const lowerBodyPx = Math.max(12, Math.min(17, Math.round(((portrait ? 14 : 17.5) * vhScale) / Math.max(0.85, renderScale))));
    const headingPx = Math.max(20, Math.round(((portrait ? 22 : 44) * vhScale) / Math.max(0.85, renderScale)));
    const msgHeadingPx = Math.max(16, Math.round(((portrait ? 17 : 31) * vhScale) / Math.max(0.85, renderScale)));

    return {
      key: pl.key,
      wall: pl.wall,
      zWall,
      depthFrac,
      upperWidthPx,
      lowerWidthPx,
      upperY: Math.round((portrait ? 78 : 108) * vhScale),
      lowerY: Math.round((portrait ? -86 : -136) * vhScale),
      upperBodyPx,
      lowerBodyPx,
      headingPx,
      msgHeadingPx,
    };
  });
}

// Entrance spray-painted tea lines ahead of Bay 1 (p = 0..0.09)
export const GRAFFITI_WINDOWS = [
  { start: 0.005, end: 0.055 },
  { start: 0.025, end: 0.085 },
  { start: 0.002, end: 0.045 },
  { start: 0.015, end: 0.068 },
] as const;

export interface MobileCameraStation {
  key: "entrance" | TunnelStationKey;
  wallSide: -1 | 0 | 1; // -1 left wall, 1 right wall, 0 center TV portal
  depthFrac: number;
  yaw: number;
  holdStart: number;
  holdEnd: number;
}

/**
 * Mobile straight-on wall camera stations: each section holds ~60% of its scroll range facing
 * a flat recessed concrete wall segment straight-on (±90°), then glides smoothly through the
 * corridor center to the next station without leaving the hallway.
 */
export const MOBILE_STATIONS: readonly MobileCameraStation[] = [
  { key: "about", wallSide: -1, depthFrac: 0.13, yaw: -34, holdStart: 0.0, holdEnd: 0.15 },
  { key: "mission", wallSide: -1, depthFrac: 0.35, yaw: -34, holdStart: 0.24, holdEnd: 0.38 },
  { key: "vision", wallSide: 1, depthFrac: 0.51, yaw: 34, holdStart: 0.47, holdEnd: 0.61 },
  { key: "experience", wallSide: 1, depthFrac: 0.73, yaw: 34, holdStart: 0.7, holdEnd: 0.82 },
  { key: "tv", wallSide: 0, depthFrac: 0.84, yaw: 0, holdStart: 0.89, holdEnd: 1.0 },
] as const;

/** Text crossfade windows [inStart, fullStart, fullEnd, outEnd] synced contiguously with MOBILE_STATIONS. */
export const MOBILE_CARD_WINDOWS: ReadonlyArray<[number, number, number, number]> = [
  [0.0, 0.0, 0.16, 0.235],
  [0.195, 0.24, 0.39, 0.465],
  [0.425, 0.47, 0.62, 0.695],
  [0.655, 0.7, 0.83, 0.885],
];

export interface MobileCameraPose {
  travel: number;
  yaw: number;
  pitch: number;
  camX: number;
  camY: number;
  stationSide: number;
  stationDepth: number;
  calmHold: number;
  panelHalfZ: number;
  panelHalfY: number;
}

function easeSmooth01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export interface MobilePanelFrame {
  camXMag: number;
  panelHalfZ: number;
  panelHalfY: number;
  panelSizeW: number;
  panelSizeH: number;
  panelCenterY: number;
}

/**
 * Computes mobile 3/4 corridor stand-back distance & exact engraved wall quad size
 * from viewport dimensions, FOV, aspect ratio, navbar top clearance, and ~8% side margins.
 */
export function computeMobilePanelFrame(
  vw: number,
  vh: number,
  fovDeg: number,
  P: number,
  L: number,
  roomHalfW: number,
  roomHalfH: number,
  yawDeg = 34,
): MobilePanelFrame {
  const halfFovRad = ((fovDeg * 0.5) * Math.PI) / 180;
  const tanHalfY = Math.max(0.15, Math.tan(halfFovRad));
  const yawRad = (Math.max(15, Math.abs(yawDeg)) * Math.PI) / 180;
  const sinA = Math.sin(yawRad);
  const cosA = Math.cos(yawRad);

  const camXMag = Math.max(24, Math.min(roomHalfW * 0.28, 112));
  const wallDist = roomHalfW + camXMag;
  const dz = wallDist / Math.tan(yawRad);
  const eyeDist = Math.hypot(wallDist, dz);

  // Guarantee ~8% side margins, right dot clearance, AND zero overlap between same-wall stations on portrait tablets
  const maxScreenHalfW = Math.max(100, Math.min(vw * 0.415, vw * 0.5 - 40));
  const halfWorldWFromScreen = (maxScreenHalfW * eyeDist) / (P * sinA + maxScreenHalfW * cosA);
  const maxGapHalfW = Math.max(180, L * 0.088);
  const halfWorldW = Math.min(halfWorldWFromScreen, roomHalfH * 0.62, maxGapHalfW);
  const nearDepth = Math.max(140, eyeDist - halfWorldW * cosA);

  // Vertical fit clearing top fixed Nav (82px) & bottom safe edge (22px)
  const navClearTop = 82;
  const bottomClear = 22;
  const availScreenH = Math.max(260, vh - navClearTop - bottomClear);
  const screenMidOffsetDown = (navClearTop - bottomClear) * 0.5;
  const centerYWorld = -screenMidOffsetDown * (eyeDist / Math.max(1, P));
  const panelCenterY = Math.max(-0.18, Math.min(0.02, centerYWorld / Math.max(1, roomHalfH)));
  const halfWorldH = Math.min(
    roomHalfH * 0.84,
    (availScreenH * 0.48) * (nearDepth / Math.max(1, P)),
  );

  const panelSizeW = Math.max(0.7, (halfWorldW * 2) / Math.max(1, roomHalfH));
  const panelSizeH = Math.max(0.95, (halfWorldH * 2) / Math.max(1, roomHalfH));
  const panelHalfY = Math.min(0.88, Math.max(0.55, (halfWorldH / Math.max(1, roomHalfH)) * 1.12));
  const panelHalfZ = Math.min(0.095, Math.max(0.042, (halfWorldW / Math.max(1, L)) * 1.25));

  return {
    camXMag,
    panelHalfZ,
    panelHalfY,
    panelSizeW,
    panelSizeH,
    panelCenterY,
  };
}

function computeMobileWallOffsets(metrics: TunnelMetrics) {
  return computeMobilePanelFrame(
    metrics.vw,
    metrics.vh,
    metrics.fovDeg,
    metrics.P,
    metrics.L,
    metrics.roomHalfW,
    metrics.roomHalfH,
    34,
  );
}

export function sampleMobileCamera(
  p: number,
  metrics: TunnelMetrics,
  reduceMotion = false,
): MobileCameraPose {
  const clamped = Math.max(0, Math.min(1, p));
  const { camXMag, panelHalfZ, panelHalfY } = computeMobileWallOffsets(metrics);
  const camXFor = (side: -1 | 0 | 1) => (side === 0 ? 0 : -side * camXMag);
  // Intersect camera gaze ray at yaw with target wall (x = side * roomHalfW) so station panel sits dead-center
  const travelFor = (st: MobileCameraStation) => {
    if (st.wallSide === 0) return metrics.L;
    const wallDist = metrics.roomHalfW + camXMag;
    const yawRad = (Math.max(15, Math.abs(st.yaw)) * Math.PI) / 180;
    const dz = wallDist / Math.tan(yawRad);
    return Math.max(0, metrics.P + st.depthFrac * metrics.L - dz);
  };

  const first = MOBILE_STATIONS[0]!;
  if (clamped <= first.holdEnd) {
    return {
      travel: travelFor(first),
      yaw: first.yaw,
      pitch: 0,
      camX: camXFor(first.wallSide),
      camY: 0,
      stationSide: first.wallSide,
      stationDepth: first.depthFrac,
      calmHold: 1,
      panelHalfZ,
      panelHalfY,
    };
  }

  for (let i = 0; i < MOBILE_STATIONS.length; i += 1) {
    const st = MOBILE_STATIONS[i]!;
    if (clamped <= st.holdEnd) {
      return {
        travel: travelFor(st),
        yaw: st.yaw,
        pitch: 0,
        camX: camXFor(st.wallSide),
        camY: 0,
        stationSide: st.wallSide,
        stationDepth: st.depthFrac,
        calmHold: st.wallSide === 0 ? 0 : 1,
        panelHalfZ,
        panelHalfY,
      };
    }

    const next = MOBILE_STATIONS[i + 1];
    if (next && clamped < next.holdStart) {
      const span = Math.max(1e-5, next.holdStart - st.holdEnd);
      const u = (clamped - st.holdEnd) / span;

      if (reduceMotion) {
        const pick = u < 0.5 ? st : next;
        return {
          travel: travelFor(pick),
          yaw: pick.yaw,
          pitch: 0,
          camX: camXFor(pick.wallSide),
          camY: 0,
          stationSide: pick.wallSide,
          stationDepth: pick.depthFrac,
          calmHold: pick.wallSide === 0 ? 0 : 1,
          panelHalfZ,
          panelHalfY,
        };
      }

      const e = easeSmooth01(u);
      const travelStart = travelFor(st);
      const travelEnd = travelFor(next);
      const travel = travelStart + (travelEnd - travelStart) * e;
      const xA = camXFor(st.wallSide);
      const xB = camXFor(next.wallSide);
      const camX = xA + (xB - xA) * e;
      const yaw = st.yaw + (next.yaw - st.yaw) * e;

      const exitCalm = st.wallSide !== 0 && u < 0.2 ? 1 - easeSmooth01(u / 0.2) : 0;
      const enterCalm = next.wallSide !== 0 && u > 0.8 ? easeSmooth01((u - 0.8) / 0.2) : 0;
      const useNext = u >= 0.5 && next.wallSide !== 0;

      return {
        travel,
        yaw,
        pitch: 0,
        camX,
        camY: 0,
        stationSide: useNext ? next.wallSide : st.wallSide,
        stationDepth: useNext ? next.depthFrac : st.depthFrac,
        calmHold: Math.max(exitCalm, enterCalm),
        panelHalfZ,
        panelHalfY,
      };
    }
  }

  const last = MOBILE_STATIONS[MOBILE_STATIONS.length - 1]!;
  return {
    travel: travelFor(last),
    yaw: last.yaw,
    pitch: 0,
    camX: camXFor(last.wallSide),
    camY: 0,
    stationSide: last.wallSide,
    stationDepth: last.depthFrac,
    calmHold: 0,
    panelHalfZ,
    panelHalfY,
  };
}

// CRT power-on beats (scroll-linked & fully reversible; open cleanly by p = 0.925 so Station 5 is live)
export const CRT_BEATS = {
  lineStart: 0.86,
  lineEnd: 0.88,
  shutterStart: 0.88,
  shutterEnd: 0.915,
  flashPeak: 0.875,
  noiseStart: 0.895,
  noisePeak: 0.915,
  noiseEnd: 0.935,
  loopPlayAt: 0.925,
} as const;
