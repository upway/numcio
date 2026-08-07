import { AnimatePresence, m } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { MotionProvider } from "@/components/animation/MotionProvider";
import { fadeSlideIn, motionTransition } from "@/components/animation/motion-presets";
import { useReducedMotion } from "@/components/hooks/useReducedMotion";
import { usePracticeSession } from "@/components/hooks/usePracticeSession";
import { useSessionTimer } from "@/components/hooks/useSessionTimer";
import { PracticeSession } from "@/components/practice/PracticeSession";
import { RocketTimer } from "@/components/practice/RocketTimer";
import { SessionSummary } from "@/components/practice/SessionSummary";
import { StreakReward } from "@/components/practice/StreakReward";
import { SentryErrorBoundary } from "@/components/SentryErrorBoundary";
import { Button } from "@/components/ui/button";
import { avatarImageUrl } from "@/lib/catalog-assets";
import { SESSION_DURATION_SECONDS } from "@/lib/practice/constants";
import { buildEphemeralSession, shouldCallCompleteApi } from "@/lib/practice/guest-session";
import { clampSessionDuration, computeSessionDuration } from "@/lib/practice/session-duration";
import { problemsForSet as filterProblemsForSet } from "@/lib/practice/problems-for-set";
import { practiceSetSubtitle } from "@/lib/practice/set-subtitle";
import { shouldClearRewardPending, shouldShowStreakReward } from "@/lib/practice/streak-reward";
import type { LastSessionDTO, PracticeProblemDTO, PracticeSetDTO } from "@/types";

type Phase = "picker" | "session" | "summary";

type PracticeMode = "guest" | "child";

interface PracticeAppProps {
  mode: PracticeMode;
  username: string;
  avatarSlug: string | null;
  avatarLabel: string;
  practiceSets: PracticeSetDTO[];
  problems: PracticeProblemDTO[];
}

