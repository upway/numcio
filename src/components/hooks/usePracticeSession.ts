import { useCallback, useEffect, useRef, useState } from "react";
import { applyAnswer } from "@/lib/practice/scoring";
import { shuffleProblems } from "@/lib/practice/shuffle";
import type { PracticeProblemDTO } from "@/types";

const WRONG_FEEDBACK_MS = 800;

export type AnswerFeedback = "correct" | "wrong" | null;

export { WRONG_FEEDBACK_MS };

export function usePracticeSession() {
  const [queue, setQueue] = useState<PracticeProblemDTO[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [consecutiveCorrect, setConsecutiveCorrect] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [feedback, setFeedback] = useState<AnswerFeedback>(null);
  const [answerValue, setAnswerValue] = useState("");
  const [isActive, setIsActive] = useState(false);
  const activePoolRef = useRef<PracticeProblemDTO[]>([]);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSubmittingRef = useRef(false);

  const clearFeedbackTimer = useCallback(() => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return clearFeedbackTimer;
  }, [clearFeedbackTimer]);

  const startSession = useCallback(
    (problemsForSet: PracticeProblemDTO[]) => {
      if (problemsForSet.length === 0) return;

      clearFeedbackTimer();
      activePoolRef.current = problemsForSet;
      setQueue(shuffleProblems(problemsForSet));
      setIndex(0);
      setScore(0);
      setConsecutiveCorrect(0);
      setWrongCount(0);
      setFeedback(null);
      setAnswerValue("");
      isSubmittingRef.current = false;
      setIsActive(true);
    },
    [clearFeedbackTimer],
  );

  const endSession = useCallback(() => {
    clearFeedbackTimer();
    setFeedback(null);
    setAnswerValue("");
    isSubmittingRef.current = false;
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
        setQueue(shuffleProblems(activePoolRef.current));
        return 0;
      }
      return nextIndex;
    });
  }, [queue.length]);

  const submitAnswer = useCallback(
    (value: string) => {
      if (!isActive || feedback !== null || queue.length === 0 || isSubmittingRef.current) return;

      isSubmittingRef.current = true;

      const { operand_a: operandA, operand_b: operandB } = queue[index];
      const result = applyAnswer({ score, consecutiveCorrect, wrongCount }, value, operandA, operandB);

      if (result.isCorrect) {
        setScore(result.score);
        setConsecutiveCorrect(result.consecutiveCorrect);
        advanceToNext();
        queueMicrotask(() => {
          isSubmittingRef.current = false;
        });
        return;
      }

      setConsecutiveCorrect(result.consecutiveCorrect);
      setWrongCount(result.wrongCount);
      setFeedback("wrong");
      feedbackTimerRef.current = setTimeout(() => {
        setFeedback(null);
        setAnswerValue("");
        feedbackTimerRef.current = null;
        isSubmittingRef.current = false;
      }, WRONG_FEEDBACK_MS);
    },
    [isActive, feedback, queue, index, score, consecutiveCorrect, wrongCount, advanceToNext],
  );

  const currentProblem = queue[index] ?? null;

  return {
    currentProblem,
    score,
    consecutiveCorrect,
    wrongCount,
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
