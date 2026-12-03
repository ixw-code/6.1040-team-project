# TaskScheduling

## Purpose
Let people create and manually assign instances of work and track their completion by person and time. 

Let people also be automatically assigned for work such that everyone does an equal amount of effort, only at times they are available, and with their preferences respected where possible.

*Prevents*: people are unsure of task responsibilities and assigned work gets forgotten or mistaken for completed work; manual changes get disregarded; people are scheduled for times they are unavailable; work is distributed unfairly with regards to effort. 

## Principle
Allie, Caleb, and Millie join a household's schedule. Allie is available Monday through Thursday, Caleb on weekdays, and Millie only on weekends. Allie prefers to clean the sink and Caleb wants to avoid cleaning the bathroom.

The week's jobs are added: Monday's sink (weight 1), Tuesday's bathroom (weight 3), and Saturday's trash (weight 1). Auto-scheduling puts Allie on Monday's sink because she is available and prefers it. Allie also gets Tuesday's bathroom because Caleb avoids it and Millie is unavailable. Millie gets Saturday's trash because she is the only one available. Next week, Caleb has done the least, so he gets the bathroom even though he would rather avoid it.

The planner moves Tuesday's bathroom from Allie to Caleb. The planner checks availability before a manual assignment. Auto-scheduling once more only fills empty jobs, so Caleb keeps the bathroom.

Later, Millie removes her Saturday availability. TaskScheduling clears the automatic assignment for the trash. If Caleb is available on Saturday, the planner can assign him the trash task. When new residents are added to the household, the auto-scheduler will assign tasks for subsequent weeks accordingly.

The task scheduler records tasks and their status, whether a task is still pending or if it has been completed and by whom and when.

## Types 
```types
external Group
    The context where work is being scheduled, such as a household.

external Person
  A user who can be scheduled for a task.

external Item
  A reusable work definition that can be instantiated and scheduled.

external AvailabilityRule
  The identity of an availability rule.

external Category
  What sort of work a job is, such as kitchen or bathroom.

AvailabilityKind is AVAILABLE or UNAVAILABLE
  Whether an availability period is positive or blocks availability.

Recurrence is ONCE or WEEKLY
  Whether a rule creates one local-date occurrence or repeats each week.

TaskSeriesDeleteScope is FOLLOWING or ALL
  Whether a delete removes one selected occurrence and later occurrences, or every incomplete occurrence.

opaque LegacyAvailabilityWindowRows
  A bounded list of legacy availability periods.

opaque LegacyAvailabilityRuleRows
  A bounded list of legacy rule occurrences.

opaque LocalDate
  A calendar date in YYYY-MM-DD form, interpreted in the rule's timezone.

opaque LocalTime
  A wall-clock time in HH:mm form, interpreted in the rule's timezone.

opaque LocalTimeTemplate
  A local start time, end time, and end-day offset for a task interval.

opaque LocalDeadlineTemplate
  A local deadline time and day offset from the occurrence date.

opaque StringSet
  A set of stable local-date occurrence keys.

opaque AvailabilityExceptionSet
  A set of local-date removals and interval overrides for an availability rule.

opaque Interval
  A half-open time interval with a start DateTime and an end DateTime.

PreferenceLevel is PREFER or NEUTRAL or AVOID
  How a person feels about a reusable work item. A missing preference is NEUTRAL.

Source is AUTO or MANUAL
  Whether a job's assignment was set automatically or by hand.

Status is PENDING or OVERDUE or COMPLETED or COMPLETED_LATE
  Whether atask has been completed or not, in regards to its deadline.

CompletionState is INCOMPLETE or COMPLETED
  Whether the task has a recorded completion.

opaque PersonSet
  A set of rows, each with a person: Person.

opaque PreferenceSet
  A set of rows, each with person: Person, preferenceLevel: PreferenceLevel, and item: Item.

opaque TaskSet
  A set of rows, each with a task: Task.

opaque TaskScheduleRows
  A set of task timing and assignment rows used by the composition to validate manual assignment.

opaque GroupAvailabilityPeriodSet
  Availability periods for every person in one bounded group window.

opaque EligibleAssignmentSet
  A set of task and person pairs with the interval approved by the composition.

opaque AvailabilityCoverageSet
  A set of person and interval rows supplied by the composition.

opaque AvailabilityPeriodSet
  A set of legacy availability kinds and intervals for one bounded window.

opaque TaskSeriesSet
  A set of rows, each with a rule: TaskSeries.

opaque TaskSeriesOccurrence
  A task series definition and the intended local date of one occurrence.

opaque SeriesOccurrenceRef
  A task series ID and the intended local date of one occurrence.

opaque OptionalTaskSeriesOccurrence
  Either None or the task series definition and intended local date for an occurrence.

opaque ScheduledTaskSet
  A set of rows, each with task: Task and person: Person.

opaque ScheduleEntrySet
  A set of rows, each with task: Task and an optional assignee: Person.
```

