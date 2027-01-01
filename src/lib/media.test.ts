import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractYouTubeId,
  getYouTubeEmbedUrl,
  getYouTubeThumbnailUrl,
  isValidImageSrc,
} from './media.ts';

test('extractYouTubeId parses watch, short, shorts, and embed URLs', () => {
  assert.equal(extractYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeId('https://youtu.be/dQw4w9WgXcQ?t=42'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeId('https://youtube.com/shorts/abc123DEF45?feature=share'), 'abc123DEF45');
  assert.equal(extractYouTubeId('https://www.youtube.com/embed/XYZ_987-abc'), 'XYZ_987-abc');
  assert.equal(extractYouTubeId('m.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1'), 'dQw4w9WgXcQ');
});

test('extractYouTubeId rejects non-YouTube hosts and malformed IDs', () => {
  assert.equal(extractYouTubeId('https://evil.example/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(extractYouTubeId('javascript:alert(1)'), null);
  assert.equal(extractYouTubeId('https://www.youtube.com/watch?v=short'), null);
  assert.equal(extractYouTubeId(''), null);
});

test('embed and thumbnail helpers enforce safe nocookie/img hosts', () => {
  assert.equal(
    getYouTubeEmbedUrl('dQw4w9WgXcQ'),
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0&modestbranding=1'
  );
  assert.equal(
    getYouTubeThumbnailUrl('dQw4w9WgXcQ'),
    'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg'
  );
  assert.equal(getYouTubeEmbedUrl('bad'), '');
  assert.equal(isValidImageSrc('https://example.com/demo.png'), true);
  assert.equal(isValidImageSrc('data:image/webp;base64,AAA='), true);
  assert.equal(isValidImageSrc('javascript:alert(1)'), false);
});
