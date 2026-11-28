import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveFlashcardDifficulty } from '../shared/flashcard-difficulty.js';

test('existing imported cards use their question label instead of the old default', () => {
  for (const [label, level] of [['Facile', 1], ['Facile', 2], ['Moyen', 3], ['Difficile', 4], ['Très difficile', 5]]) {
    assert.equal(resolveFlashcardDifficulty(3, `🟢 ${label} (${level}) · Pendant un prétest…`), level);
  }
});

test('unlabelled questions retain their saved level and do not infer numbers from the question', () => {
  assert.equal(resolveFlashcardDifficulty(5, 'Les participants comptent 1 logo. Quel phénomène ?'), 5);
  assert.equal(resolveFlashcardDifficulty(4, 'Pourquoi ce cas est-il Facile (1) ?'), 4);
  assert.equal(resolveFlashcardDifficulty(2, '2026 (1) : une étude'), 2);
});

test('missing or invalid metadata defaults to 3 and numeric metadata stays between 1 and 5', () => {
  for (const value of [undefined, null, '', NaN, 'invalid']) assert.equal(resolveFlashcardDifficulty(value), 3);
  assert.equal(resolveFlashcardDifficulty('2'), 2);
  assert.equal(resolveFlashcardDifficulty(0), 1);
  assert.equal(resolveFlashcardDifficulty(9), 5);
});
