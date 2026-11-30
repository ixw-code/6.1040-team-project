export type Sample = "sink-submitted" | "sink-baseline" | "counter-submitted" | "counter-baseline";
export type Photo = { sample: Sample; alt: string } | { url: string; alt: string };
export type Decision = "approved" | "rejected";
export type ReviewStatus = "pending" | Decision;

export type Chore = {
  id: string;
  title: string;
  resident: string;
  initials: string;
  criteria: string;
  photoInstructions: string;
  baseline: Photo;
};

export type Attempt = {
  id: string;
  taskId: string;
  photo: Photo;
  submittedAt: Date;
  review?: { decision: Decision; feedback: string; reviewedAt: Date };
};
