"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as THREE from "three";

export interface PlaceCardItem {
  id: string;
  location: string;
  category: string;
  title: string;
  imageUrl: string;
}

export const DEFAULT_PLACES: PlaceCardItem[] = [
  {
    id: "hotel-kuro-kyoto",
    location: "KYOTO",
    category: "HOTEL",
    title: "HOTEL KURO KYOTO",
    imageUrl:
      "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "casa-solari-assagao",
    location: "ASSAGAO",
    category: "VILLA",
    title: "CASA SOLARI RESIDENCE",
    imageUrl:
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "alserkal-rooftop-dubai",
    location: "DUBAI",
    category: "DINING",
    title: "ALSERKAL ROOFTOP DINING",
    imageUrl:
      "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "uluwatu-cliff-villa",
    location: "BALI",
    category: "VILLA",
    title: "ULUWATU CLIFF VILLA",
    imageUrl:
      "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "kissa-listening-bar",
    location: "TOKYO",
    category: "DINING",
    title: "KISSA LISTENING BAR",
    imageUrl:
      "https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "palazzo-brera-suites",
    location: "MILAN",
    category: "HOTEL",
    title: "PALAZZO BRERA SUITES",
    imageUrl:
      "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=900&q=80",
  },
];

const COPIES = 2;
const CARD_W_RATIO = 0.21;
const PITCH = 0.245;
const MOB_CARD_W_RATIO = 0.50;
const MOB_PITCH = 0.58;

function getMetrics(W: number) {
  const isMob = W < 760;
  return {
    isMob,
    cardW: isMob ? MOB_CARD_W_RATIO : CARD_W_RATIO,
    pitch: isMob ? MOB_PITCH : PITCH,
    topBase: isMob ? 0.30 : 0.25,
    botBase: isMob ? 0.67 : 0.72,
    distMul: isMob ? 0.45 : 1.0,
  };
}

function wrapX(x: number, span: number): number {
  const half = span * 0.5;
  let r = (x + half) % span;
  if (r < 0) r += span;
  return r - half;
}

function cardPt(
  xNorm: number,
  u: number,
  v: number,
  scaleVal: number,
  W: number,
  H: number
): { x: number; y: number } {
  const { cardW, topBase, botBase, distMul } = getMetrics(W);
  const w = cardW * scaleVal;
  const pxNorm = xNorm + (u - 0.5) * w;
  const arch = Math.cos(Math.min(Math.PI * 0.48, Math.abs(pxNorm) * 1.15 * distMul));
  const yTop = topBase + (1.0 - arch) * 0.085;
  const yBot = botBase - (1.0 - arch) * 0.055;
  const midY = (yTop + yBot) * 0.5;
  const halfH = (yBot - yTop) * 0.5 * scaleVal;
  const y = midY + (0.5 - v) * 2.0 * halfH;
  return {
    x: (0.5 + pxNorm) * W,
    y: y * H,
  };
}

const CARD_VERTEX_SHADER = `
  uniform float uX;
  uniform vec2 uRes;
  uniform float uS;
  uniform float uCardWRatio;
  uniform float uTopBase;
  uniform float uBotBase;
  uniform float uDistMul;
  varying vec2 vUv;
  varying vec2 vSize;

  void main() {
    vUv = uv;
    float w = uCardWRatio * uS;
    float pxNorm = uX + (uv.x - 0.5) * w;
    float arch = cos(min(1.508, abs(pxNorm) * 1.15 * uDistMul));
    float yTop = uTopBase + (1.0 - arch) * 0.085;
    float yBot = uBotBase - (1.0 - arch) * 0.055;
    float midY = (yTop + yBot) * 0.5;
    float halfH = (yBot - yTop) * 0.5 * uS;
    float yFrac = midY + (0.5 - uv.y) * 2.0 * halfH;
    vSize = vec2(w * uRes.x, halfH * 2.0 * uRes.y);
    gl_Position = vec4(pxNorm * 2.0, 1.0 - yFrac * 2.0, 0.0, 1.0);
  }
`;