## State 
```state
a set of Availabilities with
  a group Group
  a person Person
  an interval Interval

a set of Tasks with 
  a group Group
  an item Item
  a category Category
  a weight Number
  an optional deadline DateTime
  an optional interval Interval
  an optional assignee Person
  an optional source Source
  an optional completedBy Person
  an optional completedAt DateTime
  an optional series TaskSeries
  an optional occurrenceDate LocalDate

a set of LegacyAvailabilityRules with
  a rule AvailabilityRule
  a person Person
  a kind AvailabilityKind
  a recurrence Recurrence
  a firstDate LocalDate
  an optional throughDate LocalDate
  a startTime LocalTime
  an endTime LocalTime
  an endDayOffset Number
  a timeZone String
  an exceptions AvailabilityExceptionSet

Rule: AvailabilityTracking owns new availability rules and exceptions
Rule: old availability records remain readable for compatibility until migrated

a set of TaskSeries with
  an item Item
  a category Category
  a weight Number
  a firstDate LocalDate
  a throughDate LocalDate
  a timeZone String
  an optional intervalTemplate LocalTimeTemplate
  an optional deadlineTemplate LocalDeadlineTemplate
  an optional defaultAssignee Person
  a skippedDates StringSet
  an active Flag

Rule: all stored timestamps are valid DateTime values
Rule: every interval must have start before end
Rule: a task with both a scheduled interval and a deadline must have its interval end no later than its deadline 
Rule: a task's weight is a positive float between 1-10, inclusive

Rule: a task has an assignee exactly when it has a source
Rule: a task with an assignee must have a scheduled interval
Rule: a task must have either a deadline or a scheduled interval
Rule: a person is 'available' for a task when their availability intervals in the group completely cover the task's scheduled interval 
Rule: all incomplete tasks with automatic assignments must have an assignee who is available for the scheduled interval
Rule: the composition supplies effective availability and checks it before assignment

Rule: a task must have completedBy set exactly when it has completedAt set
Rule: a task is completed when it has both completedBy and completedAt
Rule: an incomplete task is PENDING, or OVERDUE if the current time is past its end interval or deadline
Rule: a complete task is COMPLETED, or COMPLETED_LATE if its completedAt time is past its end interval or deadline

Rule: the composition checks chore and category ownership and household membership

Rule: a person's total assigned workload in a group is the sum of all weights of the tasks assigned to them in that group, zero if no tasks are assigned
Rule: each availability rule belongs to one person in one group
Rule: weekly availability dates retain their local weekday and wall-clock times across timezone offset changes
Rule: effective availability is the union of AVAILABLE intervals minus the union of UNAVAILABLE intervals
Rule: manual assignments remain assigned when effective availability changes; incomplete AUTO assignments without full effective coverage are cleared
Rule: a recurring task occurrence is uniquely identified by its task series and intended local date
Rule: generating occurrences does not overwrite an existing, completed, or manually modified task
Rule: removing a generated occurrence records its date as skipped so later generation does not recreate it
```

