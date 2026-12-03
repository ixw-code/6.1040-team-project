# Chore Assignments

Chore Assignments turns a household's catalogued chores into dated tasks and assigns each task to a resident who is available for it. It spreads the work fairly by difficulty.

ChoreCataloguing stores reusable chores with their category, difficulty weight, requirements, and reference photos. TaskScheduling stores each dated task, its deadline and optional scheduled interval, assignee, and completion information; it also owns the automatic assignment algorithm. AvailabilityTracking stores recurring availability rules and exceptions. TaskScheduling retains dated availability records for compatibility. HouseholdManaging stores residents, the overseer, and categories. ChorePreferring stores choices by reusable chore.

## Joining and leaving the schedule

When a person becomes a resident of a household through `HouseholdManaging`, they are automatically eligible for automatic chore assignment. The household overseer is also a resident and is eligible for assignment. (Oversight currently handled by HouseholdManaging, while explicit eligibility policies and Roling concept is not yet supported).

When a resident leaves the household or the overseer removes them, they also leave the schedule and their availability and any assigned incomplete tasks need to be cleared. The [ResidentRemoved reaction](reaction:ChoreAssignments.ResidentRemoved) reacts to a successful `HouseholdManaging.removeResident` by invoking `TaskScheduling.removePerson`. The latter clears the resident availability and their incomplete assignments, and returns the freed tasks; completed tasks remain in history. Scheduling can be rerun by the overseer on the freed tasks, or for the next week's assignments. Overseers must transfer their oversight before leaving the household.

The reaction checks that the person is still absent from the household before clearing their schedule. If cleanup fails after the removal succeeds, the overseer can use the [RetryResidentCleanup endpoint](reaction:ChoreAssignments.RetryResidentCleanup) to retry. The retry also clears the former resident’s chore preferences. Repeating cleanup for a former resident is safe. Requests for a current resident are refused with `RESIDENT_STILL_PRESENT`.

```endpoints
ChoreAssignments.RetryResidentCleanup at /assignments/residents/cleanup
```

## Setting availability

A signed-in resident can add and remove one-time availability through the legacy endpoints. Residents can also create weekly AVAILABLE and UNAVAILABLE rules with [AddAvailabilityRule](reaction:ChoreAssignments.AddAvailabilityRule), update the full rule with [UpdateAvailabilityRule](reaction:ChoreAssignments.UpdateAvailabilityRule), remove it with [RemoveAvailabilityRule](reaction:ChoreAssignments.RemoveAvailabilityRule), and edit or remove one occurrence with [SetAvailabilityException](reaction:ChoreAssignments.SetAvailabilityException). These rule operations write to AvailabilityTracking. Overseers can read household availability and can edit rules for household residents; residents can edit only their own. The composition authorizes each write against the requested person and household. Rules store local wall-clock times and an IANA timezone. The backend expands rules only for a bounded read window. Existing dated availability rows and older TaskScheduling rules remain readable and are merged with tracked rule occurrences.

Effective availability is the union of positive windows minus all unavailable windows. The rule evaluation is independent of creation order. When tracked rules or occurrences change, the composition clears incomplete AUTO assignments that are no longer fully covered. MANUAL assignments and completed tasks remain unchanged. Automatic scheduling uses this same effective availability calculation. Manual assignment requires full availability coverage. Availability coverage is checked by the composition and supplied to TaskScheduling; concepts do not query one another.

The [can-edit-availability view](view:ChoreAssignments.CanEditAvailability) allows an overseer to edit any current resident's availability and allows residents to edit their own. Removal matches the supplied availability identity against the target resident's availability in that household. The [GetEffectiveAvailability endpoint](reaction:ChoreAssignments.GetEffectiveAvailability) returns merged, clipped positive intervals after unavailable periods are subtracted. Unauthorized requests are refused with `ACCESS_DENIED`; unauthenticated requests with `UNAUTHENTICATED`.

