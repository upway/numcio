import { useRef, useState } from "react";
import { avatarImageUrl } from "@/lib/catalog-assets";
import { Button } from "@/components/ui/button";
import { usePracticeSession } from "@/components/hooks/usePracticeSession";
import { PracticeSession } from "@/components/practice/PracticeSession";
import type { LastSessionDTO, PracticeProblemDTO, PracticeSetDTO } from "@/types";

type Phase = "picker" | "session" | "summary";

interface PracticeAppProps {
  username: string;
  avatarSlug: string | null;
  avatarLabel: string;
  practiceSets: PracticeSetDTO[];
  problems: PracticeProblemDTO[];
  lastSession: LastSessionDTO | null;
}

export default function PracticeApp({
  username,
  avatarSlug,
  avatarLabel,
  practiceSets,
  problems,
  lastSession: _lastSession,
}: PracticeAppProps) {
  const [phase, setPhase] = useState<Phase>("picker");
  const sessionMetaRef = useRef<{ setId: string | null; startedAt: number | null }>({
    setId: null,
    startedAt: null,
  });

  const session = usePracticeSession(problems);

  const handleEndSession = () => {
    session.endSession();
    sessionMetaRef.current = { setId: null, startedAt: null };
    setPhase("picker");
  };

  if (phase === "session") {
    return (
      <div>
        <PracticeSession
          currentProblem={session.currentProblem}
          score={session.score}
          consecutiveCorrect={session.consecutiveCorrect}
          submitAnswer={session.submitAnswer}
          feedback={session.feedback}
          isActive={session.isActive}
        />
        <Button variant="outline" className="mt-8" onClick={handleEndSession}>
          End session (dev)
        </Button>
      </div>
    );
  }

  if (phase === "summary") {
    return null;
  }

  return (
    <>
      {avatarSlug && (
        <img
          src={avatarImageUrl(avatarSlug)}
          alt={avatarLabel}
          width={96}
          height={96}
          className="mx-auto mb-4 size-24"
        />
      )}
      <h1 className="mb-6 bg-gradient-to-r from-blue-200 to-purple-200 bg-clip-text text-3xl font-bold text-transparent">
        Hi, {username}!
      </h1>
      <p className="mb-6 text-blue-100/70">Pick a practice set</p>
      <div className="flex flex-col gap-4">
        {practiceSets.map((set) => (
          <div
            key={set.id}
            className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 p-4"
          >
            <span className="text-lg font-medium text-white">{set.title}</span>
            <Button
              size="lg"
              onClick={() => {
                sessionMetaRef.current = { setId: set.id, startedAt: performance.now() };
                session.startSession();
                setPhase("session");
              }}
            >
              Start
            </Button>
          </div>
        ))}
        {practiceSets.length === 0 && <p className="text-blue-100/50">No practice sets available yet.</p>}
      </div>
    </>
  );
}
