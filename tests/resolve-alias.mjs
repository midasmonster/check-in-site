/**
 * Minimal ESM resolver hook so `node --test` can import application modules by
 * their `@/…` path alias, the way Next resolves them via tsconfig `paths`.
 *
 * Node's built-in type stripping handles the TypeScript, and
 * `--conditions=react-server` is what makes `import 'server-only'` resolve to
 * the empty module rather than the guard that throws. Together that is the
 * whole toolchain — no bundler, no transpiler, no extra dependency.
 */
import { pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(process.cwd(), 'src');

function resolveAlias(specifier) {
  // A `?cache=…` suffix is how a test asks Node for a fresh module instance
  // (needed when a module reads process.env at import time). Strip it to find
  // the file, then put it back so Node still sees a distinct specifier.
  const [path, query] = specifier.slice(2).split('?');
  const base = join(SRC, path);
  const suffix = query ? `?${query}` : '';

  // Written without an extension, as TypeScript source does.
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')]) {
    if (existsSync(candidate) && !candidate.endsWith('/')) {
      // A bare directory is only a match through its index file.
      if (candidate === base && !/\.[jt]sx?$/.test(base)) continue;
      return pathToFileURL(candidate).href + suffix;
    }
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    const url = resolveAlias(specifier);
    if (url) return { url, shortCircuit: true, format: 'module-typescript' };
  }

  // Next ships `next/server` without an `exports` map, which ESM will not
  // resolve extensionlessly. Point at the real file so modules importing
  // NextResponse are testable.
  if (specifier.startsWith('next/') && !/\.[cm]?js$/.test(specifier)) {
    const file = join(process.cwd(), 'node_modules', `${specifier}.js`);
    if (existsSync(file)) {
      return { url: pathToFileURL(file).href, shortCircuit: true, format: 'commonjs' };
    }
  }

  return nextResolve(specifier, context);
}
