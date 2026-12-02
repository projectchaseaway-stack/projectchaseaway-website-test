import { build as buildSite } from 'astro';
import fs from 'node:fs';

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripTypeScriptTypes } from 'node:module';

const root = fileURLToPath(new URL('../', import.meta.url));
const offline = path.join(root, 'offline');
const cacheParent = path.join(root, 'node_modules', '.cache');
fs.mkdirSync(cacheParent, {recursive: true});
const stage = fs.mkdtempSync(path.join(cacheParent, 'chaseaway-offline-'));
const build = path.join(stage, 'output');
const assets = new Set();

function targetFor(url) {
  const pathname = decodeURIComponent(new URL(url, 'https://offline.invalid').pathname);
  if (pathname === '/') return path.join(root, 'preview.html');
  const file = pathname.replace(/^\/+/, '');
  const isPage = !path.extname(file);
  return path.join(offline, file, isPage ? 'index.html' : '');
}

function write(file, contents) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, contents);
}

function copyAsset(url) {
  if (assets.has(url)) return;
  assets.add(url);
  const source = path.resolve(build, '.' + url);
  if (!source.startsWith(build + path.sep)) throw new Error('Unexpected asset URL: ' + url);
  let bytes = fs.readFileSync(source);
  if (url.endsWith('.css')) {
    // Embedded fonts also work under the browser's local-file origin policy.
    bytes = bytes.toString().replace(/url\((["']?)(\/_astro\/[^)"']+\.woff2)\1\)/g, (_, quote, font) => {
      const data = fs.readFileSync(path.join(build, font));
      return 'url(data:font/woff2;base64,' + data.toString('base64') + ')';
    });
  }
  write(targetFor(url), bytes);
}

function relative(url, dest) {
  const { pathname, search, hash } = new URL(url, 'https://offline.invalid');
  if (path.extname(pathname) && !pathname.endsWith('.html')) copyAsset(pathname);
  const local = path.relative(path.dirname(dest), targetFor(pathname)).split(path.sep).join('/');
  return local + search + hash;
}

const accessibility = `document.addEventListener('keydown', event => {
  const menu = document.querySelector('.mobile-nav');
  if (event.key === 'Escape' && menu?.open) {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});`;

const validatorSource = fs.readFileSync(path.join(root, 'src/lib/inquiry.ts'), 'utf8');
const validator = stripTypeScriptTypes(validatorSource).replace(/^export /gm, '');
const offlineInquiry = `
${validator}
const form = document.getElementById('inquiry-form');
const submit = form.querySelector('button[type=submit]');
document.getElementById('mode-note').textContent = 'Offline preview. Use sample details to test the inquiry.';
submit.textContent = 'Test inquiry';
submit.disabled = false;
form.noValidate = true;
form.addEventListener('submit', event => {
  event.preventDefault();
  const errors = validateInquiry(Object.fromEntries(new FormData(form)));
  for (const field of form.querySelectorAll('[aria-describedby]')) {
    const message = errors[field.id] || '';
    document.getElementById(field.id + '-error').textContent = message;
    field.setAttribute('aria-invalid', String(Boolean(message)));
  }
  const first = Object.keys(errors)[0];
  form.querySelector('[role=status]').textContent = first ? 'Check the highlighted fields.' : 'The sample inquiry stayed in this browser.';
  if (first) document.getElementById(first).focus();
});`;

function exportPage(source) {
  const pageFile = path.relative(build, source);
  const dest = pageFile === 'index.html' ? path.join(root, 'preview.html') : path.join(offline, pageFile);
  let html = fs.readFileSync(source, 'utf8');
  html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<\/?astro-island\b[^>]*>/gi, '')
    .replace(/<link\b[^>]*rel="canonical"[^>]*>/gi, '')
    .replace(/<meta\b[^>]*property="og:(?:image|url)"[^>]*>/gi, '')
    .replace(/\b(href|src)="(\/(?!\/)[^"]*)"/g, (_, attr, url) => attr + '="' + relative(url, dest) + '"')
    .replace(/ action="\/api\/inquiry"/g, '');
  const script = accessibility + (pageFile.split(path.sep)[0] === 'contact' ? offlineInquiry : '');
  write(dest, html.replace('</body>', '<script>' + script + '</script></body>'));
}

try {
  // Compile only the demonstration dataset. Keep the public build and editor data separate.
  Object.assign(process.env, {
    CHASEAWAY_DEMO: 'true', SANITY_PROJECT_ID: '', SANITY_DATASET: '', SANITY_READ_TOKEN: '',
    CF_PAGES: '', PUBLIC_INQUIRY_MODE: 'mock', ASTRO_TELEMETRY_DISABLED: '1'
  });
  process.chdir(root);
  await buildSite({ root, outDir: build, cacheDir: path.join(stage, 'astro-cache'),
    vite: {cacheDir: path.join(stage, 'vite-cache')} });
  const pages = fs.readdirSync(build, { recursive: true }).filter(file => file.endsWith('.html'));
  if (pages.filter(file => file.split(path.sep)[0] === 'work').length < 5) {
    throw new Error('The local demonstration build must include the work index and four case studies.');
  }
  for (const page of pages) exportPage(path.join(build, page));
  console.log('Exported ' + pages.length + ' linked HTML pages. Open preview.html.');
} finally {
  if (path.dirname(stage) === cacheParent && path.basename(stage).startsWith('chaseaway-offline-')) {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}
