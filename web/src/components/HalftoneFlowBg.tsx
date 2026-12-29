"use client";

import { useEffect, useRef } from "react";

export function HalftoneFlowBg() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = (canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      powerPreference: "high-performance",
    }) || canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null;

    if (!gl) {
      canvas.style.background =
        "radial-gradient(ellipse at 50% 35%, rgba(201,138,75,0.14), #0A0A0C 70%)";
      return;
    }

    const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
    const FRAG =
      "precision highp float;" +
      "uniform vec2 uRes;uniform float uTime;uniform vec2 uMouse;uniform float uHover;uniform float uIntro;uniform float uCell;" +
      "uniform vec3 uGround;uniform vec3 uFlow;uniform vec3 uHot;" +
      "float flow(vec2 p,float t){vec2 w=p*2.;for(int i=1;i<6;i++){float fi=float(i);" +
      "w+=vec2(.85/fi*sin(fi*w.y*1.2+t*.42+fi*2.3),.7/fi*cos(fi*w.x*1.05-t*.31+fi*1.1));}" +
      "float b=.5+.5*sin(w.x*2.6-w.y*1.7);return smoothstep(.15,1.,pow(b,2.2));}" +
      "void main(){" +
      "float a=.5236;mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a));" +
      "vec2 px=R*gl_FragCoord.xy;vec2 cell=floor(px/uCell);vec2 cc=(cell+.5)*uCell;" +
      "vec2 cs=(cc*R-.5*uRes)/uRes.y;" +
      "vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;" +
      "float I=flow(cs,uTime);" +
      "float md=length(cs-uMouse);I=clamp(I+uHover*.55*exp(-md*md*14.),0.,1.);" +
      "I*=uIntro;" +
      "float r=sqrt(I)*.54*uCell;float d=length(px-cc);" +
      "float dotm=1.-smoothstep(r-1.,r+.6,d);" +
      "float g=flow(p,uTime)*uIntro;" +
      "vec3 col=uGround+uFlow*g*.04;" +
      "vec3 ink=mix(uFlow,uHot,smoothstep(.7,1.,I)*.85);" +
      "col=mix(col,ink,dotm*0.15);" +
      "vec2 uv=gl_FragCoord.xy/uRes;col*=mix(.58,1.,smoothstep(1.1,.3,length((uv-.5)*vec2(1.,1.25))));" +
      "gl_FragColor=vec4(col,1.);}";

    const hexToRgb = (hex: string): [number, number, number] => {
      const h = hex.replace("#", "").trim();
      const n = parseInt(h.slice(0, 6), 16);
      return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    };

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );
    const locP = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(locP);
    gl.vertexAttribPointer(locP, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, "uRes");
    const uTime = gl.getUniformLocation(prog, "uTime");
    const uMouse = gl.getUniformLocation(prog, "uMouse");
    const uHover = gl.getUniformLocation(prog, "uHover");
    const uIntro = gl.getUniformLocation(prog, "uIntro");
    const uCell = gl.getUniformLocation(prog, "uCell");
    const uGround = gl.getUniformLocation(prog, "uGround");
    const uFlow = gl.getUniformLocation(prog, "uFlow");
    const uHot = gl.getUniformLocation(prog, "uHot");

    const ground = hexToRgb("#0A0A0C");
    const flowCol = hexToRgb("#C98A4B");
    const hotCol = hexToRgb("#EBD2B4");
    gl.uniform3f(uGround, ground[0], ground[1], ground[2]);
    gl.uniform3f(uFlow, flowCol[0], flowCol[1], flowCol[2]);
    gl.uniform3f(uHot, hotCol[0], hotCol[1], hotCol[2]);

    const DOT_SIZE = 9.5;
    let dpr = 1;
    let targetX = 0,
      targetY = 0,
      curX = 0,
      curY = 0;
    let targetHover = 0,
      curHover = 0;
    let rafId = 0;

    const resize = () => {
      dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      const w = Math.max(1, Math.round(window.innerWidth * dpr));
      const h = Math.max(1, Math.round(window.innerHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uRes, w, h);
      gl.uniform1f(uCell, DOT_SIZE * dpr);
    };

    const onMove = (e: PointerEvent) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      targetX = (e.clientX - w * 0.5) / h;
      targetY = (h * 0.5 - e.clientY) / h;
      targetHover = 1;
    };
    const onLeave = () => {
      targetHover = 0;
    };

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerleave", onLeave);
    resize();

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const speed = reducedMotion ? 0.4 : 0.85;
    const t0 = performance.now();
    const frame = (now: number) => {
      rafId = 0;
      if (document.hidden) return;
      const elapsed = (now - t0) * 0.001;
      const intro = Math.min(1, elapsed / 0.85);
      const easedIntro = 1 - Math.pow(1 - intro, 3);

      curX += (targetX - curX) * 0.12;
      curY += (targetY - curY) * 0.12;
      curHover += (targetHover - curHover) * 0.1;

      gl.uniform1f(uTime, elapsed * speed);
      gl.uniform2f(uMouse, curX, curY);
      gl.uniform1f(uHover, curHover);
      gl.uniform1f(uIntro, easedIntro);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      rafId = requestAnimationFrame(frame);
    };
    const onVisibility = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && !rafId) {
        rafId = requestAnimationFrame(frame);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        zIndex: 0,
        pointerEvents: "none",
      }}
    />
  );
}
