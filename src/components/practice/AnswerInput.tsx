import { useEffect, useEffectEvent, useRef } from "react";
import { Button } from "@/components/ui/button";
import { answerInputFocusPolicy, type AnswerInputFocusEvent } from "@/lib/practice/answer-input-focus";
import { cn } from "@/lib/utils";
import type { AnswerFeedback } from "@/components/hooks/usePracticeSession";

interface AnswerInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled: boolean;
  readOnly?: boolean;
  feedback: AnswerFeedback;
}

export function AnswerInput({ value, onChange, onSubmit, disabled, readOnly = false, feedback }: AnswerInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const disabledRef = useRef(disabled);
  const prevReadOnlyRef = useRef(readOnly);
  const submitBlocked = disabled || readOnly;

  useEffect(() => {
    disabledRef.current = disabled;
  }, [disabled]);

  const requestFocus = useEffectEvent((event: Exclude<AnswerInputFocusEvent, "blur">) => {
    const { shouldFocus } = answerInputFocusPolicy({
      isActive: !disabled,
      feedback,
      event,
    });
    if (shouldFocus) {
      inputRef.current?.focus();
    }
  });

  useEffect(() => {
    requestFocus("session-mount");
  }, []);

  useEffect(() => {
    const wasReadOnly = prevReadOnlyRef.current;
    prevReadOnlyRef.current = readOnly;
    if (wasReadOnly && !readOnly) {
      requestFocus("wrong-feedback-cleared");
    }
  }, [readOnly]);

  const handleSubmit = () => {
    if (submitBlocked) return;
    onSubmit();
    queueMicrotask(() => {
      const { shouldFocus } = answerInputFocusPolicy({
        isActive: !disabledRef.current,
        feedback,
        event: "after-submit",
      });
      if (shouldFocus) {
        inputRef.current?.focus();
      }
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <input
        ref={inputRef}
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        readOnly={readOnly}
        aria-label="Your answer"
        className={cn(
          "w-full max-w-xs rounded-xl border-2 bg-white/10 px-4 py-4 text-center text-3xl font-semibold text-white placeholder-white/40 focus:ring-2 focus:outline-none sm:text-4xl",
          feedback === "wrong" && "border-amber-400/80 focus:ring-amber-400/50",
          feedback === "correct" && "border-emerald-400/80 focus:ring-emerald-400/50",
          feedback === null && "border-white/20 focus:ring-purple-400",
          disabled && "cursor-not-allowed opacity-60",
        )}
        placeholder="?"
        autoComplete="off"
      />
      {feedback === "wrong" && <p className="text-lg text-amber-200">Not quite — try again!</p>}
      <Button size="lg" className="min-h-12 min-w-32 text-lg" onClick={handleSubmit} disabled={submitBlocked}>
        Check
      </Button>
    </div>
  );
}
