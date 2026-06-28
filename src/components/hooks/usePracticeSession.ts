import { useCallback, useEffect, useRef, useState } from "react";
import { shuffleProblems } from "@/lib/practice/shuffle";
import type { PracticeProblemDTO } from "@/types";

const WRONG_FEEDBACK_MS = 800;

export type AnswerFeedback = "correct" | "wrong" | null;
export type SubmitResult = "correct" | "wrong" | "ignored";

export { WRONG_FEEDBACK_MS };

export function usePracticeSession(problems: PracticeProblemDTO[]) {
  const [queue, setQueue] = useState<PracticeProblemDTO[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [consecutiveCorrect, setConsecutiveCorrect] = useState(0);
  const [feedback, setFeedback] = useState<AnswerFeedback>(null);
  const [isActive, setIsActive] = useState(false);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearFeedbackTimer = useCallback(() => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return clearFeedbackTimer;
  }, [clearFeedbackTimer]);

  const startSession = useCallback(() => {
    clearFeedbackTimer();
    setQueue(shuffleProblems(problems));
    setIndex(0);
    setScore(0);
    setConsecutiveCorrect(0);
    setFeedback(null);
    setIsActive(true);
  }, [problems, clearFeedbackTimer]);

  const endSession = useCallback(() => {
    clearFeedbackTimer();
    setFeedback(null);
    setIsActive(false);
  }, [clearFeedbackTimer]);

  const advanceToNext = useCallback(() => {
    setIndex((currentIndex) => {
      const nextIndex = currentIndex + 1;
      if (nextIndex >= queue.length) {
        setQueue(shuffleProblems(problems));
        return 0;
      }
      return nextIndex;
    });
  }, [queue.length, problems]);

  const submitAnswer = useCallback(
    (value: string): SubmitResult => {
      if (!isActive || feedback !== null || queue.length === 0) return "ignored";

      const trimmed = value.trim();
      const parsed = Number.parseInt(trimmed, 10);
      const { operand_a: operandA, operand_b: operandB } = queue[index];

      const isNumeric = trimmed !== "" && !Number.isNaN(parsed);
      const expected = operandA + operandB;
      const isCorrect = isNumeric && parsed === expected;

      if (isCorrect) {
        setScore((s) => s + 1);
        setConsecutiveCorrect((s) => s + 1);
        advanceToNext();
        return "correct";
      }

      setConsecutiveCorrect(0);
      setFeedback("wrong");
      feedbackTimerRef.current = setTimeout(() => {
        setFeedback(null);
        feedbackTimerRef.current = null;
      }, WRONG_FEEDBACK_MS);
      return "wrong";
    },
    [isActive, feedback, queue, index, advanceToNext],
  );

  const currentProblem = queue[index] ?? null;

  return {
    currentProblem,
    score,
    consecutiveCorrect,
    submitAnswer,
    feedback,
    isActive,
    startSession,
    endSession,
  };
}
