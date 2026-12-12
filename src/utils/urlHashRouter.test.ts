import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHashUrl,
  formatPublicationHash,
  parsePublicationHash,
} from './urlHashRouter.ts';

test('parsePublicationHash parses cover, book anchor, and chapter/section deep links', () => {
  assert.equal(parsePublicationHash(''), null);
  assert.equal(parsePublicationHash('#'), null);
  assert.deepEqual(parsePublicationHash('#book'), { view: 'book', section: undefined });
  assert.deepEqual(parsePublicationHash('#book/methodology'), {
    view: 'book',
    section: 'methodology',
  });
  assert.deepEqual(parsePublicationHash('#ch05'), { view: 5, section: undefined });
  assert.deepEqual(parsePublicationHash('#ch5/5.4'), { view: 5, section: '5.4' });
  assert.deepEqual(parsePublicationHash('#ch12/12.8'), { view: 12, section: '12.8' });
  assert.deepEqual(parsePublicationHash('#chapter/7/7.3'), { view: 7, section: '7.3' });
  assert.equal(parsePublicationHash('#ch00'), null);
  assert.equal(parsePublicationHash('#ch13'), null);
  assert.equal(parsePublicationHash('#unknown/foo'), null);
});

test('formatPublicationHash and buildHashUrl round-trip cleanly', () => {
  assert.equal(formatPublicationHash('book'), '#book');
  assert.equal(formatPublicationHash('book', 'cover'), '#book');
  assert.equal(formatPublicationHash('book', 'toc'), '#book/toc');
  assert.equal(formatPublicationHash(1), '#ch01');
  assert.equal(formatPublicationHash(5, '5.6'), '#ch05/5.6');
  assert.equal(formatPublicationHash(10, '10.3'), '#ch10/10.3');

  const url = buildHashUrl('https://example.org/AntennasPropagation/?foo=1#old', 8, '8.2');
  assert.equal(url, 'https://example.org/AntennasPropagation/?foo=1#ch08/8.2');
  assert.deepEqual(parsePublicationHash('#ch08/8.2'), { view: 8, section: '8.2' });
});

test('parsePublicationHash rejects unsafe characters in section tokens', () => {
  assert.deepEqual(parsePublicationHash('#ch03/%3Cscript%3E'), {
    view: 3,
    section: undefined,
  });
});