const CARD_FRAGMENT_SHADER = `
  precision highp float;
  uniform sampler2D uTex;
  uniform float uLoaded;
  uniform float uImgAspect;
  uniform float uRev;
  uniform float uSeed;
  uniform float uHover;
  uniform float uAlpha;
  varying vec2 vUv;
  varying vec2 vSize;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  vec2 coverUv(vec2 uv, float cardAsp, float imgAsp) {
    vec2 s = vec2(1.0);
    if (imgAsp > cardAsp) {
      s.x = cardAsp / max(imgAsp, 0.001);
    } else {
      s.y = imgAsp / max(cardAsp, 0.001);
    }
    return (uv - 0.5) * s + 0.5;
  }

  void main() {
    vec2 p = (vUv - 0.5) * vSize;
    float d = sdRoundBox(p, vSize * 0.5, 14.0);
    float alpha = (1.0 - smoothstep(-1.0, 1.0, d)) * uAlpha;
    if (alpha < 0.01) discard;

    float cardAsp = vSize.x / max(vSize.y, 1.0);
    vec2 sampleUv = coverUv(vUv, cardAsp, uImgAspect);

    vec2 grid = vec2(5.0, 7.0);
    vec2 cell = floor(clamp(vUv, 0.0, 0.999) * grid);
    vec2 cellCenterUv = coverUv((cell + 0.5) / grid, cardAsp, uImgAspect);

    vec3 texCol = uLoaded > 0.5 ? texture2D(uTex, sampleUv).rgb : vec3(0.06);
    vec3 cellCol = uLoaded > 0.5 ? texture2D(uTex, cellCenterUv).rgb : vec3(0.06);

    float thresh = hash(cell + uSeed) * 0.92 + 0.04;
    vec3 col;
    if (thresh > uRev) {
      col = vec3(0.043, 0.043, 0.058);
    } else {
      float distOpen = uRev - thresh;
      float pixMask = step(distOpen, 0.16) * (1.0 - smoothstep(0.84, 1.0, uRev));
      vec3 pixCol = mix(texCol, cellCol * 0.8, 0.85);
      col = mix(texCol, pixCol, pixMask);
    }

    float border = smoothstep(-2.5, 0.0, d) * (1.0 - smoothstep(0.0, 1.5, d));
    col += vec3(0.788, 0.541, 0.294) * border * (0.25 + 0.75 * uHover);
    col *= 1.0 + 0.08 * uHover;

    gl_FragColor = vec4(col, alpha);
  }
`;

