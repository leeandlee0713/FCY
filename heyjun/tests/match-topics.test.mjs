// Run: node --test heyjun/tests/match-topics.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { MATCH_TOPICS, BLOCK_WORDS } from '../js/content.js';

test('five matching topics each have exactly twenty unique Korean / English / picture pairs', () => {
  assert.deepEqual(Object.keys(MATCH_TOPICS), ['fruit','animals','movies','home','school']);
  for (const [topic, words] of Object.entries(MATCH_TOPICS)) {
    assert.equal(words.length, 20, topic);
    for (const prop of ['ko', 'en', 'pic']) {
      assert.equal(new Set(words.map(w => w[prop])).size, words.length, topic + ': duplicate ' + prop);
      assert.ok(words.every(w => typeof w[prop] === 'string' && w[prop].trim()), topic + ': empty ' + prop);
    }
  }
});

test('block-building difficulty sets remain unchanged and usable', () => {
  for (const level of ['beginner','intermediate','advanced']) {
    assert.ok(BLOCK_WORDS[level].length >= 10, level);
  }
});
