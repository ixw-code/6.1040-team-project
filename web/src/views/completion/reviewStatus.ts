import type { Attempt, ReviewStatus } from "../../types/review.ts";

export function statusOf(attempt: Attempt | undefined): ReviewStatus | "unsubmitted" {
  if (!attempt) return "unsubmitted";
  return attempt.review?.decision ?? "pending";
}