## Actions 
```actions
add(group: Group, item: Item, category: Category, weight: Number, deadline?: DateTime, interval?: Interval): returns (task: Task)
  where weight is nonfinite or outside [1, 10]
  then
    refuses TASK_WEIGHT_INVALID "Task weight must be between 1 and 10."
  where any of the following holds: neither deadline nor interval is given; a supplied timestamp is invalid; interval is given and its start is not before its end; interval and deadline are given and interval ends after deadline
  then
    refuses TASK_INTERVAL_INVALID "Provide a deadline or a valid interval that ends by the deadline when both are given."
  where either deadline or interval are given and valid
  then
    create a new task with group, item, category, weight,
      deadline, interval, no assignee, no source,
      no completedBy, and no completedAt
    returns task

remove(task: Task): returns (task : Task)
  where task doesn't exist
  then
    refuses TASK_NOT_FOUND "There is no such task on the schedule."
  where task is already completed
  then
    refuses TASK_STATUS_CONFLICT "A completed task cannot be removed."
  where task exists and is incomplete
  then
    remove task
    returns task

updateDeadline(task: Task, deadline?: DateTime): returns (task: Task)
  where task doesn't exist
  then
    refuses TASK_NOT_FOUND "There is no such task on the schedule."
  where task is already completed
  then
    refuses TASK_STATUS_CONFLICT "A completed task's deadline cannot be changed."
  where any of the following holds: deadline is invalid; deadline is None and task interval is None; deadline is given and task has an interval whose end is after deadline
  then
    refuses TASK_INTERVAL_INVALID "A task needs a deadline or an interval, and the deadline cannot precede the interval end."
  where the requested deadline passes the preceding checks
  then
    update task's deadline
    returns task

updateInterval(task: Task, interval?: Interval, availability?: AvailabilityCoverageSet): returns (task: Task)
  where supplied availability does not cover the proposed interval for the current manual assignee
  then
    refuses PERSON_NOT_AVAILABLE "The current assignee is not available for the new interval."
  where task doesn't exist
  then
    refuses TASK_NOT_FOUND "There is no such task on the schedule."
  where task is already completed 
  then
    refuses TASK_STATUS_CONFLICT "A completed task cannot be rescheduled."
  where any of the following holds: interval is given and a timestamp is invalid or start is not before its end; interval is given and task deadline is before interval's end; interval is None and task deadline is None
  then
    refuses TASK_INTERVAL_INVALID "Provide a valid interval that ends by the deadline, or keep a deadline when clearing the interval."
  where interval is None and task has a deadline
  then
    clear task assignee, interval, and source to None
    returns task
  where interval is valid
  then
    update task interval
    if the assignment source is AUTO and the current assignee is unavailable for the new interval, then clears task's assignee and source to None
    returns task

addAvailability(group: Group, person: Person, start: DateTime, end: DateTime): returns (availability: Availability)
  where start or end is invalid or start is not before end
  then
    refuses TASK_INTERVAL_INVALID "Availability interval must end after it starts."
  where interval is valid
  then
    add a new availability with the group, person, and interval [start, end)
    returns availability

addAvailabilityRule(group: Group, person: Person, kind: AvailabilityKind, recurrence: Recurrence, firstDate: LocalDate, throughDate?: LocalDate, startTime: LocalTime, endTime: LocalTime, endDayOffset: Number, timeZone: String): returns (rule: AvailabilityRule, freed: TaskSet)
  where local dates, recurrence bounds, timezone, or interval are invalid
  then
    refuses TASK_INTERVAL_INVALID "Availability rule fields are invalid."
  where the rule is valid
  then
    create the rule with no exceptions
    clear incomplete AUTO assignments that are no longer covered
    returns rule, freed

updateAvailabilityRule(group: Group, rule: AvailabilityRule, person: Person, kind: AvailabilityKind, recurrence: Recurrence, firstDate: LocalDate, throughDate?: LocalDate, startTime: LocalTime, endTime: LocalTime, endDayOffset: Number, timeZone: String): returns (rule: AvailabilityRule, freed: TaskSet)
  where the rule does not belong to the person and group
  then
    refuses AVAILABILITY_NOT_FOUND "There is no such availability rule."
  where rule fields are invalid
  then
    refuses TASK_INTERVAL_INVALID "Availability rule fields are invalid."
  where the rule belongs to the person and group and is valid
  then
    update its series definition and clear incomplete AUTO assignments that are no longer covered
    returns rule, freed

removeAvailabilityRule(group: Group, rule: AvailabilityRule, person: Person): returns (rule: AvailabilityRule, freed: TaskSet)
  where rule does not belong to the person and group
  then
    refuses AVAILABILITY_NOT_FOUND "There is no such availability rule."
  where rule belongs to the person and group
  then
    remove the rule and clear incomplete AUTO assignments that are no longer covered
    returns rule, freed

setAvailabilityException(group: Group, rule: AvailabilityRule, person: Person, date: LocalDate, removed?: Flag, kind?: AvailabilityKind, startTime?: LocalTime, endTime?: LocalTime, endDayOffset?: Number): returns (rule: AvailabilityRule, date: LocalDate, freed: TaskSet)
  where rule does not contain the requested local date
  then
    refuses AVAILABILITY_NOT_FOUND "There is no such availability occurrence."
  where the override has invalid local times
  then
    refuses TASK_INTERVAL_INVALID "Availability exception fields are invalid."
  where the occurrence belongs to the rule
  then
    add, replace, or clear the occurrence override and clear incomplete AUTO assignments that are no longer covered
    returns rule, date, freed

removeAvailability(availability: Availability): returns (freed: TaskSet)
  where availability doesn't exist
  then
    refuses AVAILABILITY_NOT_FOUND "There is no such availability."
  where availability exists
  then
    remove availability
    clear person and source from every incomplete task in group with source AUTO that was assigned to person and that they are no longer available for
    returns freed

removePerson(group: Group, person: Person): returns (freed: TaskSet)
  where true
  then
    remove all dated availabilities and recurring availability rules for person in group
    clear assignee and source from tasks not already completed and previously assigned to person in group
    if person has no availability or incomplete assignments in group, no changes are made
    returns freed

createTaskSeries(group: Group, item: Item, category: Category, weight: Number, firstDate: LocalDate, throughDate: LocalDate, timeZone: String, interval?: LocalTimeTemplate, deadline?: LocalDeadlineTemplate, defaultAssignee?: Person): returns (rule: TaskSeries, task: Task)
  where the dates, timezone, task template, weight, or timing relationship are invalid
  then
    refuses TASK_INTERVAL_INVALID "Task series fields are invalid."
  where the rule is valid
  then
    create the active rule and its first dated task atomically
    returns rule, task

updateTaskSeries(group: Group, rule: TaskSeries, item: Item, category: Category, weight: Number, firstDate: LocalDate, throughDate: LocalDate, timeZone: String, interval?: LocalTimeTemplate, deadline?: LocalDeadlineTemplate, defaultAssignee?: Person): returns (rule: TaskSeries)
  where the rule does not exist in the group or the new template is invalid
  then
    refuses TASK_INTERVAL_INVALID "Task series fields are invalid."
  where the rule and template are valid
  then
    update the template and every incomplete generated occurrence in the new date range
    remap incomplete occurrence dates when the first local date changes
    remove incomplete occurrences that fall after the new end date
    preserve completed occurrences and existing assignments when an interval remains
    returns rule

deleteTaskSeriesOccurrences(group: Group, rule: TaskSeries, scope: TaskSeriesDeleteScope, date?: LocalDate): returns (deleted: TaskSet)
  where the rule does not exist or FOLLOWING has an invalid occurrence date
  then
    refuses TASK_NOT_FOUND "There is no such task occurrence series."
  where scope is ALL
  then
    deactivate the series and remove its incomplete generated tasks
    preserve completed tasks
    returns deleted
  where scope is FOLLOWING and date is a valid occurrence date
  then
    remove incomplete generated tasks on or after date
    shorten the active series to the prior occurrence, or deactivate it when date is the first occurrence
    preserve completed tasks
    returns deleted

deactivateTaskSeriesForItem(group: Group, item: Item): returns (deactivated: TaskSeriesSet)
  where active rules use the item
  then
    deactivate those rules and preserve existing tasks
    returns deactivated
  where no active rule uses the item
  then
    returns deactivated

removeTaskSeries(group: Group, rule: TaskSeries): returns (rule: TaskSeries)
  where the rule does not exist in the group
  then
    refuses TASK_NOT_FOUND "There is no such task series."
  where the rule exists
  then
    deactivate it and preserve all generated tasks
    returns rule

skipTaskOccurrence(group: Group, rule: TaskSeries, date: LocalDate): returns (rule: TaskSeries, date: LocalDate)
  where the rule or occurrence date does not exist, or the generated task is completed
  then
    refuses TASK_STATUS_CONFLICT "This occurrence cannot be skipped."
  where an incomplete occurrence exists or has not yet been generated
  then
    remove the incomplete generated task when present and persist the skipped date
    returns rule, date

generateTaskOccurrences(group: Group, from: DateTime, until: DateTime): returns (created: TaskSet, existing: TaskSet, skipped: StringSet)
  where the date window is invalid
  then
    refuses SCHEDULE_WINDOW_INVALID "The period must end after it starts."
  where the date window is valid
  then
    generate missing active-series occurrences within the bounded local date window
    identify each occurrence by series and local date in the same atomic group-state update
    do not replace an existing occurrence and return created, existing, and skipped identifiers
    returns created, existing, skipped

recheckAutoAssignments(group: Group, person: Person, from: DateTime, until: DateTime, availability: AvailabilityCoverageSet): returns (freed: TaskSet)
  where an incomplete automatic assignment for person is fully within the supplied window and lacks coverage
  then
    clear each such assignment
    returns freed
  where no eligible assignment lacks coverage
  then
    make no changes
    returns freed

autoSchedule(group: Group, from: DateTime, until: DateTime, people: PersonSet, preferences: PreferenceSet, onlyUnassigned: Flag, availability?: AvailabilityCoverageSet): returns ( scheduled: ScheduledTaskSet, unassigned: TaskSet)
  where from or until is invalid or from is not before until
  then
    refuses SCHEDULE_WINDOW_INVALID "The period must end after it starts."
  where a preference has an invalid level, references a person not in people, or conflicts with another level for the same person and item
  then
    refuses PREFERENCES_INVALID "The supplied preferences are invalid."
  where [from, until) is a valid interval
  then
    if onlyUnassigned is false
      clear assignee and source from every incomplete task in group
      whose scheduled interval starts in [from, until) and whose source is AUTO
    for each incomplete task in group whose interval start is in [from, until) in order of start, breaking equal starts by task identity:
      if task source is MANUAL or (onlyUnassigned is true and task has an assignee)
        skip rescheduling for this task 
      otherwise
      among people from the supplied set whose supplied effective availability covers the job, choose the one with the lowest
        cost = their total + the job's weight × (0.5 if prefer, 1 if neutral, 2 if avoid), using the job's item,
        breaking remaining ties at random
      if someone was chosen, set the job's assignee to them and its source to AUTO, and include the task's weight in their workload before considering the next task
      otherwise leave the task unassigned
    include only considered tasks in the results, in the order considered
    returns scheduled, unassigned

setSchedule(group: Group, entries: ScheduleEntrySet, eligible?: EligibleAssignmentSet): returns (entries: ScheduleEntrySet)
  where some entry's task doesn't exist in group
  then
    refuses TASK_NOT_FOUND "One of these tasks is not on this schedule."
  where some entry's task is already completed
  then
    refuses TASK_STATUS_CONFLICT "A completed task cannot be reassigned."
  where some entry's task doesn't have a scheduled interval
  then
    refuses TASK_INTERVAL_INVALID "Task must have a scheduled interval before assignment."
  where entries specify different assignees for the same task, including assignment versus unassignment
  then
    refuses SCHEDULE_ENTRIES_INVALID "A task cannot have conflicting assignments in one batch."
  where eligible is supplied and a requested assignee is not approved for the task
  then
    refuses PERSON_NOT_AVAILABLE "An assignee is not available for this task."
  where the batch passes all preceding checks
  then
    for every entry:
      if an assignee is given
        set the task's assignee to the entry's assignee and set source to MANUAL,
      otherwise
        clear both task's assignee and source
    returns entries

reset(group: Group, from: DateTime, until: DateTime) : returns (cleared: TaskSet)
  where from or until is invalid or from is not before until
  then
    refuses SCHEDULE_WINDOW_INVALID "The period must end after it starts."
  where from is before until
  then
    clear assignee and source from every incomplete task in group whose scheduled interval starts in [from, until) and whose source is AUTO
    returns cleared

complete(task: Task, completedBy: Person, completedAt: DateTime): returns (task: Task, completedBy: Person, completedAt: DateTime) 
  where task doesn't exist
  then 
    refuses TASK_NOT_FOUND "This task doesn't exist in the schedule."
  where task is already completed
  then 
    refuses TASK_STATUS_CONFLICT "Task has already been completed."
  where completedAt is invalid
  then
    refuses COMPLETION_TIME_INVALID "Provide a valid completion time."
  where task is not completed and completedAt is valid
  then
    set the task's completedBy and completedAt
    returns task, completedBy, completedAt

uncomplete(task: Task): returns (task: Task, lastCompletedBy: Person, lastCompletedAt: DateTime)
  where task does not exist
  then
    refuses TASK_NOT_FOUND "This task doesn't exist in the schedule."
  where task is not completed
  then
    refuses TASK_STATUS_CONFLICT "This task is not completed."
  where task is completed
  then
    record the previous completedBy and completedAt
    clear completedBy and completedAt
    if the previous assignee is no longer available for the task, clear assignee and source
    returns task, lastCompletedBy, lastCompletedAt
```

