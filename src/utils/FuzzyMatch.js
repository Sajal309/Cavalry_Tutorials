'use strict';

function normalize(input) {
  return String(input || '')
    .toLowerCase()
    .replace(/[_\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a, b) {
  var x = normalize(a);
  var y = normalize(b);
  var i;
  var j;

  if (x === y) {
    return 0;
  }
  if (!x.length) {
    return y.length;
  }
  if (!y.length) {
    return x.length;
  }

  var matrix = [];
  for (i = 0; i <= y.length; i += 1) {
    matrix[i] = [i];
  }
  for (j = 0; j <= x.length; j += 1) {
    matrix[0][j] = j;
  }

  for (i = 1; i <= y.length; i += 1) {
    for (j = 1; j <= x.length; j += 1) {
      if (y.charAt(i - 1) === x.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }

  return matrix[y.length][x.length];
}

function similarityScore(a, b) {
  var x = normalize(a);
  var y = normalize(b);
  if (!x && !y) {
    return 1;
  }
  var longest = Math.max(x.length, y.length);
  if (!longest) {
    return 1;
  }
  var distance = levenshtein(x, y);
  return 1 - distance / longest;
}

function bestFuzzyMatch(target, candidates, threshold) {
  var minScore = typeof threshold === 'number' ? threshold : 0.65;
  var best = null;

  for (var i = 0; i < candidates.length; i += 1) {
    var candidate = candidates[i];
    var score = similarityScore(target, candidate.label || candidate.name || '');
    if (score < minScore) {
      continue;
    }
    if (!best || score > best.score) {
      best = {
        candidate: candidate,
        score: score
      };
    }
  }

  return best;
}

module.exports = {
  normalize: normalize,
  levenshtein: levenshtein,
  similarityScore: similarityScore,
  bestFuzzyMatch: bestFuzzyMatch
};
