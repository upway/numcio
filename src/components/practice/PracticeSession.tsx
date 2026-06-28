import { useState } from "react";
import { ProblemCard } from "@/components/practice/ProblemCard";
import { AnswerInput } from "@/components/practice/AnswerInput";
import { WRONG_FEEDBACK_MS, type AnswerFeedback } from "@/components/hooks/usePracticeSession";
import type { PracticeProblemDTO } from "@/types";

interface PracticeSessionProps {
  currentProblem: PracticeProblemDTO | null;
  score: number;
  consecutiveCorrect: number;
  submitAnswer: (value: string) => "correct" | "wrong" | "ignored";
  feedback: AnswerFeedback;
  isActive: boolean;
}

export function PracticeSession({
  currentProblem,
  score,
  consecutiveCorrect,
  submitAnswer,
  feedback,
  isActive,
}: PracticeSessionProps) {
  const [inputValue, setInputValue] = useState("");

  const handleSubmit = () => {
    const result = submitAnswer(inputValue);
    if (result === "correct") {
      setInputValue("");
    } else if (result === "wrong") {
      window.setTimeout(() => {
        setInputValue("");
      }, WRONG_FEEDBACK_MS);
    }
  };

  if (!currentProblem) {
    return <p className="text-blue-100/70">Loading problems…</p>;
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between text-blue-100/80">
        <span className="text-lg">
          Score: <span className="font-semibold text-white">{score}</span>
        </span>
        <span className="text-sm">
          Streak: <span className="font-semibold text-white">{consecutiveCorrect}</span>
        </span>
      </div>
      <ProblemCard operandA={currentProblem.operand_a} operandB={currentProblem.operand_b} />
      <AnswerInput
        value={inputValue}
        onChange={setInputValue}
        onSubmit={handleSubmit}
        disabled={!isActive || feedback !== null}
        feedback={feedback}
      />
    </div>
  );
}
