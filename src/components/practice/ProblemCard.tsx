interface ProblemCardProps {
  operandA: number;
  operandB: number;
}

export function ProblemCard({ operandA, operandB }: ProblemCardProps) {
  return (
    <p className="text-5xl font-bold tracking-wide text-white sm:text-6xl" aria-label={`${operandA} plus ${operandB}`}>
      {operandA} + {operandB} = ?
    </p>
  );
}
