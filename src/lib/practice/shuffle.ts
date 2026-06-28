/** Fisher-Yates shuffle — returns a new array without mutating the input. */
export function shuffleProblems<T>(problems: T[]): T[] {
  const result = [...problems];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
