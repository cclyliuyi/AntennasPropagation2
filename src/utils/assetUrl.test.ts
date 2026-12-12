import test from 'node:test';
import assert from 'node:assert/strict';
import { withBaseUrl } from './assetUrl.ts';

test('withBaseUrl resolves root and subpath deployments cleanly', () => {
  assert.equal(withBaseUrl('/src/assets/images/foo.webp', '/'), '/src/assets/images/foo.webp');
  assert.equal(withBaseUrl('ch05/index.html', '/'), '/ch05/index.html');
  assert.equal(
    withBaseUrl('/src/assets/images/foo.webp', '/AntennasPropagation/'),
    '/AntennasPropagation/src/assets/images/foo.webp',
  );
  assert.equal(
    withBaseUrl('ch05/index.html', '/AntennasPropagation'),
    '/AntennasPropagation/ch05/index.html',
  );
  assert.equal(withBaseUrl('https://example.com/a.png', '/sub/'), 'https://example.com/a.png');
  assert.equal(withBaseUrl('data:image/png;base64,abc', '/sub/'), 'data:image/png;base64,abc');
});
