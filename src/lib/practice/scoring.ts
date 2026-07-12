export interface ScoringState {
  score: number;
  consecutiveCorrect: number;
}

export type AnswerResult = ScoringState & {
  isCorrect: boolean;
};

export function isAnswerCorrect(value: string, operandA: number, operandB: number): boolean {
  const trimmed = value.trim();
  const parsed = Number.parseInt(trimmed, 10);
  const isNumeric = trimmed !== "" && !Number.isNaN(parsed);
  return isNumeric && parsed === operandA + operandB;
}

export function applyAnswer(state: ScoringState, value: string, operandA: number, operandB: number): AnswerResult {
  if (isAnswerCorrect(value, operandA, operandB)) {
    return {
      score: state.score + 1,
      consecutiveCorrect: state.consecutiveCorrect + 1,
      isCorrect: true,
    };
  }

  return {
    score: state.score,
    consecutiveCorrect: 0,
    isCorrect: false,
  };
}
