import { expect, test } from "bun:test";
import type { Attempt } from "../../web/src/types/review.ts";
import { statusOf } from "../../web/src/views/completion/reviewStatus.ts";

test("displays the recorded submission status in the review queue", () => {
  const pending: Attempt = {
    id: "submission",
    taskId: "task",
    submitter: "resident",
    photo: { url: "/api/photos/submission", alt: "Submitted photo" },
    submittedAt: new Date(0),
  };

  expect(statusOf(undefined)).toBe("unsubmitted");
  expect(statusOf(pending)).toBe("pending");
  expect(statusOf({ ...pending, review: { decision: "rejected", feedback: "Include the dish rack.", reviewedAt: new Date(1) } })).toBe("rejected");
  expect(statusOf({ ...pending, review: { decision: "approved", feedback: "", reviewedAt: new Date(1) } })).toBe("approved");
});
