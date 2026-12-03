# Concepts that make up *Shift Happens*

The overall design of *Shift Happens* is visualized in the below concept map, where concepts and compositions connect to *Shift Happens* in the center. The concept map predates ChorePreferring. The current responsibilities follow.

![Concept Map](../attachments/concept-map.png)

## Core features

`HouseholdManagement` coordinates household membership, oversight, and work categories through `HouseholdManaging`. `ChorePreferring` stores resident choices for individual reusable chores. Chores with no saved choice default to neutral.

`ChoreAssignments` connects reusable definitions in `ChoreCataloguing` to dated tasks in `TaskScheduling`. Categories organize the catalogue and remain in task snapshots for schedule display. `TaskScheduling` stores assignments and completion. `AvailabilityTracking` stores new rules and exceptions. TaskScheduling keeps legacy availability records. It balances workload by difficulty and uses preferences for each task’s reusable chore when it assigns work automatically.

`CompletionChecking` is the composition that primarily addresses the problem of **tedious chore verification**. Given a task and a photo, `PhotoChecking` is used to prompt the Overseer or agent to verify that the chore is in fact completed. (`Reasoning` is how that agent interacts with the `PhotoChecking` concept.)

Residents open an assigned task in My Tasks, read its completion criteria and photo instructions, and compare their photo with a baseline when one is available. CompletionChecking verifies that the resident is assigned to the task. PhotoChecking records the photo, criteria, and baseline with the attempt.

The household overseer reviews the submitted photo alongside the saved baseline. They can reject it with feedback so the resident can try again, or approve it. Approval marks the task complete in TaskScheduling and awards the submitting resident one point in Ranking. HouseholdManaging identifies the household’s overseer. AI-assisted review through `Reasoning` is planned.

After a chore is completed, the assigned user is given a point in `Ranking`. `Ranking` then allows *Shift Happens* to display a leaderboard based on all accumulated points by a user in a household.

References above to "the Overseer" are designated by `Roling`. `Roling` defines which users are Overseer(s) of the household versus standard residents, and which actions can be taken by these roles.

## Beta frontend workflow

The chore catalog stores reusable chore definitions and category labels. A dated task is a separate TaskScheduling record created from one of those chores. Overseers manage the catalog, create task instances, edit schedules, and assign residents. Residents use read-only chore details and a shared calendar; assigned residents use the existing completion workflow to submit evidence.

Availability supports one-time and bounded weekly rules. Red unavailability windows are subtracted from the union of available periods. The manual assignment endpoint requires full coverage of the scheduled interval. The automatic assignment API uses effective availability, chore-specific preferences, and existing workload balancing. A weekly task series creates ordinary dated task instances. A callable generator command fills a rolling window; the repository does not configure its production schedule.

Current limits: automatic assignment handles interval-based tasks only; deadline-only tasks remain unassigned by that operation. Series edits update incomplete occurrences and preserve completed tasks. Drag selection for task creation stays within one calendar day, while stored overnight tasks and recurring overnight templates remain supported. Other resident screens, including swaps, are not all migrated from mock data. AI review and recurrence deployment are not implemented.

## Bonus features

The orange boxes on the concept map represent second-priority features. If the other features are working, we will add:

`Trading` to handle the state of persistent swaps all within the application.

`Reminding` to notify users if the deadline for their chore is approaching and it is still incomplete.

`Rewarding` would include household-determined rewards, such as extra rank or a discount on utilities (for example), to users who complete a particular set of chores or a quantity of chores.

`Bounties`, which are like making a pact between users to do extra chores, combine either rewards from `Rewarding` with chore completion, or two users' chore completion together. For example, Alice can post a bounty saying, "I will wash all the dishes if someone will clear all the drying racks before I get home at 6pm." `BountyPosting` tracks the bounty's creation and progress, and `Rewarding` associates any additional rewards to it.

`Posting` is another bonus concept that would allow a Venmo-like feed for residents to view and react to each others' chores. This is meant to diminish the impersonal nature of a chore-tracking app over accountability via human interaction, and promote gratitude within the community.

# Potential issues

The biggest remaining issue we have is balancing chores of disparate effort, such as when one person may be assigned two chores and others are assigned only one. Depending on how much time the core features end up taking, the weights of a chore that represents how much effort it takes will be adjusted to vary by chore, and `Ranking` and `Scheduling` will consider this when updating and balancing, respectively.
