# Animatron

**2D Skeletal Animation Editor for Game Development** — powered by **Rust**, **WebAssembly**, **WebGL2**, **Angular 22**, and **Tauri 2**.

Animatron is designed for cutout and mesh-based 2D character animation inspired by Spine and Spriter. It uses a hybrid **Zero-Copy Rust → WASM + WebGL2** architecture so pose evaluation, hierarchy transforms, and vertex buffer generation run natively in Rust with direct memory reads from the viewport—avoiding per-frame IPC serialization while keeping the runtime math shared between the editor and future game engine runtimes.

It shares a unified dark obsidian studio shell, frameless custom titlebar, application menubar, icon style, and Linux-first CI/release workflow with its sister apps **Spritarium** and **Celari**.

---

## Architecture & Tech Stack

- **Desktop Host:** **Tauri v2** (Rust Edition 2024) for lightweight native binaries, filesystem access, and desktop integration (including GNOME/Wayland dock icon registration and frameless window controls).
- **Zero-Copy Compute Boundary:** `animatron-core` and `animatron-editor-core` compile to WebAssembly via `wasm-pack` and run inside the WebView. The WebGL2 renderer reads `Float32Array`, `Uint16Array`, and `Uint32Array` slices directly from WASM linear memory without copying buffers.
- **Coordinate System:** Cartesian **Y-Up** (`+Y` up, `+X` right, counter-clockwise degrees) with origin `(0, 0)` at the character's feet.
- **UI Framework:** **Angular 22** (standalone components, Signals) with **Tailwind CSS v4** and an obsidian/slate theme featuring indigo (`#6366f1`), cyan (`#22d3ee`), and amber (`#f59e0b`) accents.
- **Viewport:** Custom **WebGL2** shader pipeline for textured/colored region batches paired with a HiDPI **Canvas2D** vector overlay for grid, axes, bone wedges, joints, and labels.

### Workspace Layout

| Path | Purpose |
| :--- | :--- |
| `crates/animatron-core` | Pure runtime math (`Mat2x3`, `Transform2D`, 5 `InheritMode`s), `Skeleton` hierarchy, draw order, `BlendMode` batching, bone picking, and flat vertex/overlay buffer generation |
| `crates/animatron-editor-core` | Authoritative WASM `EditorSession` (`wasm-bindgen`), 12-bone demo humanoid rig, procedural idle breathing demo, and lightweight JSON state projections for Angular Signals |
| `crates/animatron-io` | Deterministic, Git-friendly JSON manifest (`project.animproj`) serialization |
| `packages/wasm-bridge` | pnpm workspace package exposing compiled `wasm-pack` artifacts to the editor |
| `apps/editor` | Angular 22 frontend, WebGL2 viewport, unified frameless titlebar/menubar (`TopbarComponent`), and Vitest test suite |
| `apps/editor/src-tauri` | Tauri v2 native desktop host (Linux `.desktop` template + runtime icon registration, frameless window permissions, `host_info` IPC) |
| `docs` | Astro Starlight functional specification and architecture documentation site |

---

## Current Capabilities (M1 — Skeleton & Camera)

