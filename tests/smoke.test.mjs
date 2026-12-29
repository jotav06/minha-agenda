// Run with: node --test tests/smoke.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Script } from 'node:vm';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
// Source is formatted with Prettier: compare code without whitespace (and without a final ';' before '}')
const compact = s => s.replace(/\s+/g, '').replace(/;}/g, '}');
const code = p => compact(read(p));
test('JavaScript files parse without syntax errors', () => {
  for (const p of [
    'version.js',
    'pwa.js',
    'app.js',
    'v3.js',
    'v4.js',
    'v41.js',
    'service-worker.js'
  ])
    assert.doesNotThrow(() => new Script(read(p)), p);
});
test('HTML loads all JS and CSS assets', () => {
  const html = read('index.html');
  for (const p of [
    'style.css',
    'v3.css',
    'v4.css',
    'v41.css',
    'app.js',
    'v3.js',
    'v4.js',
    'v41.js'
  ])
    assert.ok(html.includes('./' + p), p);
});
test('service worker precaches all app assets', () => {
  const worker = read('service-worker.js');
  for (const p of ['v41.css', 'v41.js', 'index.html', 'manifest.webmanifest'])
    assert.ok(worker.includes('./' + p), p);
});
test('IndexedDB name remains unchanged for existing users', () => {
  assert.ok(code('app.js').includes("indexedDB.open('minha-agenda-v2',1)"));
  assert.ok(code('v41.js').includes("indexedDB.open('minha-agenda-v2',1)"));
});
test('backup imports v2/v3 and calendar events', () => {
  const source = code('app.js');
  assert.ok(source.includes('![2,3].includes(data.version)'));
  assert.ok(source.includes("'event'"));
  assert.ok(source.includes('version:3,exportedAt'));
});
test('manifest is valid and offline scope stays relative', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
});

test('CNH bank has 100 valid questions across five subjects', () => {
  const source = read('cnh-questions.js');
  const bank = JSON.parse(
    source
      .slice(source.indexOf('=') + 1)
      .trim()
      .replace(/;$/, '')
  );
  assert.equal(bank.length, 100);
  assert.equal(new Set(bank.map(q => q.category)).size, 5);
  assert.equal(new Set(bank.map(q => q.id)).size, 100);
  for (const q of bank) {
    assert.equal(q.a.length, 3);
    assert.ok(q.correct >= 0 && q.correct < q.a.length);
    assert.ok(q.explanation.includes(q.a[q.correct]));
  }
});

test('CNH supports 30-question simulations and subject-level statistics', () => {
  const source = code('v3.js');
  assert.ok(source.includes('value="30"'));
  assert.ok(source.includes('cnhBreakdown:quizBreakdown'));
  assert.ok(source.includes('renderCnhStats'));
});

test('CNH illustrated bank has 50 authored questions with safe local images and source links', () => {
  const source = read('cnh-illustrated.js');
  const bank = JSON.parse(
    source
      .slice(source.indexOf('=') + 1)
      .trim()
      .replace(/;$/, '')
  );
  assert.equal(bank.length, 50);
  assert.equal(new Set(bank.map(q => q.id)).size, 50);
  for (const q of bank) {
    assert.equal(q.origin, 'autoral');
    assert.ok(q.image.startsWith('./assets/cnh/'));
    assert.ok(q.sourceUrl.startsWith('https://www.gov.br/'));
    assert.ok(q.a[q.correct]);
    assert.ok(q.explanation.includes(q.a[q.correct]));
  }
});
test('Illustrated assets are loaded before quiz and cached offline', () => {
  const html = read('index.html');
  assert.ok(html.indexOf('cnh-illustrated.js') < html.indexOf('v3.js'));
  const sw = read('service-worker.js');
  assert.ok(sw.includes('./cnh-illustrated.js'));
  for (const name of ['pare', 'preferencia', 'velocidade', 'proibido', 'faixa', 'ciclista'])
    assert.ok(sw.includes('./assets/cnh/' + name + '.svg'));
});

