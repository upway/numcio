import { useCallback, useEffect, useRef, useState } from "react";
import { avatarImageUrl } from "@/lib/catalog-assets";
import { SESSION_DURATION_SECONDS, STREAK_REWARD_THRESHOLD } from "@/lib/practice/constants";
import { Button } from "@/components/ui/button";
import { usePracticeSession } from "@/components/hooks/usePracticeSession";
import { useSessionTimer } from "@/components/hooks/useSessionTimer";
import { PracticeSession } from "@/components/practice/PracticeSession";
import { RocketTimer } from "@/components/practice/RocketTimer";
import { SessionSummary } from "@/components/practice/SessionSummary";
import { StreakReward } from "@/components/practice/StreakReward";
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
  const [sessionStartedAt, setSessionStartedAt] = useState<number | null>(null);
  const [activeSetId, setActiveSetId] = useState<string | null>(null);
  const [completedSession, setCompletedSession] = useState<LastSessionDTO | null>(null);
  const [showReward, setShowReward] = useState(false);
  const expiryHandledRef = useRef(false);
  const rewardPendingRef = useRef(false);

  const session = usePracticeSession(problems);

  const timer = useSessionTimer(SESSION_DURATION_SECONDS, sessionStartedAt, phase === "session");

  const persistAndSummarize = useCallback(async (setId: string, score: number, durationSeconds: number) => {
    const safeDuration = Math.max(1, Math.min(durationSeconds, SESSION_DURATION_SECONDS));

    try {
      const res = await fetch("/api/practice/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          practice_set_id: setId,
          score,
          duration_seconds: safeDuration,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as { session: LastSessionDTO };
        setCompletedSession(data.session);
      } else {
        setCompletedSession({
          score,
          duration_seconds: safeDuration,
          completed_at: new Date().toISOString(),
        });
      }
    } catch {
      setCompletedSession({
        score,
        duration_seconds: safeDuration,
        completed_at: new Date().toISOString(),
      });
    }
  }, []);

  const finishSession = useCallback(async () => {
    if (expiryHandledRef.current) return;
    expiryHandledRef.current = true;

    const setId = activeSetId;
    const score = session.score;
    const durationSeconds = timer.elapsedSeconds;

    session.endSession();
    setShowReward(false);
    rewardPendingRef.current = false;
    setSessionStartedAt(null);

    if (setId) {
      await persistAndSummarize(setId, score, durationSeconds);
    }

    setPhase("summary");
  }, [activeSetId, persistAndSummarize, session, timer.elapsedSeconds]);

  const handleTimerExpire = useCallback(() => {
    void finishSession();
  }, [finishSession]);

  useEffect(() => {
    if (phase !== "session") return;
    if (session.consecutiveCorrect < STREAK_REWARD_THRESHOLD) {
      rewardPendingRef.current = false;
      return;
    }
    if (session.consecutiveCorrect === STREAK_REWARD_THRESHOLD && !rewardPendingRef.current) {
      rewardPendingRef.current = true;
      setShowReward(true);
    }
  }, [phase, session.consecutiveCorrect]);

  const { resetStreak } = session;

  const handleRewardComplete = useCallback(() => {
    setShowReward(false);
    resetStreak();
    rewardPendingRef.current = false;
  }, [resetStreak]);

  const startSet = useCallback(
    (setId: string) => {
      expiryHandledRef.current = false;
      rewardPendingRef.current = false;
      setShowReward(false);
      setCompletedSession(null);
      setActiveSetId(setId);
      setSessionStartedAt(performance.now());
      session.startSession();
      setPhase("session");
    },
    [session],
  );

  const handlePlayAgain = useCallback(() => {
    if (activeSetId) {
      startSet(activeSetId);
      return;
    }
    setPhase("picker");
  }, [activeSetId, startSet]);

  if (phase === "session" && sessionStartedAt !== null) {
    return (
      <div className="relative">
        <div className="flex flex-col gap-8">
          <RocketTimer
            key={sessionStartedAt}
            durationSeconds={SESSION_DURATION_SECONDS}
            startedAt={sessionStartedAt}
            onExpire={handleTimerExpire}
          />
          <PracticeSession
            currentProblem={session.currentProblem}
            score={session.score}
            consecutiveCorrect={session.consecutiveCorrect}
            answerValue={session.answerValue}
            onAnswerChange={session.setAnswerValue}
            onSubmitAnswer={() => {
              session.submitAnswer(session.answerValue);
            }}
            feedback={session.feedback}
            isActive={session.isActive && !timer.isExpired}
          />
        </div>
        <StreakReward visible={showReward} onComplete={handleRewardComplete} />
      </div>
    );
  }

  if (phase === "summary" && completedSession) {
    return (
      <SessionSummary
        score={completedSession.score}
        durationSeconds={completedSession.duration_seconds}
        onPlayAgain={handlePlayAgain}
      />
    );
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
                startSet(set.id);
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