Residents without availability cannot be assigned automatically. The schedule page can warn residents and the overseer when availability is missing. (Through UI behavior, Notifying concept currently isn't supported).

The single-window operations remain available through [AddAvailability](reaction:ChoreAssignments.AddAvailability) and [RemoveAvailability](reaction:ChoreAssignments.RemoveAvailability). The bounded reads use [GetAvailability](reaction:ChoreAssignments.GetAvailability), [GetAvailabilityWindow](reaction:ChoreAssignments.GetAvailabilityWindow), and [GetTotal](reaction:ChoreAssignments.GetTotal).

```endpoints
ChoreAssignments.AddAvailability at /assignments/availability/add
ChoreAssignments.RemoveAvailability at /assignments/availability/remove
ChoreAssignments.AddAvailabilityRule at /assignments/availability/rules/add
ChoreAssignments.UpdateAvailabilityRule at /assignments/availability/rules/update
ChoreAssignments.RemoveAvailabilityRule at /assignments/availability/rules/remove
ChoreAssignments.SetAvailabilityException at /assignments/availability/occurrence
```

## Creating tasks from chores

Only the household overseer can create tasks for their household. The [CanManageSchedule view](view:ChoreAssignments.CanManageSchedule) checks their authorization. The [ValidHouseholdChore view](view:ChoreAssignments.ValidHouseholdChore) checks that the selected chore belongs to the household and its category is valid, using `ChoreCataloguing._get` and `HouseholdManaging`.

The [create-a-task endpoint](reaction:ChoreAssignments.CreateTask) coordinates the permission checks and invokes `TaskScheduling.add` with the chore's identity, category, difficulty weight, and at least one of a deadline and interval. The endpoint reads category and difficulty from the catalogue rather than accepting them in the request. Omission or null clears timing on the respective update endpoint, subject to the task's timing invariants. Later changes to the chore's weight or category in its definition in `ChoreCataloguing` do not change tasks already created. A resident's total reflects the weight each task had when it was created.

The overseer can also remove incomplete tasks through [RemoveTask](reaction:ChoreAssignments.RemoveTask), update deadlines through [UpdateDeadline](reaction:ChoreAssignments.UpdateDeadline), update scheduled intervals through [UpdateInterval](reaction:ChoreAssignments.UpdateInterval), or create a weekly task series through [CreateTaskSeries](reaction:ChoreAssignments.CreateTaskSeries). A series stores local timing templates and a finite date range. Creating a series creates its first occurrence. An external command generates later occurrences in a bounded rolling window. Each occurrence is recorded in the same TaskScheduling household state as the rule and task, so repeated or concurrent generation cannot create duplicate occurrences. [UpdateTaskSeries](reaction:ChoreAssignments.UpdateTaskSeries) updates incomplete generated occurrences and the template. It preserves completed tasks. [RemoveTaskSeries](reaction:ChoreAssignments.RemoveTaskSeries) deactivates future generation but keeps existing tasks. [SkipTaskOccurrence](reaction:ChoreAssignments.SkipTaskOccurrence) marks one local date as skipped. [DeleteTaskSeriesOccurrences](reaction:ChoreAssignments.DeleteTaskSeriesOccurrences) removes incomplete tasks from one occurrence forward or from the full series. Completed tasks remain on the schedule.

The [AssignmentIsModifiable view](view:ChoreAssignments.AssignmentIsModifiable) uses TaskScheduling._incomplete to check that a task belongs to the household and is incomplete before allowing modification. Task-series management is overseer-only and validates chore ownership and any default assignee through this composition.

Requests are refused with `TASK_WEIGHT_INVALID` for invalid weights, `TASK_INTERVAL_INVALID` for invalid timing, `NOT_FOUND` for nonexistent tasks, or `TASK_STATUS_CONFLICT` for modifications to completed tasks. Invalid chore references are refused with `NOT_FOUND`; unauthorized requests with `ACCESS_DENIED`, and unauthenticated requests with `UNAUTHENTICATED`.

```endpoints
ChoreAssignments.CreateTask at /assignments/tasks/create
ChoreAssignments.RemoveTask at /assignments/tasks/remove
ChoreAssignments.UpdateDeadline at /assignments/tasks/deadline
ChoreAssignments.UpdateInterval at /assignments/tasks/interval
ChoreAssignments.CreateTaskSeries at /assignments/tasks/series/add
ChoreAssignments.UpdateTaskSeries at /assignments/tasks/series/update
ChoreAssignments.RemoveTaskSeries at /assignments/tasks/series/remove
ChoreAssignments.SkipTaskOccurrence at /assignments/tasks/series/skip
ChoreAssignments.DeleteTaskSeriesOccurrences at /assignments/tasks/series/delete-occurrences
```

## Auto-scheduling

Every Sunday night, the coming week is auto-scheduled for each household, so no one has to remember to do it. Scheduling gives each unassigned task to an available resident. The [WeeklyAutoSchedule endpoint](reaction:ChoreAssignments.WeeklyAutoSchedule) is triggered by an external scheduler using a current overseer session. The external scheduler supplies the household and the UTC week boundaries and invokes `TaskScheduling.autoSchedule` with `onlyUnassigned = true`, preserving existing assignments.

The overseer can also auto-schedule a manually selected period on demand. The [CanManageSchedule view](view:ChoreAssignments.CanManageSchedule) verifies their permission. The [AutoSchedule endpoint](reaction:ChoreAssignments.AutoSchedule) invokes `TaskScheduling.autoSchedule` with the selected period and `onlyUnassigned` flag. The calendar action uses `onlyUnassigned = true`, so it preserves existing assignments. The scheduler considers interval tasks with effective availability, chore preferences, and workload. It excludes deadline-only tasks because they have no scheduled interval. Manual assignments and completed tasks always remain unchanged.

Both endpoints read eligible residents, current chore identifiers, and saved choices. The composition passes only choices for those residents and chores to TaskScheduling. TaskScheduling matches each choice by the task’s item. Missing choices use `NEUTRAL`. Tasks without eligible assignees remain unassigned and are returned to the overseer for manual scheduling. Requests are refused with `SCHEDULE_WINDOW_INVALID` for invalid periods or `PREFERENCES_INVALID` for inconsistent preference inputs. Unauthorized requests are refused with `ACCESS_DENIED`; unauthenticated requests with `UNAUTHENTICATED`.

The overseer can also reset a selected period without immediately reassigning tasks. The [Reset endpoint](reaction:ChoreAssignments.Reset) checks CanManageSchedule and invokes `TaskScheduling.reset`, clearing only automatic assignments on incomplete tasks while preserving manual assignments and completed tasks.

```endpoints
ChoreAssignments.AutoSchedule at /assignments/auto-schedule
ChoreAssignments.WeeklyAutoSchedule at /assignments/weekly
ChoreAssignments.Reset at /assignments/reset
```

## Manual scheduling

The overseer can manually assign, reassign, or unassign residents for incomplete tasks that are scheduled over an interval. They retrieve the current schedule through the [HouseholdSchedule former](former:ChoreAssignments.HouseholdSchedule), edit or clear any assignments and submit changes all at once through the [SetSchedule endpoint](reaction:ChoreAssignments.SetSchedule).

The [CanManageSchedule view](view:ChoreAssignments.CanManageSchedule) verifies their permission, while `HouseholdManaging._allResidents` checks the supplied assignees as a set. `EligibleAssignments` combines dated and tracked availability periods for each task interval. It passes only fully available task/person pairs to `TaskScheduling.setSchedule`, which rejects an assigned pair outside that set with `PERSON_NOT_AVAILABLE`. Omit the assignee to unassign a task. The concept validates the supplied eligibility set without querying AvailabilityTracking.

Requests for missing assignees are refused with `NOT_FOUND`. A missing or out-of-household task is refused by TaskScheduling with `TASK_NOT_FOUND`, which maps to HTTP 404. Other requests are refused with `TASK_STATUS_CONFLICT`, `TASK_INTERVAL_INVALID`, or `SCHEDULE_ENTRIES_INVALID`, as applicable. The entire batch is refused without partial changes. Unauthorized requests return `ACCESS_DENIED`; unauthenticated requests return `UNAUTHENTICATED`.

```endpoints
ChoreAssignments.SetSchedule at /assignments/set
```

## Swapping assignments

Residents swap assigned tasks one for one through the `TaskSwapping` composition (see `TaskSwapping.md`). `Trading` records each offer and its answer, and an accepted swap exchanges the two assignees in a single `TaskScheduling.setSchedule` batch after re-checking that both tasks are still held as offered and both residents are available.

## Reading the schedule

Signed-in residents see the whole household's schedule through the [GetSchedule endpoint](reaction:ChoreAssignments.GetSchedule). It uses a [HouseholdSchedule former](former:ChoreAssignments.HouseholdSchedule) combining `TaskScheduling._schedule` with chore details from `ChoreCataloguing` and category information from `HouseholdManaging`, returning each task's chore, deadline, scheduled interval, assignee, assignment source (`AUTO` or `MANUAL`), completion status, and recurring occurrence identity when present. The [ScheduleTaskDetails former](former:ChoreAssignments.ScheduleTaskDetails) preserves the task's category and weight snapshot and uses the [ChoreDetails former](former:ChoreAssignments.ChoreDetails) for current catalogue details. A missing catalogue entry or category name does not hide the task. A [CanReadSchedule view](view:ChoreAssignments.CanReadSchedule) verifies household membership. Requests from non-residents for another household's schedule return `ACCESS_DENIED`; unauthenticated requests return `UNAUTHENTICATED`.

Residents can also see their own tasks through the [MyTasks endpoint](reaction:ChoreAssignments.GetMyTasks). It uses a [MyTasks former](former:ChoreAssignments.MyTasks) to retrieve tasks assigned to or completed by the requesting resident. The [PersonalTaskMatches view](view:ChoreAssignments.PersonalTaskMatches) selects assigned tasks, completed tasks, or both using the optional mode. Queries use a supplied UTC window and return `SCHEDULE_WINDOW_INVALID` if the start is not before the end.

The overseer can view every resident's workload, availability, and chore preferences through the [GetHouseholdOverview endpoint](reaction:ChoreAssignments.GetHouseholdOverview). The [HouseholdOverview former](former:ChoreAssignments.HouseholdOverview) combines the resident list from `HouseholdManaging` with chore choices, workload, and availability. The [ResidentWorkload former](former:ChoreAssignments.ResidentWorkload), [PersonAvailability former](former:ChoreAssignments.PersonAvailability), and [ResidentPreferences former](former:HouseholdManagement.ResidentPreferences) supply these fields for each resident. The [CanManageSchedule view](view:ChoreAssignments.CanManageSchedule) verifies overseer authorization.

Residents can see their own availability and total workload. The overseer can read these for any current resident through the [CanReadHouseholdDetails view](view:ChoreAssignments.CanReadHouseholdDetails). The bounded availability-window endpoint returns compatible dated periods and expanded rule occurrences, with the rule identity and local occurrence date needed by the availability editor.

Requests are refused with `NOT_FOUND` when the household, task, or requested resident does not exist, `ACCESS_DENIED` when the requester lacks permission to access the information, or `UNAUTHENTICATED` when the requester is not signed in.

```endpoints
ChoreAssignments.GetSchedule at /assignments/schedule
ChoreAssignments.GetMyTasks at /assignments/mine
ChoreAssignments.GetTotal at /assignments/total
ChoreAssignments.GetAvailability at /assignments/availability
ChoreAssignments.GetAvailabilityWindow at /assignments/availability/window
ChoreAssignments.GetEffectiveAvailability at /assignments/availability/effective
ChoreAssignments.GetHouseholdOverview at /assignments/overview
```


The [AvailabilityAdded reaction](reaction:ChoreAssignments.AvailabilityAdded), [AvailabilityUpdated reaction](reaction:ChoreAssignments.AvailabilityUpdated), [AvailabilityRemoved reaction](reaction:ChoreAssignments.AvailabilityRemoved), and [AvailabilityExceptionChanged reaction](reaction:ChoreAssignments.AvailabilityExceptionChanged) recheck incomplete automatic assignments after tracked rule writes. The rule response confirms the rule write. The recheck runs as a separate reaction.

## Notes
### Assumptions
The composition assumes that all household residents, including the overseer, are eligible for assignment. HouseholdManaging owns membership and oversight. ChorePreferring owns preferences. AvailabilityTracking owns recurring rules and exceptions. TaskScheduling owns task assignments, completion state, the scheduling algorithm, and legacy availability records. The composition combines both availability sources and coordinates authorization, manual assignment checks, automatic scheduling, and AUTO-assignment rechecks after tracked rule writes. Authorization is checked by the composition using `Sessioning.use` on the existing session cookie. Signed-out requests use the shared `NOT_SIGNED_IN` refusal for the unauthenticated case. The HTTP policy maps it to 401 and preserves the standard HTTP categories for the other domain refusals.

One-time task and availability records continue to use UTC ISO timestamps and half-open intervals. Recurring rules use local date and wall-clock templates plus an IANA timezone, and expand to UTC intervals only within requested windows. Task recurrence is stored in TaskScheduling so rule definition, occurrence identity, and generated task are committed by the same Mongo compare-and-swap state update. Sync Engine does not provide cross-concept transactions; this design avoids needing one for occurrence generation.

```computations
autoAssignmentWindow(tasks: TaskRows, person: Person) : Window
  Returns the interval range for the person's incomplete automatic assignments.
intervalCheckWindow(interval?: Interval) : Window
  Returns the proposed interval range, or a fallback window when there is no valid interval.
optionalAssignee(person: String) : People
  Returns a list with the assignee, or an empty list for an unassigned series.
optionalLocalDate(value: String) : String
  Converts null to an absent recurrence end date.
assignmentDate(value: String) : DateTime
  Converts a validated UTC timestamp to a date, or maps null to an absent optional date.
assignmentInterval(value: IntervalInput) : Interval
  Converts the two validated UTC timestamps, or maps null to an absent optional interval.
assignmentPeople(entries: ScheduleEntries) : People
  Returns the distinct assignees supplied in the batch.
matchesPersonalTask(person: String, assignee?: String, completedBy?: String, mode: String) : TaskMatch
  Reports whether the resident matches the assignment or completion filter.
automaticCoverageWindow(from: DateTime, until: DateTime, tasks: TaskRows) : DateTime
  Extends the availability read through the last end of tasks that start inside the window.
assignmentWindow(entries: ScheduleEntries, tasks: TaskRows) : Window
  Finds the interval range for the tasks that receive assignees.
effectiveAvailability(legacyPeriods: AvailabilityPeriods, trackedPeriods: AvailabilityPeriods, from: DateTime, until: DateTime) : AvailabilityRows
  Combines positive periods and subtracts unavailable periods.
eligibleAssignmentRows(entries: ScheduleEntries, tasks: TaskRows, legacyPeriods: AvailabilityPeriods, trackedPeriods: AvailabilityPeriods, from: DateTime, until: DateTime) : EligibleRows
  Lists assignments with full coverage.
scheduleCoverage(people: ResidentRows, legacyPeriods: AvailabilityPeriods, trackedPeriods: AvailabilityPeriods, from: DateTime, until: DateTime) : AvailabilityRows
  Returns effective availability for each resident in the window.
combineAvailabilityWindow(legacyAvailability: AvailabilityRows, legacyRules: RuleRows, trackedRules: RuleRows) : AvailabilityWindow
  Returns legacy and tracked occurrences in the same response.
activeChorePreferences(people: ResidentRows, items: ItemSet, choices: ChoiceRows) : PreferenceSet
  Returns the saved choices for the supplied people and items.
```

Alpha supports join/leave, availability-setting, task creation, weekly and manual scheduling, and schedule reading. Beta also supports weekly availability rules and exceptions, weekly task series, and task swapping through `TaskSwapping`.

### Extensions
Beta will add the following:

Roles are limited to one overseer and residents handled by `HouseholdManaging`, while a future `Roling` concept may make access to features more granular or give multiple residents overseer-level permissions.

Task series generation creates task instances but does not assign them automatically. The callable generator command must be scheduled by the deployment environment; this repository does not configure a production timer. The rolling generator is idempotent within the household state document and reports created, existing, and skipped occurrence counts. It does not claim exactly-once behavior across unrelated concept actions.

In the future, a `Notifying` concept and/or a `Notifications` composition will react to the actions concerned in this `ChoreAssignments` composition to make the overall experience smoother.