- **Hierarchical Bone Rigging:** 2D bone tree with all 5 transform inheritance modes: `Normal`, `OnlyTranslation`, `NoRotationOrReflection`, `NoScale`, and `NoScaleOrReflection`.
- **Decoupled Draw Pipeline:** `Bone → Slot → Region Attachment` separation with explicit draw order and `BlendMode` batching (`Normal`, `Additive`, `Multiply`).
- **WebGL2 Viewport & Overlay:** Pan (middle-drag or `Space`), zoom-to-cursor (mouse wheel), `Fit` framing (`F`), interactive bone hover/picking, bone and label visibility toggles, `Linear`/`Nearest` filtering toggle, and a real-time FPS, triangle, and draw-call HUD.
- **Interactive Rig Demo & Inspector:** Includes a 12-bone humanoid rig with a procedural idle breathing demo, live TRS (X, Y, Rotation, Scale X/Y) editing, and inheritance mode switching.
- **Unified Studio Shell:** Frameless two-row topbar with app icon, classic application menubar (`Archivo`, `Editar`, `Animación`, `Ver`, `Ayuda`), draggable region, Welcome Screen with Recent Projects (`localStorage` + `IndexedDB` + native `.animproj` disk save/open), resizable and collapsible side panels (Bones / Draw Order and Inspector), Dopesheet panel container in `Animate` mode, circular Tauri window controls, and a built-in searchable **User Guide** (`F1`) alongside Keyboard Shortcuts and About dialogs.

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl+Shift+N` | Create a new project |
| `Ctrl+O` | Open an `.animproj` / `.json` project |
| `Ctrl+S` / `Ctrl+Shift+S` | Save / Save As |
| `1` | Switch to **Setup** mode |
| `2` | Switch to **Animate** mode (opens Dopesheet) |
| `R` | Reset pose to setup pose |
| `F` | Fit character in viewport |
| `Space` / Middle-drag | Pan viewport |
| Mouse wheel | Zoom at cursor |
| `Esc` | Deselect active bone |
| `F1` | Open built-in searchable **User Guide** |
| `?` | Open keyboard shortcuts dialog |
| `Ctrl+Q` | Quit desktop application (Tauri) |

---

## Roadmap

Animatron's full specification (documented under `docs/`) is organized into three incremental phases:

1. **Phase 1 — MVP (Cutout 2D):** Bone/slot/sprite rigging, `Setup`/`Animate` modes, Dopesheet with Stepped/Linear/Bézier keyframes, Auto-key, Onion Skinning, Undo/Redo command transactions, open JSON export, PNG/spritesheet export, and a reference runtime.
2. **Phase 2 — Production Standard (Meshes, IK, Skins & Atlas):** 2D deformable meshes (triangulation, weights, FFD), 1- and 2-bone IK & transform constraints, full Graph Editor, multi-track blending, events, hitboxes/hurtboxes & sockets, mix-and-match skins, integrated texture atlas packer, and compact binary export.
3. **Phase 3 — Advanced & Ecosystem:** Real-time physics constraints (inertia, pendulum, gravity, wind), path constraints, clipping masks, Spriter-style sub-entities, dual-color tinting, normal maps with 2D preview lighting, audio waveforms with scrubbing, video export (MP4/WebM), and plugin/scripting support.

---

## Getting Started

### Prerequisites

- **Node.js** `22+` and **pnpm** (`12.x`)
- **Rust** toolchain (Edition 2024 via [rustup](https://rustup.rs/)) with the WebAssembly target:
  ```bash
  rustup target add wasm32-unknown-unknown
  ```
- **Linux system libraries** (for Tauri / WebKitGTK compilation and bundling on Ubuntu/Debian):
  ```bash
  sudo apt-get update
  sudo apt-get install -y --no-install-recommends \
    build-essential curl wget file patchelf pkg-config \
    libwebkit2gtk-4.1-dev libxdo-dev libssl-dev \
    libayatana-appindicator3-dev librsvg2-dev
  ```

### Install & Initial Setup

```bash
# Install JS/TS dependencies (monorepo + docs) and build the initial dev WASM bridge
make setup

# Or manually:
pnpm install
pnpm --dir docs install
pnpm run build:wasm
```

### Development

```bash
# Run the native Tauri v2 desktop app (compiles WASM + Angular frontend)
make dev          # alias for: pnpm run dev:tauri

# Run the Angular editor in the browser at http://localhost:1420
make dev-editor   # builds dev WASM, then runs: pnpm run dev:editor

# Run the Astro Starlight documentation site
make dev-docs     # alias for: pnpm run docs:dev
```

### Testing & Checks

```bash
# Run Rust workspace tests + Angular editor tests
make test

# Run Angular unit tests with V8 coverage (outputs to apps/editor/coverage/editor/)
pnpm run test:editor:ci

# Run Rust workspace tests and type/target checks
cargo test --workspace
cargo check --workspace --all-targets
```

### Production Builds & Linux Packaging

```bash
# Build release WASM bridge and Angular frontend
pnpm run build:editor

# Build native Tauri v2 desktop binary and bundles (outputs under target/release/bundle/)
pnpm run build:tauri

# Build Linux installers explicitly (.deb, .rpm, .AppImage)
pnpm --filter @animatron/editor tauri build -- --bundles deb,rpm,appimage
```

---

## CI/CD & Linux Releases

GitHub Actions is configured exclusively for **Linux**:

- **CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)):** Runs on `ubuntu-24.04` for pull requests, pushes via `release.yml`, and manual dispatch. Builds the WASM bridge + Angular editor, runs Vitest with V8 coverage, executes `cargo llvm-cov --workspace --lib`, and publishes a combined Markdown coverage summary via [`.github/scripts/coverage-summary.mjs`](.github/scripts/coverage-summary.mjs).
- **Release ([`.github/workflows/release.yml`](.github/workflows/release.yml)):** Triggered on pushes to `main`. Re-runs CI, manages SemVer versioning and changelogs with `release-please` ([`release-please-config.json`](release-please-config.json)), builds `.deb`, `.rpm`, and `.AppImage` installers on `ubuntu-22.04` for broad glibc compatibility, and uploads the packages alongside `SHA256SUMS.txt` to the GitHub Release.

---

## License

Dual-licensed under **`MIT OR Apache-2.0`** (see [`Cargo.toml`](Cargo.toml)).
