import * as THREE from "three";
import { TUNNEL_FIX_ENABLED } from "@/components/genzone/scene1/config";

export interface ArtworkTileSpec {
  id: string;
  title: string;
  category: string;
  venue: string;
  year: string;
  dotColor: string;
  style:
    | "solar"
    | "coral"
    | "bloom"
    | "drift"
    | "cobalt"
    | "strata"
    | "lattice"
    | "static"
    | "verdant"
    | "monolith"
    | "prism"
    | "thermal"
    | "glacier"
    | "meridian";
}

const ARTWORKS_DATA: readonly ArtworkTileSpec[] = [
  { id: "01", title: "Solar Threshold", category: "LIGHT ARCHITECTURE", venue: "KUNSTHAL ROTTERDAM", year: "2025", dotColor: "#a89074", style: "solar" },
  { id: "02", title: "Coral Memory", category: "GENERATIVE SCULPTURE", venue: "BEELDHUIS MUSEUM", year: "2025", dotColor: "#9e7c74", style: "coral" },
  { id: "03", title: "Signal Bloom", category: "LED CEILING", venue: "HALLEN NORD", year: "2025", dotColor: "#817c96", style: "bloom" },
  { id: "04", title: "Drift", category: "MOTION STUDY", venue: "KAAI DANCE COMPANY", year: "2025", dotColor: "#8a6868", style: "drift" },
  { id: "05", title: "Cobalt Echo", category: "SPATIAL PROJECTION", venue: "STEDELIJK LAB", year: "2024", dotColor: "#6d7f96", style: "cobalt" },
  { id: "06", title: "Amber Strata", category: "KINETIC RELIEF", venue: "PALAIS DE TOKYO", year: "2024", dotColor: "#947c6a", style: "strata" },
  { id: "07", title: "Phase Lattice", category: "OPTICAL PRINT", venue: "V2_ LAB", year: "2024", dotColor: "#6e878d", style: "lattice" },
  { id: "08", title: "Velvet Static", category: "AUDIO-REACTIVE FIELD", venue: "KRAFTWERK BERLIN", year: "2024", dotColor: "#80768a", style: "static" },
  { id: "09", title: "Verdant Pulse", category: "BIO-ALGORITHMIC FILM", venue: "HET NIEUWE INSTITUUT", year: "2024", dotColor: "#6d827a", style: "verdant" },
  { id: "10", title: "Monolith Tide", category: "ARCHITECTURAL MURAL", venue: "MUDAM LUXEMBOURG", year: "2023", dotColor: "#6f7985", style: "monolith" },
  { id: "11", title: "Prism Drift", category: "REFRACTIVE DISPLAY", venue: "ARS ELECTRONICA", year: "2023", dotColor: "#8b7680", style: "prism" },
  { id: "12", title: "Thermal Horizon", category: "INFRARED CAPTURE", venue: "EYE FILM MUSEUM", year: "2023", dotColor: "#967f6e", style: "thermal" },
  { id: "13", title: "Glacier Trace", category: "LIDAR LANDSCAPE", venue: "ZKM KARLSRUHE", year: "2023", dotColor: "#778d9c", style: "glacier" },
  { id: "14", title: "Zero Meridian", category: "PERMANENT PAVILION", venue: "ROTTERDAM HARBOUR", year: "2023", dotColor: "#8f98a3", style: "meridian" },
];

function createSeededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function drawProceduralArtwork(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  art: ArtworkTileSpec,
  idx: number,
) {
  const rand = createSeededRandom(1409 + idx * 7919);
  ctx.save();
  ctx.fillStyle = "#1b2026";
  ctx.fillRect(0, 0, w, h);

  switch (art.style) {
    case "solar": {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#2a2c30");
      bg.addColorStop(0.58, "#544d46");
      bg.addColorStop(1, "#312f2e");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      const sun = ctx.createRadialGradient(w * 0.5, h * 0.44, w * 0.02, w * 0.5, h * 0.44, w * 0.28);
      sun.addColorStop(0, "rgba(182, 168, 146, 0.55)");
      sun.addColorStop(0.55, "rgba(136, 118, 98, 0.22)");
      sun.addColorStop(1, "rgba(42, 44, 48, 0)");
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#1f2328";
      ctx.fillRect(0, h * 0.66, w, h * 0.34);
      ctx.fillStyle = "rgba(196, 190, 180, 0.22)";
      ctx.fillRect(w * 0.18, h * 0.66, w * 0.64, 1.5);
      break;
    }
    case "coral": {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#5a6169");
      bg.addColorStop(1, "#3a4047");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.54;
      const tones = ["rgba(154, 122, 114, 0.42)", "rgba(176, 148, 138, 0.32)", "rgba(128, 102, 98, 0.38)"];
      for (let i = 0; i < 3; i += 1) {
        ctx.fillStyle = tones[i]!;
        ctx.beginPath();
        ctx.ellipse(
          cx + (i - 1) * w * 0.08,
          cy + (i % 2 ? -h * 0.04 : h * 0.03),
          w * (0.14 + i * 0.03),
          h * (0.24 - i * 0.02),
          (i - 1) * 0.22,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      break;
    }
    case "bloom": {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#232630");
      bg.addColorStop(1, "#2f323d");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      const clouds = [
        { x: w * 0.38, y: h * 0.45, r: w * 0.44, c: "rgba(128, 124, 148, 0.38)" },
        { x: w * 0.65, y: h * 0.58, r: w * 0.38, c: "rgba(116, 134, 148, 0.3)" },
      ];
      clouds.forEach((cl) => {
        const g = ctx.createRadialGradient(cl.x, cl.y, 0, cl.x, cl.y, cl.r);
        g.addColorStop(0, cl.c);
        g.addColorStop(1, "rgba(35, 38, 48, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      });
      break;
    }
    case "drift": {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#36292c");
      bg.addColorStop(0.55, "#473337");
      bg.addColorStop(1, "#231d20");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      for (let i = -2; i <= 2; i += 1) {
        ctx.fillStyle = `rgba(24, 20, 23, ${0.24 - Math.abs(i) * 0.05})`;
        ctx.beginPath();
        ctx.ellipse(w * 0.5 + i * w * 0.05, h * 0.52, w * 0.07, h * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(196, 174, 170, 0.24)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(w * 0.2, h * 0.56);
      ctx.quadraticCurveTo(w * 0.5, h * 0.38, w * 0.8, h * 0.52);
      ctx.stroke();
      break;
    }
    case "cobalt": {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#222c38");
      bg.addColorStop(1, "#313f4f");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      for (let i = 1; i <= 4; i += 1) {
        ctx.strokeStyle = `rgba(170, 186, 204, ${0.32 - i * 0.055})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * (0.1 + i * 0.085), 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case "strata": {
      const bands = ["#2a292b", "#3b3735", "#524943", "#3f3b39", "#252629"];
      const bh = h / bands.length;
      bands.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, i * bh, w, bh + 1);
      });
      ctx.fillStyle = "rgba(205, 196, 184, 0.16)";
      ctx.fillRect(0, bh * 2, w, 1.5);
      break;
    }
    case "lattice": {
      ctx.fillStyle = "#242d34";
      ctx.fillRect(0, 0, w, h);
      const cols = 6;
      const rows = 4;
      const pad = w * 0.12;
      const cw = (w - pad * 2) / cols;
      const ch = (h - pad * 2) / rows;
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const dist = Math.hypot(x - (cols - 1) / 2, y - (rows - 1) / 2);
          const lum = 28 + Math.max(0, 1 - dist * 0.28) * 14;
          ctx.fillStyle = `hsl(206, 14%, ${lum}%)`;
          ctx.fillRect(pad + x * cw + 5, pad + y * ch + 5, cw - 10, ch - 10);
        }
      }
      break;
    }
    case "static": {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#27262e");
      bg.addColorStop(1, "#363440");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 11; i += 1) {
        const y = h * (0.24 + (i / 10) * 0.52);
        const lineW = w * (0.34 + Math.sin(i * 0.8 + rand() * 0.5) * 0.16);
        ctx.fillStyle = `rgba(182, 178, 194, ${0.12 + (i % 3) * 0.05})`;
        ctx.fillRect((w - lineW) * 0.5, y, lineW, 1.5);
      }
      break;
    }
    case "verdant": {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#26302d");
      bg.addColorStop(0.65, "#35423d");
      bg.addColorStop(1, "#1e2624");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i += 1) {
        const x = w * (0.32 + i * 0.12);
        const topY = h * (0.24 + (i % 2) * 0.14);
        ctx.strokeStyle = "rgba(164, 184, 176, 0.28)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, h * 0.82);
        ctx.lineTo(x, topY);
        ctx.stroke();
      }
      break;
    }
    case "monolith": {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#363f48");
      bg.addColorStop(1, "#22282f");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      const slabs = [
        { x: 0.24, w: 0.14, h: 0.52, c: "#4b5560" },
        { x: 0.43, w: 0.16, h: 0.66, c: "#5a6570" },
        { x: 0.64, w: 0.12, h: 0.44, c: "#414a54" },
      ];
      slabs.forEach((s) => {
        ctx.fillStyle = s.c;
        ctx.fillRect(w * s.x, h * (1 - s.h), w * s.w, h * s.h);
      });
      break;
    }
    case "prism": {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#24252c");
      bg.addColorStop(1, "#34323b");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      const beam = ctx.createLinearGradient(w * 0.46, h * 0.5, w, h * 0.5);
      beam.addColorStop(0, "rgba(176, 170, 182, 0.22)");
      beam.addColorStop(1, "rgba(52, 50, 59, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.48);
      ctx.lineTo(w, h * 0.24);
      ctx.lineTo(w, h * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(196, 198, 204, 0.38)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w * 0.44, h * 0.28);
      ctx.lineTo(w * 0.58, h * 0.7);
      ctx.lineTo(w * 0.3, h * 0.7);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case "thermal": {
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.04, w * 0.5, h * 0.5, w * 0.58);
      bg.addColorStop(0, "#6a5b4f");
      bg.addColorStop(0.45, "#423836");
      bg.addColorStop(1, "#222227");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(192, 180, 168, 0.2)";
      ctx.lineWidth = 1.5;
      for (let i = 1; i <= 3; i += 1) {
        ctx.beginPath();
        ctx.ellipse(w * 0.5, h * 0.5, w * 0.1 * i, h * 0.08 * i, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case "glacier": {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#27323c");
      bg.addColorStop(0.6, "#3e4d5a");
      bg.addColorStop(1, "#556573");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      for (let row = 0; row < 6; row += 1) {
        ctx.strokeStyle = `rgba(196, 210, 222, ${0.14 + row * 0.035})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const baseY = h * (0.3 + row * 0.1);
        for (let x = 0; x <= w; x += w / 20) {
          const ridge = Math.sin(x * 0.009 + row * 0.7) * 9;
          if (x === 0) ctx.moveTo(x, baseY + ridge);
          else ctx.lineTo(x, baseY + ridge);
        }
        ctx.stroke();
      }
      break;
    }
    default: {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#232930");
      bg.addColorStop(1, "#313942");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(194, 204, 214, 0.36)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(194, 204, 214, 0.16)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.14);
      ctx.lineTo(w * 0.5, h * 0.86);
      ctx.moveTo(w * 0.14, h * 0.5);
      ctx.lineTo(w * 0.86, h * 0.5);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

function createConnectedTileCanvas(art: ArtworkTileSpec, idx: number, w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.save();
  ctx.filter = "saturate(0.32) contrast(0.84) brightness(0.84)";
  drawProceduralArtwork(ctx, w, h, art, idx);
  ctx.filter = "none";
  ctx.fillStyle = "rgba(24, 30, 38, 0.24)";
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  ctx.strokeStyle = "rgba(18, 24, 30, 0.35)";
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  return canvas;
}

export interface FloatingTunnelEngineHandle {
  renderFrame: (params: {
    scrollCurrent: number;
    now: number;
    dt: number;
    swayX: number;
    swayY: number;
    totalBurnEnergy: number;
    portalProgress: number;
    portalApproach: number;
    portalEntryOpen?: number;
    isDarkMode: boolean;
    isMotionPaused: boolean;
  }) => void;
  setGalleryPhotos: (urls: readonly string[]) => void;
  setTheme: (isDarkMode: boolean) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

export interface FloatingTunnelEngineConfig {
  container: HTMLElement;
  isMobile: boolean;
  maxBeatIndex: number;
}

export function createFloatingTunnelEngine({
  container,
  isMobile,
  maxBeatIndex,
}: FloatingTunnelEngineConfig): FloatingTunnelEngineHandle {
  const vw = container.clientWidth || window.innerWidth || 1440;
  const vh = Math.max(1, container.clientHeight || window.innerHeight || 900);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isMobile,
    alpha: false,
    stencil: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5));
  renderer.setSize(vw, vh);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, vw / vh, 0.1, 72);
  scene.add(camera);

  const darkBgColor = new THREE.Color("#2c3a47");
  const lightBgColor = new THREE.Color("#e6ebf1");
  scene.background = darkBgColor.clone();
  scene.fog = new THREE.Fog(darkBgColor.clone(), 6, 46);

  const TUNNEL_RADIUS = 4.55;
  const RING_SPACING_Z = 3.58;
  const STEP_Z = RING_SPACING_Z * 2.05;
  const PORTAL_Z = -maxBeatIndex * STEP_Z + 2.8;
  const TOTAL_LENGTH = Math.abs(PORTAL_Z) + 18;

  const dustCount = isMobile ? 48 : 85;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustRand = createSeededRandom(8891);
  for (let i = 0; i < dustCount; i += 1) {
    const ang = dustRand() * Math.PI * 2;
    const rad = (0.14 + dustRand() * 0.68) * (TUNNEL_RADIUS - 0.6);
    dustPositions[i * 3] = Math.cos(ang) * rad;
    dustPositions[i * 3 + 1] = Math.sin(ang) * rad;
    dustPositions[i * 3 + 2] = 12 - dustRand() * (TOTAL_LENGTH - 8);
  }
  const dustGeom = new THREE.BufferGeometry();
  dustGeom.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xb0c2d4,
    size: 0.032,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeom, dustMat);
  scene.add(dustPoints);

  const emberCount = isMobile ? 48 : 88;
  const emberPositions = new Float32Array(emberCount * 3);
  const emberSpeeds = new Float32Array(emberCount);
  const emberRand = createSeededRandom(4421);
  for (let i = 0; i < emberCount; i += 1) {
    const ang = emberRand() * Math.PI * 2;
    const rad = (0.18 + emberRand() * 0.72) * (TUNNEL_RADIUS - 0.55);
    emberPositions[i * 3] = Math.cos(ang) * rad;
    emberPositions[i * 3 + 1] = Math.sin(ang) * rad;
    emberPositions[i * 3 + 2] = 10 - emberRand() * 80;
    emberSpeeds[i] = 0.5 + emberRand() * 1.4;
  }
  const emberGeom = new THREE.BufferGeometry();
  emberGeom.setAttribute("position", new THREE.BufferAttribute(emberPositions, 3));
  const emberMat = new THREE.PointsMaterial({
    color: 0xffa658,
    size: 0.055,
    transparent: true,
    opacity: 0.12,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const emberPoints = new THREE.Points(emberGeom, emberMat);
  scene.add(emberPoints);

  const GM_PACE = [1, 0.86, 1.12, 0.94];
  const GM_ORBIT_SPEED = 0.18;
  const TILES_PER_RING = 6;
  const RING_START = -3;
  const RING_END = Math.ceil(Math.abs(PORTAL_Z) / RING_SPACING_Z) + 2;
  const ANGLE_PITCH = (Math.PI * 2) / TILES_PER_RING;
  const TILE_ARC_W = (Math.PI * 2 * TUNNEL_RADIUS) / TILES_PER_RING + 0.03;
  const TILE_AXIAL_H = RING_SPACING_Z + 0.03;

  function buildConnectedPipeTileGeometry(): THREE.PlaneGeometry {
    const arcSegs = isMobile ? 10 : 14;
    const geom = new THREE.PlaneGeometry(TILE_ARC_W, TILE_AXIAL_H, arcSegs, 1);
    const posAttr = geom.attributes["position"] as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const r = TUNNEL_RADIUS;
    for (let i = 0; i < arr.length; i += 3) {
      const bx = arr[i]!;
      const by = arr[i + 1]!;
      const dTheta = bx / r;
      arr[i] = r * Math.sin(dTheta);
      arr[i + 1] = by;
      arr[i + 2] = r * (1 - Math.cos(dTheta));
    }
    posAttr.needsUpdate = true;
    return geom;
  }

  const darkTileBaseColor = new THREE.Color(0xaab4be);
  const lightTileBaseColor = new THREE.Color(0xcbd2da);
  const emberTileTintColor = new THREE.Color(0xdcb08a);
  const portalWhiteColor = new THREE.Color("#ffffff");
  const workingTileColor = new THREE.Color();

  const textures: THREE.Texture[] = [];
  const geometries: THREE.BufferGeometry[] = [dustGeom, emberGeom];
  const materials: THREE.Material[] = [dustMat, emberMat];
  const tileW = isMobile ? 256 : 512;
  const tileH = Math.round(tileW * (TILE_AXIAL_H / TILE_ARC_W));
  let isDisposed = false;
  let loadedPhotoKey = "";

  const artworkMaterials = ARTWORKS_DATA.map((art, idx) => {
    const artCanvas = createConnectedTileCanvas(art, idx, tileW, tileH);
    const tex = new THREE.CanvasTexture(artCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = isMobile ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy());
    textures.push(tex);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: darkTileBaseColor.clone(),
      fog: true,
      side: THREE.FrontSide,
    });
    materials.push(mat);
    return mat;
  });

  const paintPhotoOntoTile = (mat: THREE.MeshBasicMaterial, url: string) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      if (isDisposed || !img.naturalWidth || !img.naturalHeight) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = tileW;
        canvas.height = tileH;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const scale = Math.max(tileW / img.naturalWidth, tileH / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        const dx = (tileW - dw) * 0.5;
        const dy = (tileH - dh) * 0.5;

        // Solid backing so transparent PNG gallery assets blend cleanly into dark walls
        ctx.fillStyle = "#182028";
        ctx.fillRect(0, 0, tileW, tileH);

        ctx.save();
        if (!isMobile) {
          ctx.filter = "saturate(0.70) contrast(0.92) brightness(0.62)";
        }
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.filter = "none";
        ctx.fillStyle = isMobile ? "rgba(14, 22, 30, 0.56)" : "rgba(14, 22, 30, 0.42)";
        ctx.fillRect(0, 0, tileW, tileH);
        ctx.restore();

        ctx.strokeStyle = "rgba(12, 16, 22, 0.48)";
        ctx.lineWidth = 1;
        ctx.strokeRect(0.5, 0.5, tileW - 1, tileH - 1);

        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.anisotropy = isMobile ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy());

        const oldTex = mat.map;
        mat.map = tex;
        mat.needsUpdate = true;
        textures.push(tex);
        if (oldTex) oldTex.dispose();
      } catch {
        // Keep procedural tile fallback if canvas draw is blocked
      }
    };
    img.src = url;
  };

  const sharedCurvedTileGeom = buildConnectedPipeTileGeometry();
  geometries.push(sharedCurvedTileGeom);

  const ringStates: Array<{
    index: number;
    z: number;
    driftDir: number;
    offset: number;
    group: THREE.Group;
  }> = [];

  const basisX = new THREE.Vector3();
  const basisY = new THREE.Vector3(0, 0, -1);
  const basisZ = new THREE.Vector3();
  const basisMat = new THREE.Matrix4();

  const placeTileOnRing = (mesh: THREE.Mesh, theta: number) => {
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    mesh.position.set(cosT * TUNNEL_RADIUS, sinT * TUNNEL_RADIUS, 0);
    basisX.set(-sinT, cosT, 0);
    basisZ.set(-cosT, -sinT, 0);
    basisMat.makeBasis(basisX, basisY, basisZ);
    mesh.quaternion.setFromRotationMatrix(basisMat);
  };

  for (let r = RING_START; r <= RING_END; r += 1) {
    const ringZ = -r * RING_SPACING_Z;
    const absR = Math.abs(r);
    const driftDir = absR % 2 === 0 ? 1 : -1;
    const ringGroup = new THREE.Group();
    ringGroup.position.set(0, 0, ringZ);
    const initialOffset = r * ANGLE_PITCH * 0.37;
    ringGroup.rotation.z = initialOffset;

    const rawBay = Math.floor(r / 2);
    const primaryArtworkIdx = ((rawBay % ARTWORKS_DATA.length) + ARTWORKS_DATA.length) % ARTWORKS_DATA.length;

    for (let k = 0; k < TILES_PER_RING; k += 1) {
      const artworkIdx =
        k === 0
          ? primaryArtworkIdx
          : (primaryArtworkIdx + k * 3 + (absR % 2) * 2) % ARTWORKS_DATA.length;
      const mesh = new THREE.Mesh(sharedCurvedTileGeom, artworkMaterials[artworkIdx]!);
      placeTileOnRing(mesh, k * ANGLE_PITCH);
      ringGroup.add(mesh);
    }

    scene.add(ringGroup);
    ringStates.push({ index: absR, z: ringZ, driftDir, offset: initialOffset, group: ringGroup });
  }

  function createPortalTexture(kind: "core" | "ring"): THREE.CanvasTexture {
    const size = isMobile ? 256 : 512;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    const c = size * 0.5;
    ctx.clearRect(0, 0, size, size);

    if (kind === "core") {
      const grad = ctx.createRadialGradient(c, c, size * 0.02, c, c, c);
      grad.addColorStop(0, "rgba(255, 255, 255, 1)");
      grad.addColorStop(0.32, "rgba(255, 255, 255, 0.96)");
      grad.addColorStop(0.58, "rgba(232, 242, 255, 0.52)");
      grad.addColorStop(0.82, "rgba(210, 178, 255, 0.14)");
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    } else {
      const ringGrad = ctx.createRadialGradient(c, c, size * 0.24, c, c, c);
      ringGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
      ringGrad.addColorStop(0.45, "rgba(255, 255, 255, 0.95)");
      ringGrad.addColorStop(0.62, "rgba(176, 224, 255, 0.72)");
      ringGrad.addColorStop(0.78, "rgba(242, 134, 206, 0.36)");
      ringGrad.addColorStop(1, "rgba(128, 86, 232, 0)");
      ctx.fillStyle = ringGrad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.push(tex);
    return tex;
  }

  const portalGroup = new THREE.Group();
  portalGroup.position.set(0, 0, PORTAL_Z);

  const portalBloomGeo = new THREE.PlaneGeometry(TUNNEL_RADIUS * 2.45, TUNNEL_RADIUS * 2.45);
  const portalCoreGeo = new THREE.PlaneGeometry(TUNNEL_RADIUS * 2.05, TUNNEL_RADIUS * 2.05);
  const portalRingGeo = new THREE.RingGeometry(TUNNEL_RADIUS * 0.86, TUNNEL_RADIUS * 0.96, isMobile ? 40 : 64);
  geometries.push(portalBloomGeo, portalCoreGeo, portalRingGeo);

  const portalBloomMat = new THREE.MeshBasicMaterial({
    map: createPortalTexture("ring"),
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const portalCoreMat = new THREE.MeshBasicMaterial({
    map: createPortalTexture("core"),
    transparent: true,
    opacity: 0.4,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const portalRingMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  materials.push(portalBloomMat, portalCoreMat, portalRingMat);

  const portalBloomMesh = new THREE.Mesh(portalBloomGeo, portalBloomMat);
  portalBloomMesh.position.z = 0.05;
  portalGroup.add(portalBloomMesh);

  const portalCoreMesh = new THREE.Mesh(portalCoreGeo, portalCoreMat);
  portalCoreMesh.position.z = 0.12;
  portalGroup.add(portalCoreMesh);

  const portalRingMesh = new THREE.Mesh(portalRingGeo, portalRingMat);
  portalRingMesh.position.z = 0.18;
  portalGroup.add(portalRingMesh);

  scene.add(portalGroup);

  const paintTimers: number[] = [];

  return {
    setGalleryPhotos(urls: readonly string[]) {
      const clean = urls.filter((u) => typeof u === "string" && u.trim().length > 0);
      if (clean.length === 0) return;
      const nextKey = clean.join("|");
      if (nextKey === loadedPhotoKey) return;
      loadedPhotoKey = nextKey;
      // Stagger texture canvas builds + WebGL uploads so mobile scrolling never freezes
      for (let i = 0; i < artworkMaterials.length; i += 1) {
        const mat = artworkMaterials[i]!;
        const url = clean[i % clean.length]!;
        const delayMs = isMobile ? i * 55 : i * 24;
        const tid = window.setTimeout(() => {
          if (!isDisposed) paintPhotoOntoTile(mat, url);
        }, delayMs);
        paintTimers.push(tid);
      }
    },
    setTheme(isDarkMode: boolean) {
      const targetBg = isDarkMode ? darkBgColor : lightBgColor;
      (scene.background as THREE.Color).copy(targetBg);
      if (scene.fog) scene.fog.color.copy(targetBg);
      dustPoints.visible = isDarkMode;
      const baseTile = isDarkMode ? darkTileBaseColor : lightTileBaseColor;
      for (let i = 0; i < artworkMaterials.length; i += 1) {
        artworkMaterials[i]!.color.copy(baseTile);
      }
    },
    resize(width: number, height: number) {
      const safeW = Math.max(1, width);
      const safeH = Math.max(1, height);
      const dpr = Math.min(window.devicePixelRatio || 1, safeW < 768 ? 1.25 : 1.5);
      camera.aspect = safeW / safeH;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(dpr);
      renderer.setSize(safeW, safeH);
    },
    renderFrame({
      scrollCurrent,
      now,
      dt,
      swayX,
      swayY,
      totalBurnEnergy,
      portalProgress,
      portalApproach,
      portalEntryOpen = 1,
      isDarkMode,
      isMotionPaused,
    }) {
      const entryT = clamp(portalEntryOpen, 0, 1);
      const entrySmooth = smoothstep(0, 1, entryT);
      const entryAdvance = (1 - entrySmooth) * -1.4;
      const camZ = -scrollCurrent * STEP_Z + 5.6 + entryAdvance;
      if (TUNNEL_FIX_ENABLED) {
        camera.position.set(0, 0, camZ);
        camera.up.set(0, 1, 0);
        camera.lookAt(0, 0, camZ - 16);
      } else {
        camera.position.set(swayX, swayY, camZ);
        camera.up.set(0, 1, 0);
        camera.lookAt(swayX * 0.35, swayY * 0.35, camZ - 16);
      }
      if (typeof window !== "undefined") {
        (window as unknown as { __gzTunnelCamera?: { x: number; y: number; z: number } }).__gzTunnelCamera = {
          x: camera.position.x,
          y: camera.position.y,
          z: Number(camera.position.z.toFixed(4)),
        };
      }

      const entryPortalBlend = TUNNEL_FIX_ENABLED
        ? entryT <= 0.005
          ? 0
          : 1 - smoothstep(0.28, 0.68, entryT)
        : 1 - smoothstep(0.28, 0.68, entryT);
      portalGroup.position.z = PORTAL_Z * (1 - entryPortalBlend) + (camZ - 24) * entryPortalBlend;
      const gateScale =
        (0.72 + portalApproach * 0.28 + Math.pow(portalProgress, 1.8) * 1.15) * (1 - entryPortalBlend * 0.28);
      portalGroup.visible = TUNNEL_FIX_ENABLED
        ? scrollCurrent > Math.max(0, maxBeatIndex - 3.8) || (entryT > 0.005 && entryPortalBlend > 0.02)
        : scrollCurrent > Math.max(0, maxBeatIndex - 3.8) || entryPortalBlend > 0.02;
      portalGroup.scale.set(gateScale, gateScale, 1);
      portalBloomMesh.rotation.z = now * 0.00028 + portalProgress * 2.2 + (1 - entrySmooth) * 1.4;
      const entryCoreBoost = entryPortalBlend * 0.32;
      const exitActive = scrollCurrent > Math.max(0, maxBeatIndex - 3.8) || portalProgress > 0.01;
      if (TUNNEL_FIX_ENABLED && !exitActive && entryT <= 0.005) {
        portalCoreMat.opacity = 0;
        portalBloomMat.opacity = 0;
        portalRingMat.opacity = 0;
      } else {
        portalCoreMat.opacity = clamp(0.08 + portalApproach * 0.34 + portalProgress * 0.95 + entryCoreBoost, 0, 1);
        portalBloomMat.opacity = clamp(0.06 + portalApproach * 0.28 + portalProgress * 0.85 + entryCoreBoost * 1.25, 0, 1);
        portalRingMat.opacity = clamp(0.1 + portalApproach * 0.35 + Math.sin(portalProgress * Math.PI) * 0.7 + entryCoreBoost * 0.35, 0, 1);
      }

      // Wider lens during keyhole opening draws surrounding gallery photo rings right into the center circle
      const entryFovShift = (1 - entrySmooth) * 28;
      const targetFov =
        62 + entryFovShift + smoothstep(0.08, 0.78, portalProgress) * 26 * (1 - smoothstep(0.84, 1, portalProgress) * 0.55);
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }

      const baseTile = isDarkMode ? darkTileBaseColor : lightTileBaseColor;
      workingTileColor.copy(baseTile).lerp(emberTileTintColor, totalBurnEnergy * (isDarkMode ? 0.28 : 0.14));
      if (portalProgress > 0.02) {
        workingTileColor.lerp(portalWhiteColor, smoothstep(0.1, 0.72, portalProgress) * 0.85);
      }
      for (let m = 0; m < artworkMaterials.length; m += 1) {
        artworkMaterials[m]!.color.copy(workingTileColor);
      }

      if (dustPoints.visible) {
        dustPoints.rotation.z = now * 0.000035;
      }

      emberMat.opacity =
        ((isDarkMode ? 0.12 : 0.08) + totalBurnEnergy * 0.55) * (1 - smoothstep(0.65, 0.9, portalProgress));
      emberMat.size = 0.048 + totalBurnEnergy * 0.038 + portalProgress * 0.04;
      const ePos = emberGeom.attributes["position"] as THREE.BufferAttribute;
      const eArr = ePos.array as Float32Array;
      const driftBoost = 1 + totalBurnEnergy * 5.2 + portalProgress * 8.5;
      for (let i = 0; i < emberCount; i += 1) {
        const zIdx = i * 3 + 2;
        eArr[zIdx] = eArr[zIdx]! + emberSpeeds[i]! * dt * driftBoost;
        if (eArr[zIdx]! > camZ + 4) {
          eArr[zIdx] = camZ - 54 - (i % 14);
        } else if (eArr[zIdx]! < camZ - 68) {
          eArr[zIdx] = camZ - 4;
        }
      }
      ePos.needsUpdate = true;
      emberPoints.rotation.z = -now * 0.00009;

      const portalSpinBoost = 1 + Math.pow(portalProgress, 1.6) * 4.5;
      for (let r = 0; r < ringStates.length; r += 1) {
        const rs = ringStates[r]!;
        const dzToCam = rs.z - camZ;
        if (dzToCam > 8 || dzToCam < -52) {
          rs.group.visible = false;
          continue;
        }
        rs.group.visible = true;
        if (!isMotionPaused) {
          rs.offset +=
            GM_ORBIT_SPEED * portalSpinBoost * rs.driftDir * (GM_PACE[rs.index % GM_PACE.length] ?? 1) * dt;
          rs.group.rotation.z = rs.offset;
        }
      }

      renderer.render(scene, camera);
    },
    dispose() {
      isDisposed = true;
      paintTimers.forEach((id) => window.clearTimeout(id));
      paintTimers.length = 0;
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
