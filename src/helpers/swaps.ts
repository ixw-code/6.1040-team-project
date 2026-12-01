/** The two schedule entries that exchange the assignees of an accepted swap. */
export function swapEntries({ offered, requested, proposer, recipient }: {
  offered: string; requested: string; proposer: string; recipient: string;
}): { task: string; assignee: string }[] {
  return [{ task: offered, assignee: recipient }, { task: requested, assignee: proposer }];
}
