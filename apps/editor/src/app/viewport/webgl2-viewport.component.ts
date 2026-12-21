import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { WasmEngineService } from '../core/wasm-engine.service';
import { Camera2D } from './camera-2d';

const VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec2 a_pos;
layout(location = 1) in vec2 a_uv;
layout(location = 2) in vec4 a_color;

uniform vec2 u_cam_pos;
uniform float u_zoom;
uniform vec2 u_viewport_css;

out vec4 v_color;
out vec2 v_uv;

void main() {
  vec2 screen_px = (a_pos - u_cam_pos) * u_zoom;
  vec2 ndc = screen_px / (u_viewport_css * 0.5);
  gl_Position = vec4(ndc, 0.0, 1.0);
  v_color = a_color;
  v_uv = a_uv;
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec4 v_color;
in vec2 v_uv;
out vec4 outColor;

void main() {
  // Borde sutil de región en ausencia de texturas externas (M1)
  float edge = step(0.035, v_uv.x) * step(0.035, v_uv.y) * step(v_uv.x, 0.965) * step(v_uv.y, 0.965);
  vec3 col = mix(v_color.rgb * 1.25, v_color.rgb, edge);
  outColor = vec4(col, v_color.a);
}
`;

@Component({
  selector: 'app-webgl2-viewport',
  standalone: true,
  template: `
    <div
      #container
      class="relative w-full h-full overflow-hidden bg-[var(--bg-app)]"
      [class.cursor-grab]="spaceHeld() && !panning()"
      [class.cursor-grabbing]="panning()"
      (wheel)="onWheel($event)"
      (pointerdown)="onPointerDown($event)"
      (pointermove)="onPointerMove($event)"
      (pointerup)="onPointerUp($event)"
      (pointerleave)="onPointerLeave()"
      (contextmenu)="$event.preventDefault()"
    >
      <canvas #glCanvas class="block w-full h-full"></canvas>
      <canvas
        #overlayCanvas
        class="pointer-events-none absolute inset-0 block w-full h-full"
      ></canvas>

      <!-- Barra flotante de controles de Viewport -->
      <div
        class="absolute top-2 left-2 flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]/92 px-2 py-1 text-[11px] text-[var(--text-secondary)]"
      >
        <span class="font-semibold text-[var(--text-primary)]">WebGL2</span>
        <span>•</span>
        <span class="font-mono text-[var(--info)]">{{ fps() }} FPS</span>
        <span>•</span>
        <span class="font-mono">{{ zoomPercent() }}%</span>
        <span class="mx-1 h-3 w-px bg-[var(--border-subtle)]"></span>
        <button
          type="button"
          class="rounded px-1.5 py-0.5 hover:bg-[var(--bg-surface-hover)] hover:text-white"
          [class.text-[var(--text-primary)]]="showBones()"
          (click)="showBones.set(!showBones())"
          title="Mostrar/ocultar huesos"
        >
          Huesos
        </button>
        <button
          type="button"
          class="rounded px-1.5 py-0.5 hover:bg-[var(--bg-surface-hover)] hover:text-white"
          [class.text-[var(--text-primary)]]="showLabels()"
          (click)="showLabels.set(!showLabels())"
          title="Mostrar/ocultar nombres de huesos"
        >
          Nombres
        </button>
        <button
          type="button"
          class="rounded px-1.5 py-0.5 hover:bg-[var(--bg-surface-hover)] hover:text-white"
          [class.text-[var(--amber)]]="pixelArtMode()"
          (click)="pixelArtMode.set(!pixelArtMode())"
          title="Alternar filtrado Linear (HD) / Nearest (Pixel Art)"
        >
          {{ pixelArtMode() ? 'Nearest' : 'Linear' }}
        </button>
        <button
          type="button"
          class="rounded px-1.5 py-0.5 hover:bg-[var(--bg-surface-hover)] hover:text-white"
          (click)="fitView()"
          title="Encuadrar personaje (F)"
        >
          Fit
        </button>
      </div>

      <!-- HUD inferior derecho: métricas de render en tiempo real -->
      <div
        class="pointer-events-none absolute bottom-2 right-2 flex items-center gap-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]/90 px-2.5 py-1 font-mono text-[10px] text-[var(--text-secondary)]"
      >
        <span>Huesos: <b class="text-[var(--text-primary)]">{{ engine.projection().bones.length }}</b></span>
        <span>Triángulos: <b class="text-[var(--text-primary)]">{{ engine.projection().triangleCount }}</b></span>
        <span>Draw Calls: <b class="text-[var(--info)]">{{ engine.projection().drawCalls }}</b></span>
        <span class="text-[var(--text-muted)]">Arrastre medio / Espacio: Pan • Rueda: Zoom</span>
      </div>

      @if (glError()) {
        <div
          class="absolute inset-0 flex items-center justify-center bg-[var(--bg-app)]/90 p-4 text-center text-red-400"
        >
          {{ glError() }}
        </div>
      }
    </div>
  `,
})
export class Webgl2ViewportComponent implements AfterViewInit, OnDestroy {
  protected readonly engine = inject(WasmEngineService);

  private readonly containerRef = viewChild.required<ElementRef<HTMLDivElement>>('container');
  private readonly glCanvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('glCanvas');
  private readonly overlayCanvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('overlayCanvas');

  readonly idleDemo = input<boolean>(true);
  readonly showBones = model<boolean>(true);
  readonly showLabels = model<boolean>(false);
  readonly pixelArtMode = model<boolean>(false);

  protected readonly fps = signal(0);
  protected readonly zoomPercent = signal(160);
  protected readonly spaceHeld = signal(false);
  protected readonly panning = signal(false);
  protected readonly glError = signal<string | null>(null);

  private readonly camera = new Camera2D();

  private gl: WebGL2RenderingContext | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private vbo: WebGLBuffer | null = null;
  private ebo: WebGLBuffer | null = null;
  private camPosLoc: WebGLUniformLocation | null = null;
  private zoomLoc: WebGLUniformLocation | null = null;
  private viewportCssLoc: WebGLUniformLocation | null = null;

  private rafId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private cssWidth = 1;
  private cssHeight = 1;
  private dpr = 1;

  private lastTime = 0;
  private demoTime = 0;
  private frames = 0;
  private fpsAccum = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private readonly onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Space' && !(e.target instanceof HTMLInputElement)) {
      this.spaceHeld.set(true);
    } else if (e.key.toLowerCase() === 'f' && !(e.target instanceof HTMLInputElement)) {
      this.fitView();
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    if (e.code === 'Space') {
      this.spaceHeld.set(false);
    }
  };

  ngAfterViewInit(): void {
    const glCanvas = this.glCanvasRef().nativeElement;
    const overlayCanvas = this.overlayCanvasRef().nativeElement;
    const gl = glCanvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) {
      this.glError.set('WebGL2 no está disponible en este entorno.');
      return;
    }
    this.gl = gl;
    this.ctx2d = overlayCanvas.getContext('2d');

    if (!this.initPipeline(gl)) return;

    this.resizeObserver = new ResizeObserver(() => this.resizeCanvases());
    this.resizeObserver.observe(this.containerRef().nativeElement);
    this.resizeCanvases();

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame((now) => this.renderLoop(now));
  }

  ngOnDestroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }

  public fitView(): void {
    this.camera.reset();
    this.zoomPercent.set(Math.round(this.camera.zoom * 100));
  }

  protected onWheel(event: WheelEvent): void {
    event.preventDefault();
    const rect = this.containerRef().nativeElement.getBoundingClientRect();
    const sx = event.clientX - rect.left;
    const sy = event.clientY - rect.top;
    const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
    this.camera.zoomAt(sx, sy, this.cssWidth, this.cssHeight, factor);
    this.zoomPercent.set(Math.round(this.camera.zoom * 100));
  }

  protected onPointerDown(event: PointerEvent): void {
    const isMiddle = event.button === 1;
    const isSpacePan = event.button === 0 && this.spaceHeld();
    if (isMiddle || isSpacePan) {
      event.preventDefault();
      this.panning.set(true);
      this.lastPointerX = event.clientX;
      this.lastPointerY = event.clientY;
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      return;
    }

    if (event.button === 0 && this.engine.ready()) {
      const rect = this.containerRef().nativeElement.getBoundingClientRect();
      const world = this.camera.screenToWorld(
        event.clientX - rect.left,
        event.clientY - rect.top,
        this.cssWidth,
        this.cssHeight,
      );
      const tolerance = 14 / this.camera.zoom;
      const picked = this.engine.pickBone(world.x, world.y, tolerance);
      this.engine.selectBone(picked);
    }
  }

  protected onPointerMove(event: PointerEvent): void {
    if (this.panning()) {
      const dx = event.clientX - this.lastPointerX;
      const dy = event.clientY - this.lastPointerY;
      this.lastPointerX = event.clientX;
      this.lastPointerY = event.clientY;
      this.camera.panByScreenDelta(dx, dy);
      return;
    }

    if (this.engine.ready() && this.showBones()) {
      const rect = this.containerRef().nativeElement.getBoundingClientRect();
      const world = this.camera.screenToWorld(
        event.clientX - rect.left,
        event.clientY - rect.top,
        this.cssWidth,
        this.cssHeight,
      );
      const tolerance = 14 / this.camera.zoom;
      this.engine.hoverBone(this.engine.pickBone(world.x, world.y, tolerance));
    }
  }

  protected onPointerUp(event: PointerEvent): void {
    if (this.panning()) {
      this.panning.set(false);
      try {
        (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
      } catch {
        // Ignorar si ya no está capturado
      }
    }
  }

  protected onPointerLeave(): void {
    if (this.engine.ready()) {
      this.engine.hoverBone(null);
    }
  }

  private initPipeline(gl: WebGL2RenderingContext): boolean {
    const vs = this.compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return false;

    const program = gl.createProgram();
    if (!program) return false;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      this.glError.set(gl.getProgramInfoLog(program) ?? 'Error enlazando programa WebGL2');
      return false;
    }

    this.program = program;
    this.camPosLoc = gl.getUniformLocation(program, 'u_cam_pos');
    this.zoomLoc = gl.getUniformLocation(program, 'u_zoom');
    this.viewportCssLoc = gl.getUniformLocation(program, 'u_viewport_css');

    this.vao = gl.createVertexArray();
    this.vbo = gl.createBuffer();
    this.ebo = gl.createBuffer();

    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ebo);

    const stride = 8 * Float32Array.BYTES_PER_ELEMENT;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 2 * 4);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 4 * 4);

    gl.bindVertexArray(null);
    gl.enable(gl.BLEND);
    return true;
  }

  private compileShader(
    gl: WebGL2RenderingContext,
    type: number,
    source: string,
  ): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      this.glError.set(gl.getShaderInfoLog(shader) ?? 'Error compilando shader GLSL');
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  private resizeCanvases(): void {
    const el = this.containerRef().nativeElement;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cssWidth = Math.max(1, el.clientWidth);
    this.cssHeight = Math.max(1, el.clientHeight);
    const pw = Math.floor(this.cssWidth * this.dpr);
    const ph = Math.floor(this.cssHeight * this.dpr);

    for (const c of [this.glCanvasRef().nativeElement, this.overlayCanvasRef().nativeElement]) {
      if (c.width !== pw || c.height !== ph) {
        c.width = pw;
        c.height = ph;
      }
    }
  }

  private renderLoop(now: number): void {
    const dt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.frames++;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.5) {
      this.fps.set(Math.round(this.frames / this.fpsAccum));
      this.frames = 0;
      this.fpsAccum = 0;
    }

    if (this.engine.ready() && this.idleDemo()) {
      this.demoTime += dt;
      this.engine.stepIdleDemo(this.demoTime);
    }

    this.drawFrame();
    this.rafId = requestAnimationFrame((t) => this.renderLoop(t));
  }

  private drawFrame(): void {
    const gl = this.gl;
    if (!gl || !this.program || !this.vao) return;

    const glCanvas = this.glCanvasRef().nativeElement;
    gl.viewport(0, 0, glCanvas.width, glCanvas.height);
    gl.clearColor(0.051, 0.063, 0.09, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const view = this.engine.getRenderView();
    if (view && view.indices.length > 0) {
      gl.useProgram(this.program);
      gl.uniform2f(this.camPosLoc, this.camera.x, this.camera.y);
      gl.uniform1f(this.zoomLoc, this.camera.zoom);
      gl.uniform2f(this.viewportCssLoc, this.cssWidth, this.cssHeight);

      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, view.vertices, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ebo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, view.indices, gl.DYNAMIC_DRAW);

      // Ejecutar cada lote respetando su BlendMode
      const batches = view.batches;
      for (let i = 0; i < batches.length; i += 3) {
        const blendMode = batches[i];
        const indexOffset = batches[i + 1];
        const indexCount = batches[i + 2];

        if (blendMode === 1) {
          // Additive
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        } else if (blendMode === 2) {
          // Multiply
          gl.blendFunc(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA);
        } else {
          // Normal
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        }

        gl.drawElements(
          gl.TRIANGLES,
          indexCount,
          gl.UNSIGNED_SHORT,
          indexOffset * Uint16Array.BYTES_PER_ELEMENT,
        );
      }
      gl.bindVertexArray(null);
    }

    this.drawOverlay(view?.bonesOverlay ?? null);
  }

  private drawOverlay(bonesOverlay: Float32Array | null): void {
    const ctx = this.ctx2d;
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.cssWidth, this.cssHeight);

    this.drawGridAndAxes(ctx);

    if (this.showBones() && bonesOverlay) {
      this.drawBones(ctx, bonesOverlay);
    }

    ctx.restore();
  }

  private drawGridAndAxes(ctx: CanvasRenderingContext2D): void {
    const step = this.camera.zoom > 2.5 ? 25 : this.camera.zoom < 0.6 ? 100 : 50;
    const topLeft = this.camera.screenToWorld(0, 0, this.cssWidth, this.cssHeight);
    const botRight = this.camera.screenToWorld(this.cssWidth, this.cssHeight, this.cssWidth, this.cssHeight);

    const startX = Math.floor(topLeft.x / step) * step;
    const endX = Math.ceil(botRight.x / step) * step;
    const startY = Math.floor(botRight.y / step) * step;
    const endY = Math.ceil(topLeft.y / step) * step;

    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.beginPath();
    for (let x = startX; x <= endX; x += step) {
      const sx = Math.round(this.camera.worldToScreen(x, 0, this.cssWidth, this.cssHeight).x) + 0.5;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, this.cssHeight);
    }
    for (let y = startY; y <= endY; y += step) {
      const sy = Math.round(this.camera.worldToScreen(0, y, this.cssWidth, this.cssHeight).y) + 0.5;
      ctx.moveTo(0, sy);
      ctx.lineTo(this.cssWidth, sy);
    }
    ctx.stroke();

    // Eje X (suelo Y = 0) y Eje Y (X = 0)
    const origin = this.camera.worldToScreen(0, 0, this.cssWidth, this.cssHeight);
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
    ctx.beginPath();
    ctx.moveTo(0, Math.round(origin.y) + 0.5);
    ctx.lineTo(this.cssWidth, Math.round(origin.y) + 0.5);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(34, 197, 94, 0.45)';
    ctx.beginPath();
    ctx.moveTo(Math.round(origin.x) + 0.5, 0);
    ctx.lineTo(Math.round(origin.x) + 0.5, this.cssHeight);
    ctx.stroke();
  }

  private drawBones(ctx: CanvasRenderingContext2D, data: Float32Array): void {
    const bonesMeta = this.engine.projection().bones;
    const stride = 10;

    for (let i = 0; i < data.length; i += stride) {
      const boneIdx = i / stride;
      const wx = data[i];
      const wy = data[i + 1];
      const tipX = data[i + 2];
      const tipY = data[i + 3];
      const r = Math.round(data[i + 4] * 255);
      const g = Math.round(data[i + 5] * 255);
      const b = Math.round(data[i + 6] * 255);
      const length = data[i + 8];
      const flags = data[i + 9] | 0;
      const selected = (flags & 1) !== 0;
      const hovered = (flags & 2) !== 0;

      const p0 = this.camera.worldToScreen(wx, wy, this.cssWidth, this.cssHeight);
      const p1 = this.camera.worldToScreen(tipX, tipY, this.cssWidth, this.cssHeight);

      const strokeCol = selected
        ? '#fef08a'
        : hovered
          ? '#ffffff'
          : `rgba(${r}, ${g}, ${b}, 0.92)`;
      const fillCol = selected
        ? 'rgba(250, 204, 21, 0.35)'
        : `rgba(${r}, ${g}, ${b}, 0.22)`;

      if (length <= 0.5) {
        // Hueso de longitud 0 (ej. root): cruceta objetivo
        const rad = selected ? 9 : 7;
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = selected ? 2 : 1.5;
        ctx.beginPath();
        ctx.arc(p0.x, p0.y, rad, 0, Math.PI * 2);
        ctx.moveTo(p0.x - rad - 4, p0.y);
        ctx.lineTo(p0.x + rad + 4, p0.y);
        ctx.moveTo(p0.x, p0.y - rad - 4);
        ctx.lineTo(p0.x, p0.y + rad + 4);
        ctx.stroke();
      } else {
        // Cuña / lágrima estilo Spine
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 2) {
          const ux = dx / dist;
          const uy = dy / dist;
          const px = -uy;
          const py = ux;
          const halfW = Math.min(7, Math.max(3.5, dist * 0.1));
          const shoulder = Math.min(12, dist * 0.22);

          ctx.fillStyle = fillCol;
          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = selected ? 2 : hovered ? 1.75 : 1.25;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p0.x + ux * shoulder + px * halfW, p0.y + uy * shoulder + py * halfW);
          ctx.lineTo(p1.x, p1.y);
          ctx.lineTo(p0.x + ux * shoulder - px * halfW, p0.y + uy * shoulder - py * halfW);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // Articulación circular en el pivote
        ctx.fillStyle = '#0d1017';
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = selected ? 2 : 1.4;
        ctx.beginPath();
        ctx.arc(p0.x, p0.y, selected ? 4.5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (this.showLabels() && bonesMeta[boneIdx]) {
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = selected ? '#fef08a' : 'rgba(226, 230, 239, 0.8)';
        ctx.fillText(bonesMeta[boneIdx].name, p0.x + 8, p0.y - 6);
      }
    }
  }
}
