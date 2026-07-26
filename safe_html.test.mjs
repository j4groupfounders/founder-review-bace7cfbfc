import test from 'node:test';
import assert from 'node:assert/strict';

import { escapeHtml } from './safe_html.mjs';

test('escapeHtml neutralizes executable markup and preserves readable text', () => {
  const payload = '<img src=x onerror="globalThis.pwned=1"> & "Cactus"';
  const escaped = escapeHtml(payload);

  assert.equal(escaped, '&lt;img src=x onerror=&quot;globalThis.pwned=1&quot;&gt; &amp; &quot;Cactus&quot;');
  assert.equal(escaped.includes('<img'), false);
  assert.equal(escaped.includes('onerror="'), false);
});

test('escapeHtml safely handles nullish and numeric values', () => {
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(undefined), '');
  assert.equal(escapeHtml(42), '42');
});