## Queries
```queries
_get(task: Task) : optional (group: Group, item: Item, category: Category, weight: Number, deadline?: DateTime, interval?: Interval, assignee?: Person, source?: Source, completedBy?: Person, completedAt?: DateTime, series?: SeriesOccurrenceRef)
  Returns task details if task exists, or no rows otherwise.

_completionContext(task: Task) : optional (group: Group, item: Item, assignee?: Person, dueAt: DateTime, completion: CompletionState)
  Returns the task group, item, optional assignee, due time, and completion state from one read, or no row for an unknown task. The due time is the deadline if present, otherwise the scheduled interval end.

_status(task: Task, asOf: DateTime) : optional (status: Status)
  Returns the task status, or no row for an unknown task. The cutoff is the interval end when present, otherwise the deadline. Incomplete tasks are overdue only when asOf is after the cutoff. Completed tasks are late only when completed after the cutoff.

_incomplete(task: Task) : optional (group: Group)
  Returns the owning group for an incomplete task. Returns no row for missing or completed tasks.

_tasks(group: Group) : many (task: Task, item: Item, category: Category, weight: Number, deadline?: DateTime, start?: DateTime, end?: DateTime, assignee?: Person, source?: Source, completedBy?: Person, completedAt?: DateTime, series?: SeriesOccurrenceRef)
  Returns all tasks belonging to a group, ordered by interval start when present, otherwise by deadline, with ties broken by task identity. Returns no rows when none match.

_schedule(group: Group, from: DateTime, until: DateTime) : many (task: Task, item: Item, category: Category, weight: Number, deadline?: DateTime, start?: DateTime, end?: DateTime, assignee?: Person, source?: Source, completedBy?: Person, completedAt?: DateTime, series?: SeriesOccurrenceRef, seriesDetails: OptionalTaskSeriesOccurrence)
  Returns all tasks in group with their scheduled interval start or their deadline in [from, until), ordered as in _tasks. Returns no rows when none match.

_pending(group: Group, asOf: DateTime) : many (task: Task, item: Item, assignee?: Person, interval?: Interval, deadline?: DateTime, status: Status)
  Returns all incomplete tasks with interval starts or deadlines after asOf, along with a PENDING or OVERDUE status by comparing the current time to the interval end when present, otherwise to the deadline. Orders rows as in _tasks and returns no rows when none match.

_completed(group: Group, asOf: DateTime) : many (task: Task, item: Item, completedBy: Person, completedAt: DateTime, status: Status)
  Returns all completed tasks with interval starts or deadlines after asOf, along with a COMPLETED or COMPLETED_LATE status by comparing completedAt to the interval end when present, otherwise to the deadline. Orders rows as in _tasks and returns no rows when none match.

_completedByPerson(group: Group, person: Person) : many (task: Task, completedAt: DateTime, status: Status)
  Returns tasks completed by person in the group, along with their COMPLETED or COMPLETED_LATE status, ordered by completion time then task identity. Returns no rows when none match.

_completedInInterval(group: Group, from: DateTime, until: DateTime) : many (task: Task, completedBy: Person, completedAt: DateTime, status: Status)
  Returns tasks completed during [from, until), along with their completion status, ordered by completion time then task identity. Returns no rows when none match.

_availability(group: Group, person: Person) : many (availability: Availability, interval: Interval)
  Returns the person's availabilities, ordered by earliest start then availability identity. Returns no rows when none match.

_availabilityWindow(group: Group, person: Person, from: DateTime, until: DateTime) : many (availability: Availability, person: Person, kind: AvailabilityKind, interval: Interval, rule?: AvailabilityRule, occurrenceDate?: LocalDate)
  Returns legacy dated periods and generated rule occurrences that overlap the requested half-open UTC window. Rows are ordered by start time then identity. Returns no rows when none match.

_availabilityPeriods(group: Group, person: Person, from: DateTime, until: DateTime) : one (periods: AvailabilityPeriodSet)
  Returns old availability periods in a bounded window for composition compatibility. Returns an empty set when no periods match.

_availabilityRead(group: Group, person: Person, from: DateTime, until: DateTime) : one (availability: LegacyAvailabilityWindowRows, rules: LegacyAvailabilityRuleRows)
  Returns the availability rows and recurring rule occurrences in the requested window.

_assignmentTasks(group: Group) : one (tasks: TaskScheduleRows)
  Returns task rows for the group.

_availabilityPeriodsForGroup(group: Group, from: DateTime, until: DateTime) : one (periods: GroupAvailabilityPeriodSet)
  Returns legacy availability periods for a bounded group window.

_availabilityRules(group: Group, person: Person, from: DateTime, until: DateTime) : many (rule: AvailabilityRule, person: Person, kind: AvailabilityKind, recurrence: Recurrence, firstDate: LocalDate, throughDate?: LocalDate, startTime: LocalTime, endTime: LocalTime, endDayOffset: Number, timeZone: String, exceptions: AvailabilityExceptionSet, occurrenceDate: LocalDate, interval: Interval)
  Returns the person's active rule occurrences that overlap the bounded UTC window, with their persisted rule details. Rows are ordered by start time then rule identity. Returns no rows when none match.

_effectiveAvailability(group: Group, person: Person, from: DateTime, until: DateTime) : many (interval: Interval)
  Returns the person's effective availability after combining legacy rows and recurring rules, subtracting unavailable periods, and clipping to the bounded half-open window. Returns no rows when none match.

_taskSeries(group: Group) : many (rule: TaskSeries, item: Item, category: Category, weight: Number, firstDate: LocalDate, throughDate: LocalDate, timeZone: String, interval?: LocalTimeTemplate, deadline?: LocalDeadlineTemplate, defaultAssignee?: Person, skippedDates: StringSet, active: Flag)
  Returns task series in the group ordered by first date then rule identity. Returns no rows when none match.

_allTaskSeries() : many (group: Group, rule: TaskSeries, item: Item, category: Category, weight: Number, firstDate: LocalDate, throughDate: LocalDate, timeZone: String, interval?: LocalTimeTemplate, deadline?: LocalDeadlineTemplate, defaultAssignee?: Person, skippedDates: StringSet, active: Flag)
  Returns active task series across groups ordered by group then rule identity. Returns no rows when none match.

_isAvailable(task: Task, person: Person) : one (available: Flag)
  Returns whether the person's availability in the task's group covers the task's scheduled interval. Returns false for an unknown task or a task without a scheduled interval.

_hasAvailability(group: Group) : one (available: Flag)
  Returns whether any availability remains in the group, or false if the group has none.

_workload(group: Group, person: Person) : one (workload: Number)
  Returns the calculated total assigned workload of a person in the group, or zero when no tasks are assigned.
```

