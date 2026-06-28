import { Button } from "@/components/ui/button";

interface SessionSummaryProps {
  score: number;
  durationSeconds: number;
  onPlayAgain: () => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (secs === 0) return `${mins} min`;
  if (mins === 0) return `${secs} sec`;
  return `${mins} min ${secs} sec`;
}

export function SessionSummary({ score, durationSeconds, onPlayAgain }: SessionSummaryProps) {
  return (
    <div className="flex flex-col items-center gap-8 text-center">
      <h2 className="bg-gradient-to-r from-blue-200 to-purple-200 bg-clip-text text-3xl font-bold text-transparent">
        Session complete!
      </h2>
      <div className="flex flex-col gap-2">
        <p className="text-6xl font-bold text-white">{score}</p>
        <p className="text-lg text-blue-100/70">problems solved</p>
      </div>
      <p className="text-xl text-blue-100/80">
        Time: <span className="font-semibold text-white">{formatDuration(durationSeconds)}</span>
      </p>
      <Button size="lg" className="min-h-12 min-w-40 text-lg" onClick={onPlayAgain}>
        Play again
      </Button>
    </div>
  );
}
