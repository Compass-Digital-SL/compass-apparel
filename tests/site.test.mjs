import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const js = readFileSync(join(root, 'script.js'), 'utf8');
const css = readFileSync(join(root, 'style.css'), 'utf8');

const attr = (tag, name) => (tag.match(new RegExp(`\\s${name}="([^"]*)"`)) || [])[1];

test('one h1', () => {
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1);
});

test('title and description lengths', () => {
  const title = html.match(/<title>([^<]*)<\/title>/)[1];
  assert.ok(title.length >= 30 && title.length <= 60, `title is ${title.length} chars`);
  const desc = attr(html.match(/<meta name="description"[^>]*>/)[0], 'content');
  assert.ok(desc.length >= 120 && desc.length <= 160, `description is ${desc.length} chars`);
});

test('canonical matches og:url', () => {
  const canonical = attr(html.match(/<link rel="canonical"[^>]*>/)[0], 'href');
  const og = attr(html.match(/<meta property="og:url"[^>]*>/)[0], 'content');
  assert.equal(canonical, og);
});

test('every img has alt, width and height', () => {
  for (const tag of html.match(/<img\b[^>]*>/g) || []) {
    assert.ok(/\salt="/.test(tag), `missing alt: ${tag}`);
    assert.ok(/\swidth="\d+"/.test(tag), `missing width: ${tag}`);
    assert.ok(/\sheight="\d+"/.test(tag), `missing height: ${tag}`);
  }
});

test('every local asset exists', () => {
  const refs = [...html.matchAll(/(?:src|href)="([^"#][^"]*)"/g)].map((m) => m[1])
    .concat([...css.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map((m) => m[1]))
    .concat([...js.matchAll(/import\(['"]\.\/([^'"?]+)/g)].map((m) => m[1]))
    .filter((r) => !/^(https?:|mailto:|tel:|data:)/.test(r));
  assert.ok(refs.length > 5);
  for (const r of refs) {
    const clean = r.split('?')[0].replace(/^\//, '');
    assert.ok(existsSync(join(root, clean)), `missing file: ${r}`);
  }
});

test('no placeholders left', () => {
  for (const [name, text] of [['index.html', html], ['script.js', js], ['style.css', css]]) {
    assert.ok(!/TODO|lorem ipsum|\[X\]|FIXME/i.test(text), `placeholder text in ${name}`);
  }
});

test('contacts are only Compass Digital ones, from CONFIG', () => {
  assert.match(js, /whatsapp: '94763651998'/);
  assert.match(js, /email: 'info@compassdigital\.space'/);
  const text = (html + js).replace(/https:\/\/images\.unsplash\.com\/[^"')\s]+/g, '');
  const phones = [...text.matchAll(/(?<![\w-])\+?94[\s\d]{9,12}/g)].map((m) => m[0].replace(/\s/g, ''));
  for (const p of phones) assert.ok(p.endsWith('763651998'), `unexpected number ${p}`);
  const mails = [...(html + js).matchAll(/[\w.+-]+@[\w-]+\.[\w.]+/g)].map((m) => m[0]);
  for (const m of mails) assert.equal(m, 'info@compassdigital.space');
  assert.ok(!/instagram\.com|facebook\.com|tiktok\.com/.test(html), 'no social links');
});

test('JSON-LD parses', () => {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.ok(blocks.length >= 1);
  for (const b of blocks) JSON.parse(b[1]);
});

test('says it is a concept and sells nothing', () => {
  assert.match(html, /fictional/i);
  assert.match(html, /Compass Digital/);
  assert.ok(!/add to cart|checkout|buy now/i.test(html), 'no cart or checkout');
});

test('3D starts after every constant it uses', () => {
  const call = js.lastIndexOf('\nstart3D();');
  assert.ok(call > 0, 'start3D() is called');
  for (const name of [...js.matchAll(/^(?:const|let) (\w+)/gm)].map((m) => m[1])) {
    const at = js.search(new RegExp(`^(?:const|let) ${name}\\b`, 'm'));
    assert.ok(at < call, `${name} is declared after start3D()`);
  }
  assert.ok(existsSync(join(root, 'assets/js/zine3d.bundle.js')));
});
