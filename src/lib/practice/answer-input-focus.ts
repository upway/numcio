export type AnswerInputFocusEvent = "session-mount" | "after-submit" | "wrong-feedback-cleared" | "blur";

export type AnswerFeedbackSignal = "correct" | "wrong" | null;

const FOCUS_EVENTS: ReadonlySet<AnswerInputFocusEvent> = new Set([
  "session-mount",
  "after-submit",
  "wrong-feedback-cleared",
]);

export function answerInputFocusPolicy(input: {
  isActive: boolean;
  feedback: AnswerFeedbackSignal;
  event: AnswerInputFocusEvent;
}): { shouldFocus: boolean; readOnly: boolean } {
  const readOnly = input.feedback !== null;
  const shouldFocus = input.isActive && FOCUS_EVENTS.has(input.event);

  return { shouldFocus, readOnly };
}
