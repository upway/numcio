import { useCallback, useEffect, useRef, useState } from "react";
import { shuffleProblems } from "@/lib/practice/shuffle";
import type { PracticeProblemDTO } from "@/types";

const WRONG_FEEDBACK_MS = 800;

export type AnswerFeedback = "correct" | "wrong" | null;

export { WRONG_FEEDBACK_MS };

export function usePracticeSession(problems: PracticeProblemDTO[]) {
  const [queue, setQueue] = useState<PracticeProblemDTO[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [consecutiveCorrect, setConsecutiveCorrect] = useState(0);
  const [feedback, setFeedback] = useState<AnswerFeedback>(null);
  const [answerValue, setAnswerValue] = useState("");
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
    setAnswerValue("");
    setIsActive(true);
  }, [problems, clearFeedbackTimer]);

  const endSession = useCallback(() => {
    clearFeedbackTimer();
    setFeedback(null);
    setAnswerValue("");
    setIsActive(false);
  }, [clearFeedbackTimer]);

  const resetStreak = useCallback(() => {
    setConsecutiveCorrect(0);
  }, []);

  const advanceToNext = useCallback(() => {
    setAnswerValue("");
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
    (value: string) => {
      if (!isActive || feedback !== null || queue.length === 0) return;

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
        return;
      }

      setConsecutiveCorrect(0);
      setFeedback("wrong");
      feedbackTimerRef.current = setTimeout(() => {
        setFeedback(null);
        setAnswerValue("");
        feedbackTimerRef.current = null;
      }, WRONG_FEEDBACK_MS);
    },
    [isActive, feedback, queue, index, advanceToNext],
  );

  const currentProblem = queue[index] ?? null;

  return {
    currentProblem,
    score,
    consecutiveCorrect,
    answerValue,
    setAnswerValue,
    submitAnswer,
    feedback,
    isActive,
    startSession,
    endSession,
    resetStreak,
  };
}
