import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// One self-contained file: it can be opened from disk or put on any web host.
export default defineConfig({ plugins: [svelte(), viteSingleFile()], build: { target: 'es2023', assetsInlineLimit: 1e8 } });
