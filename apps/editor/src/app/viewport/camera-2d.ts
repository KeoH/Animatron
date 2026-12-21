/**
 * Cámara ortográfica 2D en espacio cartesiano Y-Up (+Y arriba, +X derecha).
 */
export class Camera2D {
  x = 0;
  y = 135;
  zoom = 1.6;

  readonly minZoom = 0.15;
  readonly maxZoom = 12.0;

  /** Convierte coordenadas CSS del viewport `(sx, sy)` a espacio mundo `Y-Up`. */
  screenToWorld(sx: number, sy: number, cssWidth: number, cssHeight: number): { x: number; y: number } {
    const wx = (sx - cssWidth * 0.5) / this.zoom + this.x;
    const wy = (cssHeight * 0.5 - sy) / this.zoom + this.y;
    return { x: wx, y: wy };
  }

  /** Convierte coordenadas mundo `Y-Up` a coordenadas CSS del viewport. */
  worldToScreen(wx: number, wy: number, cssWidth: number, cssHeight: number): { x: number; y: number } {
    const sx = (wx - this.x) * this.zoom + cssWidth * 0.5;
    const sy = cssHeight * 0.5 - (wy - this.y) * this.zoom;
    return { x: sx, y: sy };
  }

  /** Aplica zoom suave manteniendo fijo el punto mundo bajo el cursor `(sx, sy)`. */
  zoomAt(sx: number, sy: number, cssWidth: number, cssHeight: number, factor: number): void {
    const before = this.screenToWorld(sx, sy, cssWidth, cssHeight);
    this.zoom = Math.min(this.maxZoom, Math.max(this.minZoom, this.zoom * factor));
    const after = this.screenToWorld(sx, sy, cssWidth, cssHeight);
    this.x += before.x - after.x;
    this.y += before.y - after.y;
  }

  panByScreenDelta(dx: number, dy: number): void {
    this.x -= dx / this.zoom;
    this.y += dy / this.zoom;
  }

  reset(): void {
    this.x = 0;
    this.y = 135;
    this.zoom = 1.6;
  }
}