test('Mosaic bank: 32 valid grounded questions and 16 plates', () => {
  const source = read('cnh-mosaic.js');
  const bank = JSON.parse(
    source
      .slice(source.indexOf('=') + 1)
      .trim()
      .replace(/;$/, '')
  );
  assert.equal(bank.length, 32);
  assert.equal(new Set(bank.map(q => q.sourceCode)).size, 16);
  assert.equal(new Set(bank.map(q => q.id)).size, 32);
  for (const q of bank) {
    assert.equal(q.a.length, 3);
    assert.ok(q.a[q.correct]);
    assert.ok(q.explanation.includes(q.a[q.correct]));
    assert.ok(q.image.startsWith('data:image/svg+xml'));
    assert.ok([1, 2, 3, 4].includes(q.sourcePage));
    assert.equal(q.origin, 'autoral');
  }
});
test('Mosaic questions load before quiz and cache offline', () => {
  const html = read('index.html'),
    sw = read('service-worker.js');
  assert.ok(html.indexOf('cnh-mosaic.js') < html.indexOf('v3.js'));
  assert.ok(sw.includes('./cnh-mosaic.js'));
  assert.ok(read('v3.js').includes('window.CNH_MOSAIC_BANK'));
});

test('National bank JSON import preserves existing records and uses stable question ids', () => {
  const source = code('v3.js');
  assert.ok(source.includes("key:'cnhNationalBankV1'"));
  assert.ok(source.includes('questionBank=[...national,...baseQuestionBank]'));
  assert.ok(source.includes('validateNationalBank'));
  assert.ok(source.includes('matchedPlate?.image'));
  assert.ok(!source.includes("clear('records')"));
});

test('Extras remains hidden until its navigation tab is active', () => {
  const css = code('v3.css');
  assert.ok(css.includes('#extras.page{display:none}'));
  assert.ok(css.includes('#extras.page.active{display:grid'));
});

test('Mobile bottom nav overrides inherited top:0 to avoid full-screen overlay', () => {
  const base = code('style.css');
  const mobile = code('v4.css');
  assert.match(base, /nav\{[^}]*top:0/);
  assert.match(mobile, /nav\.bottom-nav\{top:auto;bottom:0;height:auto/);
});

test('App version has a single source of truth', () => {
  const match = read('version.js').match(/self\.APP_VERSION = '(\d+\.\d+\.\d+)';/);
  assert.ok(match, 'version.js defines APP_VERSION as semver');
  const html = read('index.html');
  assert.ok(html.indexOf('./version.js') < html.indexOf('./app.js'), 'version.js loads first');
  assert.ok(html.includes('data-app-version'));
  assert.doesNotMatch(html, /\b4\.\d\b/, 'no hardcoded app version in HTML');
  assert.doesNotMatch(read('manifest.webmanifest'), /\d+\.\d+/, 'no version in manifest');
  const sw = read('service-worker.js');
  assert.ok(sw.includes("importScripts('./version.js')"));
  assert.ok(sw.includes("'minha-agenda-' + self.APP_VERSION"));
  for (const p of ['./version.js', './pwa.js']) assert.ok(sw.includes(p), p);
});

test('Service worker waits for user consent to update and only clears its own caches', () => {
  const sw = code('service-worker.js');
  assert.ok(sw.includes("e.data?.type==='SKIP_WAITING'"), 'skipWaiting on message');
  assert.ok(sw.includes("{cache:'reload'}"), 'precache bypasses HTTP cache');
  assert.ok(sw.includes("k.startsWith('minha-agenda-')"), 'cleanup limited to this app');
  const pwa = code('pwa.js');
  assert.ok(pwa.includes("postMessage({type:'SKIP_WAITING'})"));
  assert.ok(pwa.includes("updateViaCache:'none'"));
  assert.ok(pwa.includes('controllerchange'));
  assert.ok(!code('app.js').includes('serviceWorker.register'), 'registered only in pwa.js');
});

test('Every local file loaded by index.html is precached for offline use', () => {
  const html = read('index.html');
  const sw = read('service-worker.js');
  const local = [...html.matchAll(/(?:src|href)="(\.\/[^"#?]+)"/g)].map(m => m[1]);
  assert.ok(local.length >= 15, 'found local assets');
  for (const asset of local) assert.ok(sw.includes(`'${asset}'`), asset);
  for (const svg of readdirSync(new URL('../assets/cnh/', import.meta.url)))
    assert.ok(sw.includes(`'./assets/cnh/${svg}'`), svg);
});
