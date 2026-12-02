export type Photo = { url: string; alt: string };
export type Decision = "approved" | "rejected";
export type ReviewStatus = "pending" | Decision;

export type Chore = {
  title: string;
  resident: string;
  initials: string;
  criteria: string;
};

export type Attempt = {
  id: string;
  taskId: string;
  photo: Photo;
  submittedAt: Date;
  review?: { decision: Decision; feedback: string; reviewedAt: Date };
};
