import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectFileType } from '../src/utils/fileType.js';
import { createOneTimeToken, hashOneTimeToken } from '../src/utils/tokens.js';

test('upload sniffing accepts real JPEG/PNG/WebP/PDF magic bytes', () => {
  assert.equal(detectFileType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0])), 'image/jpeg');
  assert.equal(
    detectFileType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])),
    'image/png',
  );
  assert.equal(
    detectFileType(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')])),
    'image/webp',
  );
  assert.equal(detectFileType(Buffer.from('%PDF-1.7\n')), 'application/pdf');
});

test('upload sniffing rejects spoofed HTML/SVG/script content', () => {
  assert.equal(detectFileType(Buffer.from('<html><script>alert(1)</script>')), null);
  assert.equal(detectFileType(Buffer.from('<svg onload=alert(1)>')), null);
  assert.equal(detectFileType(Buffer.from('<?php system($_GET["c"]); ?>')), null);
  assert.equal(detectFileType(Buffer.alloc(0)), null);
});

test('one-time tokens are random and only their hash is stored', () => {
  const a = createOneTimeToken();
  const b = createOneTimeToken();
  assert.notEqual(a.rawToken, b.rawToken);
  assert.equal(a.rawToken.length, 64);
  assert.equal(a.tokenHash, hashOneTimeToken(a.rawToken));
  assert.notEqual(a.tokenHash, a.rawToken);
  assert.match(a.tokenHash, /^[0-9a-f]{64}$/);
});