export function PlacesHalftoneGallery({
  places = DEFAULT_PLACES,
}: {
  places?: PlaceCardItem[];
}) {
  const router = useRouter();
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [activePlace, setActivePlace] = useState<PlaceCardItem>(places[0]);

  const totalCards = places.length * COPIES;

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!section || !stage || !canvas) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = stage.clientWidth || window.innerWidth;
    let H = stage.clientHeight || window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);

    const scene = new THREE.Scene();
    const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
    const resVec = new THREE.Vector2(W, H);

    const texLoader = new THREE.TextureLoader();
    texLoader.setCrossOrigin("anonymous");
    const loadedTex: Array<THREE.Texture | null> = Array(places.length).fill(null);
    const imgAspects: number[] = Array(places.length).fill(0.75);
    const cardGeo = new THREE.PlaneGeometry(1, 1, 16, 1);

    interface CardState {
      mesh: THREE.Mesh;
      mat: THREE.ShaderMaterial;
      placeIdx: number;
      xNorm: number;
      hoverVal: number;
      scaleVal: number;
      revVal: number;
      revStart: number;
      revActive: boolean;
      wasVisible: boolean;
    }

    const cards: CardState[] = [];
    const initM = getMetrics(W);
    let span = totalCards * initM.pitch;

    for (let i = 0; i < totalCards; i++) {
      const placeIdx = i % places.length;
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uX: { value: 0 },
          uRes: { value: resVec },
          uS: { value: 1 },
          uCardWRatio: { value: initM.cardW },
          uTopBase: { value: initM.topBase },
          uBotBase: { value: initM.botBase },
          uDistMul: { value: initM.distMul },
          uTex: { value: null },
          uLoaded: { value: 0 },
          uImgAspect: { value: 0.75 },
          uRev: { value: reducedMotion ? 1 : 0 },
          uSeed: { value: i * 1.37 + 0.23 },
          uHover: { value: 0 },
          uAlpha: { value: 1 },
        },
        vertexShader: CARD_VERTEX_SHADER,
        fragmentShader: CARD_FRAGMENT_SHADER,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      });

      const mesh = new THREE.Mesh(cardGeo, mat);
      mesh.frustumCulled = false;
      scene.add(mesh);

      cards.push({
        mesh,
        mat,
        placeIdx,
        xNorm: wrapX(i * initM.pitch, span),
        hoverVal: 0,
        scaleVal: 1,
        revVal: reducedMotion ? 1 : 0,
        revStart: 0,
        revActive: false,
        wasVisible: false,
      });
    }

    places.forEach((place, idx) => {
      texLoader.load(
        place.imageUrl,
        (tex) => {
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.generateMipmaps = false;
          loadedTex[idx] = tex;
          const img = tex.image as HTMLImageElement | undefined;
          if (img && img.width && img.height) {
            imgAspects[idx] = img.width / img.height;
          }
          for (const c of cards) {
            if (c.placeIdx === idx) {
              c.mat.uniforms.uTex.value = tex;
              c.mat.uniforms.uLoaded.value = 1;
              c.mat.uniforms.uImgAspect.value = imgAspects[idx];
            }
          }
        },
        undefined,
        () => {}
      );
    });

    let dragOffset = 0;
    let idleOffset = 0;
    let pos = -0.35;
    let hoveredCardIdx = -1;
    let isDragging = false;
    let dragStartX = 0;
    let dragStartOffset = 0;
    let dragMoved = 0;
    let lastActiveIdx = -1;

    const pickCard = (clientX: number, clientY: number): number => {
      const rect = canvas.getBoundingClientRect();
      const lx = clientX - rect.left;
      const ly = clientY - rect.top;
      for (let i = 0; i < cards.length; i++) {
        const c = cards[i];
        const tl = cardPt(c.xNorm, 0, 1, c.scaleVal, W, H);
        const tr = cardPt(c.xNorm, 1, 1, c.scaleVal, W, H);
        const bl = cardPt(c.xNorm, 0, 0, c.scaleVal, W, H);
        if (lx < tl.x || lx > tr.x) continue;
        const u = (lx - tl.x) / Math.max(1, tr.x - tl.x);
        const topY = tl.y + (tr.y - tl.y) * u;
        if (ly >= topY && ly <= bl.y) return i;
      }
      return -1;
    };

    const onResize = () => {
      W = stage.clientWidth || window.innerWidth;
      H = stage.clientHeight || window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(W, H, false);
      resVec.set(W, H);
      const m = getMetrics(W);
      span = totalCards * m.pitch;
      for (const c of cards) {
        c.mat.uniforms.uCardWRatio.value = m.cardW;
        c.mat.uniforms.uTopBase.value = m.topBase;
        c.mat.uniforms.uBotBase.value = m.botBase;
        c.mat.uniforms.uDistMul.value = m.distMul;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragStartX = e.clientX;
      dragStartOffset = dragOffset;
      dragMoved = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isDragging) {
        const dx = e.clientX - dragStartX;
        dragMoved = Math.max(dragMoved, Math.abs(dx));
        dragOffset = dragStartOffset - (dx / Math.max(1, W)) * 1.15;
        return;
      }
      const nextIdx = pickCard(e.clientX, e.clientY);
      if (nextIdx !== hoveredCardIdx) {
        hoveredCardIdx = nextIdx;
        canvas.style.cursor = nextIdx !== -1 ? "pointer" : "grab";
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      if (dragMoved < 6) {
        const picked = pickCard(e.clientX, e.clientY);
        if (picked !== -1) router.push("/loyalty-passes");
      }
    };

    const onPointerLeave = () => {
      isDragging = false;
      hoveredCardIdx = -1;
      canvas.style.cursor = "grab";
    };

    window.addEventListener("resize", onResize);
    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointerleave", onPointerLeave);

    let rafId = 0;
    let cancelled = false;
    let sectionInView = true;
    let lastTime = performance.now();

    const syncLoop = () => {
      const shouldRun = sectionInView && !document.hidden && !cancelled;
      if (shouldRun && !rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      } else if (!shouldRun && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const io =
      "IntersectionObserver" in window
        ? new IntersectionObserver(
            ([entry]) => {
              sectionInView = entry.isIntersecting;
              syncLoop();
            },
            { rootMargin: "200px 0px" }
          )
        : null;
    io?.observe(section);
    document.addEventListener("visibilitychange", syncLoop);

    const tick = (now: number) => {
      rafId = 0;
      if (cancelled || document.hidden || !sectionInView) return;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const m = getMetrics(W);
      if (!isDragging) idleOffset -= dt * (m.isMob ? 0.09 : 0.065);

      const target = -0.35 + dragOffset + idleOffset;
      const ease = 1 - Math.pow(1 - 0.14, dt * 30);
      pos += (target - pos) * ease;

      let closestIdx = 0;
      let closestDist = Infinity;

      for (let i = 0; i < cards.length; i++) {
        const c = cards[i];
        const x = wrapX(i * m.pitch - pos, span);
        c.xNorm = x;

        const d = Math.abs(x);
        if (d < closestDist) {
          closestDist = d;
          closestIdx = i;
        }

        const isHov = hoveredCardIdx === i ? 1 : 0;
        c.hoverVal += (isHov - c.hoverVal) * Math.min(1, dt * 14);
        c.scaleVal = 1 + 0.018 * c.hoverVal;

        const visible = sectionInView && d < (m.isMob ? 1.15 : 0.68);
        if (reducedMotion) {
          c.revVal = 1;
        } else if (visible && !c.wasVisible) {
          c.wasVisible = true;
          c.revVal = 0;
          c.revStart = now + Math.random() * 120;
          c.revActive = true;
        } else if (!visible && c.wasVisible) {
          c.wasVisible = false;
          c.revActive = false;
          c.revVal = 0;
        }

        if (c.revActive && !reducedMotion) {
          const prog = (now - c.revStart) / 950;
          if (prog >= 1) {
            c.revVal = 1;
            c.revActive = false;
          } else if (prog > 0) {
            c.revVal = prog;
          } else {
            c.revVal = 0;
          }
        }

        const u = c.mat.uniforms;
        u.uX.value = x;
        u.uS.value = c.scaleVal;
        u.uRev.value = c.revVal;
        u.uHover.value = c.hoverVal;
      }

      const activePlaceIdx = hoveredCardIdx !== -1 ? cards[hoveredCardIdx].placeIdx : cards[closestIdx].placeIdx;
      if (activePlaceIdx !== lastActiveIdx) {
        lastActiveIdx = activePlaceIdx;
        setActivePlace(places[activePlaceIdx]);
      }

      renderer.render(scene, orthoCam);
      if (!cancelled && sectionInView && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      }
    };

    syncLoop();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      io?.disconnect();
      document.removeEventListener("visibilitychange", syncLoop);
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      for (const c of cards) c.mat.dispose();
      for (const tex of loadedTex) {
        if (tex) tex.dispose();
      }
      cardGeo.dispose();
      renderer.dispose();
    };
  }, [places, router, totalCards]);

  return (
    <section
      id="marketplace"
      ref={sectionRef}
      className="places-halftone-section"
      aria-label="Places to Back"
    >
      <div ref={stageRef} className="places-halftone-stage">
        <div className="places-halftone-bg" aria-hidden="true">
          <h2 className="font-display places-halftone-title">PLACES TO BACK</h2>
        </div>

        <canvas
          ref={canvasRef}
          className="places-halftone-canvas"
          aria-label="Interactive hospitality places gallery — drag to browse, tap any card to view loyalty passes"
        />

        <div className="places-halftone-caption" aria-live="polite">
          <div className="places-halftone-hover-title font-mono">
            {activePlace.title}
          </div>
        </div>
      </div>
    </section>
  );
}

export default PlacesHalftoneGallery;
