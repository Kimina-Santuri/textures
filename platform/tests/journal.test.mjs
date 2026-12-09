// The Journal's text format (site/journal-render.js): headings, quotes, lists, images, links, and above all that
// nothing a writer types can become code on the page.
//   node platform/tests/journal.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(here, '../../site/journal-render.js'), 'utf8'), {window, URL});
const {render, minutes, KINDS} = window.TexturesJournal;
let passed = 0;
const ok = (name, fn) => { fn(); passed++; console.log(`ok ${name}`); };

ok('paragraphs, line breaks, headings', () => assert.equal(render('## Hello\n\nOne\ntwo\n\n### Small'), '<h2>Hello</h2>\n<p>One<br>two</p>\n<h3>Small</h3>'));
ok('bold, italic and links', () => assert.equal(render('**B** and *i* and _j_ [NTS](https://nts.live/x?a=1&b=2)'), '<p><strong>B</strong> and <em>i</em> and <em>j</em> <a href="https://nts.live/x?a=1&amp;b=2" target="_blank" rel="noopener">NTS</a></p>'));
ok('links to pages on the site', () => assert.equal(render('[Mixes](mixes.html) [Basthma](artists.html?a=abc-1)'), '<p><a href="mixes.html">Mixes</a> <a href="artists.html?a=abc-1">Basthma</a></p>'));
ok('pull quotes and lists', () => { assert.equal(render('> Music first.\n> Always.'), '<blockquote><p>Music first.<br>Always.</p></blockquote>'); assert.equal(render('- one\n* two'), '<ul><li>one</li><li>two</li></ul>'); });
ok('images with captions, and bare image addresses', () => {
  assert.equal(render('![Crowd at Santuri](https://x.supabase.co/i/a.jpg)'), '<figure><img src="https://x.supabase.co/i/a.jpg" alt="Crowd at Santuri" loading="lazy" decoding="async"><figcaption>Crowd at Santuri</figcaption></figure>');
  assert.match(render('https://x.co/b.webp'), /^<figure><img src="https:\/\/x\.co\/b\.webp"/);
});
ok('interview questions in bold', () => assert.equal(render('Q: Where did it start?\n\nIn Kibera.'), '<p class="q">Q: Where did it start?</p>\n<p>In Kibera.</p>'));
ok('HTML is shown as text, never run', () => {
  const out = render('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n## <b>x</b>');
  assert.ok(!/<script|<img src=x|<b>/.test(out), out);
  assert.match(out, /&lt;script&gt;/);
});
ok('unsafe link and image addresses are dropped', () => {
  assert.ok(!render('[click](javascript:alert(1))').includes('<a'));
  assert.equal(render('[x](data:text/html,hi)'), '<p>x</p>');
  assert.ok(!render('![a](javascript:alert(1))').includes('<img'));
  assert.ok(!render('![a](http://plain.example/a.jpg)').includes('<img'), 'images must be https');
  assert.ok(!render('[x](https://a.co/"onmouseover="alert(1))').includes('"onmouseover'));
});
ok('reading time and kinds', () => { assert.equal(minutes('word '.repeat(660)), 3); assert.equal(minutes(''), 1); assert.equal(KINDS.notes, 'Show notes'); });
console.log(`Passed ${passed} journal checks.`);
