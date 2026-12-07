#!/usr/bin/env node
// Tire partage.png (image Open Graph, 1200 × 630) de outils/partage.html, par le Chromium de Playwright.
//   node outils/image-de-partage.mjs
// Ticket 19735 (07/12/2026) : l'image porte le logotype variante C (logotype.svg, repris du 19734).
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const DEPOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const navigateur = await chromium.launch();
try {
  const page = await navigateur.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(pathToFileURL(path.join(DEPOT, 'outils/partage.html')).href);
  await page.waitForFunction('[...document.images].every(i => i.complete && i.naturalWidth > 0)');
  await page.screenshot({ path: path.join(DEPOT, 'partage.png'), type: 'png' });
} finally { await navigateur.close(); }
console.log('partage.png ecrit depuis outils/partage.html');
