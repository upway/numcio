import { ProblemCard } from "@/components/practice/ProblemCard";
import { AnswerInput } from "@/components/practice/AnswerInput";
import type { AnswerFeedback } from "@/components/hooks/usePracticeSession";
import type { PracticeProblemDTO } from "@/types";

interface PracticeSessionProps {
  currentProblem: PracticeProblemDTO | null;
  score: number;
  consecutiveCorrect: number;
  answerValue: string;
  onAnswerChange: (value: string) => void;
  onSubmitAnswer: () => void;
  feedback: AnswerFeedback;
  isActive: boolean;
  hasProblems: boolean;
}

export function PracticeSession({
  currentProblem,
  score,
  consecutiveCorrect,
  answerValue,
  onAnswerChange,
  onSubmitAnswer,
  feedback,
  isActive,
  hasProblems,
}: PracticeSessionProps) {
  if (!currentProblem) {
    return (
      <p className="text-blue-100/70">
        {hasProblems ? "Loading problems…" : "No problems available for this practice set."}
      </p>
    );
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
        value={answerValue}
        onChange={onAnswerChange}
        onSubmit={onSubmitAnswer}
        disabled={!isActive}
        readOnly={feedback !== null}
        feedback={feedback}
      />
    </div>
  );
}
