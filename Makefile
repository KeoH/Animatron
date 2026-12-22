.DEFAULT_GOAL := help

PNPM ?= pnpm
CARGO ?= cargo

.PHONY: help install setup \
	dev dev-tauri dev-editor dev-docs preview-docs \
	build build-wasm build-wasm-release build-editor build-tauri bundle build-docs build-rust \
	test test-rust coverage-rust test-editor test-editor-ci test-editor-watch check fmt fmt-rust fmt-editor lint-rust \
	clean clean-rust clean-all

##@ Ayuda
help: ## Muestra esta ayuda con los comandos disponibles
	@awk 'BEGIN {FS = ":.*##"; printf "\nUso:\n  make \033[36m<objetivo>\033[0m\n"} /^[a-zA-Z0-9_-]+:.*?##/ { printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2 } /^##@/ { printf "\n\033[1m%s\033[0m\n", substr($$0, 5) } ' $(MAKEFILE_LIST)
	@echo ""

##@ Configuración
install: ## Instala dependencias JS/TS del monorepo y de la documentación
	$(PNPM) install
	$(PNPM) --dir docs install

setup: install build-wasm ## Instala dependencias y compila el puente WASM inicial

##@ Desarrollo
dev: dev-tauri ## Inicia el editor de escritorio (alias de dev-tauri)

dev-tauri: ## Inicia la app de escritorio Tauri (compila WASM + Angular)
	$(PNPM) run dev:tauri

dev-editor: build-wasm ## Compila WASM (dev) e inicia el editor web en http://localhost:1420
	$(PNPM) run dev:editor

dev-docs: ## Inicia el servidor de desarrollo de la documentación (Astro)
	$(PNPM) run docs:dev

preview-docs: ## Previsualiza el build de producción de la documentación
	$(PNPM) --dir docs preview

##@ Compilación
build: build-editor build-docs ## Compila el editor web (con WASM) y la documentación

build-wasm: ## Compila animatron-editor-core a WebAssembly (dev)
	$(PNPM) run build:wasm

build-wasm-release: ## Compila animatron-editor-core a WebAssembly (release)
	$(PNPM) run build:wasm:release

build-editor: ## Compila WASM (dev) y el frontend Angular del editor
	$(PNPM) run build:editor

build-tauri: ## Compila WASM (release) y genera el paquete de escritorio Tauri
	$(PNPM) run build:tauri

bundle: ## Genera los instaladores de Linux (.deb, .rpm y .AppImage)
	$(PNPM) --filter @animatron/editor tauri build --bundles deb,rpm,appimage

build-docs: ## Compila el sitio estático de documentación
	$(PNPM) run docs:build

build-rust: ## Compila todos los crates del workspace de Rust
	$(CARGO) build --workspace

##@ Tests y Calidad
test: test-rust test-editor ## Ejecuta los tests de Rust y del editor Angular

test-rust: ## Ejecuta los tests del workspace de Rust
	$(PNPM) run test:rust

coverage-rust: ## Cobertura del workspace de Rust (requiere cargo-llvm-cov)
	$(CARGO) llvm-cov --workspace --lib --summary-only

test-editor: ## Ejecuta los tests unitarios del editor Angular (una sola ejecución)
	$(PNPM) run test:editor

test-editor-ci: ## Ejecuta los tests unitarios del editor Angular con cobertura
	$(PNPM) run test:editor:ci

test-editor-watch: ## Ejecuta los tests del editor Angular en modo watch
	$(PNPM) --filter @animatron/editor test

check: ## Verifica la compilación del workspace de Rust (cargo check)
	$(CARGO) check --workspace

fmt: fmt-rust fmt-editor ## Formatea el código Rust y del editor Angular

fmt-rust: ## Formatea el código Rust (requiere rustfmt)
	$(CARGO) fmt --all

fmt-editor: ## Formatea el código del editor Angular con Prettier
	$(PNPM) --filter @animatron/editor exec prettier --write "src/**/*.{ts,html,css}"

lint-rust: ## Analiza el código Rust con Clippy (requiere clippy)
	$(CARGO) clippy --workspace --all-targets

##@ Limpieza
clean: ## Limpia artefactos generados de WASM, Angular y Astro
	rm -rf packages/wasm-bridge/pkg apps/editor/dist apps/editor/.angular docs/dist docs/.astro

clean-rust: ## Limpia artefactos de compilación de Rust (cargo clean)
	$(CARGO) clean

clean-all: clean clean-rust ## Limpia todos los artefactos generados (web, WASM y Rust)
