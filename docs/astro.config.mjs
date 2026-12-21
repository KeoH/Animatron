// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import mermaid from 'astro-mermaid';

// https://astro.build/config
export default defineConfig({
	integrations: [
		mermaid({
			autoTheme: true,
		}),
		starlight({
			title: 'Animatron Docs',
			description:
				'Catálogo técnico de funcionalidades para un editor de animación esquelética 2D para videojuegos inspirado en Spine y Spriter.',
			defaultLocale: 'root',
			locales: {
				root: {
					label: 'Español',
					lang: 'es',
				},
			},
			sidebar: [
				{
					label: 'Visión y Planificación',
					items: [
						{ label: 'Comparativa: Spine vs Spriter', slug: 'vision/comparativa-y-alcance' },
						{ label: 'Prioridades y Hoja de Ruta (MVP)', slug: 'vision/hoja-de-ruta-mvp' },
					],
				},
				{
					label: '1. Rigging y Esqueleto',
					items: [
						{ label: 'Jerarquía de Huesos y Transformaciones', slug: 'rigging/esqueleto-y-huesos' },
						{ label: 'Slots, Draw Order y Attachments', slug: 'rigging/slots-y-attachments' },
						{ label: 'Mallas 2D (Meshes), Pesos y FFD', slug: 'rigging/mallas-y-deformacion' },
						{ label: 'Cinemática Inversa (IK), Constraints y Físicas', slug: 'rigging/restricciones-ik-fisicas' },
					],
				},
				{
					label: '2. Sistema de Animación',
					items: [
						{ label: 'Línea de Tiempo y Dopesheet', slug: 'animacion/linea-de-tiempo-dopesheet' },
						{ label: 'Editor de Curvas e Interpolación', slug: 'animacion/curvas-e-interpolacion' },
						{ label: 'Mezcla, Capas Aditivas y Eventos', slug: 'animacion/mezcla-capas-eventos' },
					],
				},
				{
					label: '3. Skins, Variantes y Assets',
					items: [
						{ label: 'Skins, Mix-and-Match y Character Maps', slug: 'assets/skins-y-character-maps' },
						{ label: 'Pipeline de Arte y Texture Atlas', slug: 'assets/pipeline-y-atlas' },
					],
				},
				{
					label: '4. Editor y Flujo de Trabajo',
					items: [
						{ label: 'Interfaz, Viewport y Herramientas', slug: 'editor/interfaz-y-viewport' },
						{ label: 'Audio, Sincronización y Referencias', slug: 'editor/audio-y-sincronizacion' },
					],
				},
				{
					label: '5. Exportación y Runtimes',
					items: [
						{ label: 'Formatos de Datos, Spritesheets y Vídeo', slug: 'exportacion/formatos-salida' },
						{ label: 'Arquitectura de Runtimes para Motores', slug: 'exportacion/runtimes-motores' },
					],
				},
				{
					label: '6. Arquitectura e Implementación',
					items: [
						{ label: 'Stack y Frontera Zero-Copy', slug: 'arquitectura/stack-y-fronteras' },
						{ label: 'Estructura del Monorepo y Disco', slug: 'arquitectura/estructura-monorepo' },
						{ label: 'Plan de Implementación (Hitos M0–M6)', slug: 'arquitectura/plan-implementacion-mvp' },
					],
				},
			],
		}),
	],
});
