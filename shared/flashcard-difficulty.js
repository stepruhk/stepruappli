export function resolveFlashcardDifficulty(difficulty, question = '') {
  // Imported questions can carry their level in a prefix such as "Facile (1)".
  const label = question.match(/^[^\p{L}\p{N}]*(?:tr[eè]s\s+)?(?:facile|moyen(?:ne)?|mod[eé]r[eé]e?|interm[eé]diaire|difficile|avanc[eé]e?|expert(?:e)?)\s*\(([1-5])\)/iu);
  if (label) return Number(label[1]);
  if (difficulty == null || difficulty === '') return 3;
  const parsed = Number(difficulty);
  return Number.isFinite(parsed) ? Math.max(1, Math.min(5, Math.round(parsed))) : 3;
}
