// Render review stills at given timestamps (seconds): node scripts/stills.mjs 1.5 2.6 ...
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'path';
const times = process.argv.slice(2).map(Number);
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const browserExecutable = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const composition = await selectComposition({ serveUrl, id: 'ChristmasUnlocked', browserExecutable });
for (const t of times) {
  await renderStill({ composition, serveUrl, frame: Math.round(t * 60), output: `qa/still_${t.toFixed(2)}.jpg`, imageFormat: 'jpeg', jpegQuality: 80, browserExecutable, scale: 0.5 });
  console.log('ok', t);
}