function PracticeAppContent({ mode, username, avatarSlug, avatarLabel, practiceSets, problems }: PracticeAppProps) {
  const [phase, setPhase] = useState<Phase>("picker");
  const [sessionStartedAt, setSessionStartedAt] = useState<number | null>(null);
  const [activeSetId, setActiveSetId] = useState<string | null>(null);
  const [completedSession, setCompletedSession] = useState<LastSessionDTO | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showReward, setShowReward] = useState(false);
  const expiryHandledRef = useRef(false);
  const rewardPendingRef = useRef(false);
  const pendingSaveRef = useRef<{ setId: string; score: number; wrongCount: number; durationSeconds: number } | null>(
    null,
  );
  const saveGenerationRef = useRef(0);
  const isSavingRef = useRef(false);
  const reducedMotion = useReducedMotion();
  const phaseTransition = motionTransition(reducedMotion);

  const session = usePracticeSession();
  const finishSessionRef = useRef<(() => Promise<void>) | null>(null);

  const problemsForSet = useCallback((setId: string) => filterProblemsForSet(problems, setId), [problems]);

  const persistSession = useCallback(
    async (setId: string, score: number, wrongCount: number, durationSeconds: number) => {
      const safeDuration = clampSessionDuration(durationSeconds, SESSION_DURATION_SECONDS);

      if (!shouldCallCompleteApi(mode)) {
        setCompletedSession(buildEphemeralSession(score, safeDuration, new Date().toISOString()));
        setSaveFailed(false);
        pendingSaveRef.current = null;
        return true;
      }

      pendingSaveRef.current = { setId, score, wrongCount, durationSeconds: safeDuration };
      const generation = saveGenerationRef.current;

      try {
        const res = await fetch("/api/practice/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            practice_set_id: setId,
            score,
            wrong_count: wrongCount,
            duration_seconds: safeDuration,
          }),
        });

        if (generation !== saveGenerationRef.current) return false;

        if (res.ok) {
          const data = (await res.json()) as { session: LastSessionDTO };
          setCompletedSession(data.session);
          setSaveFailed(false);
          pendingSaveRef.current = null;
          return true;
        }
      } catch {
        if (generation !== saveGenerationRef.current) return false;
        // fall through to failed state
      }

      if (generation !== saveGenerationRef.current) return false;

      setCompletedSession({
        score,
        duration_seconds: safeDuration,
        completed_at: new Date().toISOString(),
      });
      setSaveFailed(true);
      return false;
    },
    [mode],
  );

  const handleRetrySave = useCallback(async () => {
    const pending = pendingSaveRef.current;
    if (!pending || isSavingRef.current) return;

    isSavingRef.current = true;
    setIsSaving(true);
    try {
      await persistSession(pending.setId, pending.score, pending.wrongCount, pending.durationSeconds);
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  }, [persistSession]);

  const finishSession = useCallback(async () => {
    if (expiryHandledRef.current) return;
    expiryHandledRef.current = true;

    const setId = activeSetId;
    const score = session.score;
    const wrongCount = session.wrongCount;
    const durationSeconds = sessionStartedAt
      ? computeSessionDuration(sessionStartedAt, performance.now(), SESSION_DURATION_SECONDS)
      : SESSION_DURATION_SECONDS;

    session.endSession();
    setShowReward(false);
    rewardPendingRef.current = false;
    setSessionStartedAt(null);

    if (setId) {
      await persistSession(setId, score, wrongCount, durationSeconds);
    }

    setPhase("summary");
  }, [activeSetId, persistSession, session, sessionStartedAt]);

  useEffect(() => {
    finishSessionRef.current = finishSession;
  }, [finishSession]);

  const timer = useSessionTimer(SESSION_DURATION_SECONDS, sessionStartedAt, phase === "session", () => {
    void finishSessionRef.current?.();
  });

  useEffect(() => {
    if (phase !== "session") return;
    if (shouldClearRewardPending(session.consecutiveCorrect)) {
      rewardPendingRef.current = false;
      return;
    }
    if (shouldShowStreakReward(session.consecutiveCorrect, rewardPendingRef.current)) {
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
      const pool = problemsForSet(setId);
      if (pool.length === 0) return;
      saveGenerationRef.current += 1;
      expiryHandledRef.current = false;
      rewardPendingRef.current = false;
      setShowReward(false);
      setCompletedSession(null);
      setSaveFailed(false);
      pendingSaveRef.current = null;
      setActiveSetId(setId);
      setSessionStartedAt(performance.now());
      session.startSession(pool);
      setPhase("session");
    },
    [session, problemsForSet],
  );

  const handlePlayAgain = useCallback(() => {
    if (activeSetId) {
      startSet(activeSetId);
      return;
    }
    setPhase("picker");
  }, [activeSetId, startSet]);

  const guestCatalogUnavailable = mode === "guest" && (practiceSets.length === 0 || problems.length === 0);
  const activePoolHasProblems = activeSetId !== null && problemsForSet(activeSetId).length > 0;

  let activePhase: Phase = "picker";

  if (phase === "session" && sessionStartedAt !== null) {
    activePhase = "session";
  } else if (phase === "summary" && completedSession) {
    activePhase = "summary";
  }

  return (
    <AnimatePresence mode="wait">
      {activePhase === "session" && (
        <m.div
          key="session"
          className="relative"
          variants={fadeSlideIn}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={phaseTransition}
        >
          <div className="flex flex-col gap-8 pb-24">
            <RocketTimer durationSeconds={SESSION_DURATION_SECONDS} elapsedSeconds={timer.elapsedSeconds} />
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
              hasProblems={activePoolHasProblems}
            />
          </div>
          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-slate-950/90 px-4 py-3 backdrop-blur-sm">
            <div className="mx-auto flex max-w-3xl justify-center">
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="min-h-12 min-w-32 border-white/20 bg-white/10 text-lg text-white hover:bg-white/20 hover:text-white"
                aria-label="Stop session"
                onClick={() => {
                  void finishSession();
                }}
              >
                Stop
              </Button>
            </div>
          </div>
          <StreakReward visible={showReward} onComplete={handleRewardComplete} />
        </m.div>
      )}

      {activePhase === "summary" && completedSession && (
        <m.div
          key="summary"
          variants={fadeSlideIn}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={phaseTransition}
        >
          <SessionSummary
            mode={mode}
            score={completedSession.score}
            durationSeconds={completedSession.duration_seconds}
            onPlayAgain={handlePlayAgain}
            saveFailed={saveFailed}
            onRetrySave={() => {
              void handleRetrySave();
            }}
            isSaving={isSaving}
          />
        </m.div>
      )}

      {activePhase === "picker" && (
        <m.div
          key="picker"
          variants={fadeSlideIn}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={phaseTransition}
        >
          {avatarSlug && (
            <img
              src={avatarImageUrl(avatarSlug)}
              alt={avatarLabel}
              width={96}
              height={96}
              className="mx-auto mb-4 size-24"
            />
          )}
          {mode === "child" ? (
            <h1 className="mb-6 bg-gradient-to-r from-blue-200 to-purple-200 bg-clip-text text-3xl font-bold text-transparent">
              Hi, {username}!
            </h1>
          ) : (
            <h1 className="mb-6 bg-gradient-to-r from-blue-200 to-purple-200 bg-clip-text text-3xl font-bold text-transparent">
              Pick a practice set
            </h1>
          )}
          {mode === "child" && <p className="mb-6 text-blue-100/70">Pick a practice set</p>}
          {guestCatalogUnavailable ? (
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-6 text-left" role="alert">
              <p className="text-lg font-semibold text-amber-100">
                {practiceSets.length === 0 ? "Practice unavailable" : "No problems available yet"}
              </p>
              <p className="mt-2 text-sm text-blue-100/70">
                {practiceSets.length === 0
                  ? "We couldn't load practice content right now. Please try again later."
                  : "This practice set has no problems yet. Check back soon."}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {practiceSets.map((set) => {
                const setHasProblems = problemsForSet(set.id).length > 0;
                return (
                  <div
                    key={set.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-4"
                  >
                    <div className="min-w-0 text-left">
                      <p className="text-lg font-medium text-white">{set.title}</p>
                      <p className="text-sm text-blue-100/70">{practiceSetSubtitle(set.max_operand)}</p>
                    </div>
                    <Button
                      size="lg"
                      className="shrink-0"
                      disabled={!setHasProblems}
                      aria-label={`Start ${set.title}`}
                      onClick={() => {
                        startSet(set.id);
                      }}
                    >
                      Start
                    </Button>
                  </div>
                );
              })}
              {practiceSets.length === 0 && <p className="text-blue-100/50">No practice sets available yet.</p>}
            </div>
          )}
        </m.div>
      )}
    </AnimatePresence>
  );
}

export default function PracticeApp(props: PracticeAppProps) {
  return (
    <SentryErrorBoundary>
      <MotionProvider>
        <PracticeAppContent {...props} />
      </MotionProvider>
    </SentryErrorBoundary>
  );
}
