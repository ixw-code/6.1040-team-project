<!-- Generated from the Shift Happens assembly. Do not edit. -->
<!-- Manifest producer: @mit-sdg/sync-engine@1.1.0; concept specification: sync-engine.concept-specification@1; renderer: @mit-sdg/sync-engine@1.1.0. -->

# Shift Happens — assembled read-back

_Assembled by sync-engine from registered concepts and composition. Edit the concept_
_specifications and composition source, then regenerate this file._

## Concepts

### Authenticating

Defined in [Authenticating](../design/concepts/Authenticating.md), line 1.

#### Actions

- `set(user: User, password: String) : returns (user: User)`
  - Refuses `INVALID_PASSWORD`: A password must have 8 to 128 characters.
  - Refuses `PASSWORD_SET`: This account already has a password.
- `authenticate(user: User, password: String) : returns (user: User)`
  - Refuses `INVALID_CREDENTIALS`: The username or password is incorrect.
- `remove(user: User) : returns (user: User)`

#### Queries

- `_acceptable(password: String) : one (acceptable: Flag)`

#### Instances

- `Authenticating` — instance of `Authenticating` — [Shift Happens Application Types](../design/types.md), line 54.
  - `User` is `Registering.User` — [Shift Happens Application Types](../design/types.md), line 55.

### AvailabilityTracking

Defined in [AvailabilityTracking](../design/concepts/AvailabilityTracking.md), line 1.

#### Actions

- `add(group: Group, person: Person, kind: AvailabilityKind, recurrence: Recurrence, firstDate: LocalDate, throughDate?: LocalDate, startTime: LocalTime, endTime: LocalTime, endDayOffset: Number, timeZone: String) : returns (rule: AvailabilityRule)`
  - Refuses `AVAILABILITY_RULE_INVALID`: Availability rule fields are invalid.
- `update(group: Group, person: Person, rule: AvailabilityRule, kind: AvailabilityKind, recurrence: Recurrence, firstDate: LocalDate, throughDate?: LocalDate, startTime: LocalTime, endTime: LocalTime, endDayOffset: Number, timeZone: String) : returns (rule: AvailabilityRule)`
  - Refuses `AVAILABILITY_NOT_FOUND`: There is no such availability rule.
  - Refuses `AVAILABILITY_RULE_INVALID`: Availability rule fields are invalid.
- `remove(group: Group, person: Person, rule: AvailabilityRule) : returns (rule: AvailabilityRule)`
  - Refuses `AVAILABILITY_NOT_FOUND`: There is no such availability rule.
- `setException(group: Group, person: Person, rule: AvailabilityRule, date: LocalDate, removed?: Flag, kind?: AvailabilityKind, startTime?: LocalTime, endTime?: LocalTime, endDayOffset?: Number) : returns (rule: AvailabilityRule, date: LocalDate)`
  - Refuses `AVAILABILITY_NOT_FOUND`: There is no such availability occurrence.
- `removePerson(group: Group, person: Person) : returns (person: Person, removed: Number)`

#### Queries

- `_rules(group: Group, person: Person) : many (rule: AvailabilityRule, person: Person, kind: AvailabilityKind, recurrence: Recurrence, firstDate: LocalDate, throughDate?: LocalDate, startTime: LocalTime, endTime: LocalTime, endDayOffset: Number, timeZone: String, exceptions: AvailabilityExceptionSet)`
- `_windowRows(group: Group, person: Person, from: DateTime, until: DateTime) : one (rows: AvailabilityWindow)`
- `_window(group: Group, person: Person, from: DateTime, until: DateTime) : many (availability: Availability, person: Person, rule: AvailabilityRule, occurrenceDate: LocalDate, kind: AvailabilityKind, recurrence: Recurrence, firstDate: LocalDate, throughDate?: LocalDate, startTime: LocalTime, endTime: LocalTime, endDayOffset: Number, timeZone: String, exceptions: AvailabilityExceptionSet, interval: Interval)`
- `_availabilityPeriods(group: Group, person: Person, from: DateTime, until: DateTime) : one (periods: AvailabilityPeriodSet)`
- `_availabilityPeriodsForGroup(group: Group, from: DateTime, until: DateTime) : one (periods: GroupAvailabilityPeriodSet)`
- `_effectiveAvailability(group: Group, person: Person, from: DateTime, until: DateTime) : many (interval: Interval)`
- `_isAvailable(group: Group, person: Person, interval: Interval) : one (available: Flag)`
- `_hasAvailability(group: Group) : one (available: Flag)`

#### Instances

- `AvailabilityTracking` — instance of `AvailabilityTracking` — [Shift Happens Application Types](../design/types.md), line 27.
  - `Group` is `HouseholdManaging.Household` — [Shift Happens Application Types](../design/types.md), line 28.
  - `Person` is `Registering.User` — [Shift Happens Application Types](../design/types.md), line 29.

### ChoreCataloguing

Defined in [ChoreCataloguing](../design/concepts/ChoreCataloguing.md), line 1.

#### Actions

- `create(group: Group, name: String, description: String, category: Category, difficulty: Number, requirements: RequirementSet, references: PhotoSet) : returns (chore: Chore)`
  - Refuses `CHORE_NAME_CONFLICT`: Chore with the same name already exists.
  - Refuses `CHORE_NAME_INVALID`: Chore name is invalid.
  - Refuses `CHORE_DIFFICULTY_INVALID`: Chore difficulty must be in the range [1, 10].
- `updateDifficulty(chore: Chore, group: Group, difficulty: Number) : returns (chore: Chore)`
  - Refuses `CHORE_DOESNT_EXIST`: This chore doesn't exist in the catalog.
  - Refuses `CHORE_DIFFICULTY_INVALID`: Chore difficulty must be in the range [1, 10].
- `updateDetails(chore: Chore, group: Group, newCategory: Category, newName: String, newDescription: String) : returns (chore: Chore)`
  - Refuses `CHORE_DOESNT_EXIST`: This chore doesn't exist in the catalog.
  - Refuses `CHORE_NAME_INVALID`: Chore name is invalid.
  - Refuses `CHORE_NAME_CONFLICT`: Chore with the same name already exists.
- `updateRequirements(chore: Chore, group: Group, requirements: RequirementSet) : returns (chore: Chore)`
  - Refuses `CHORE_DOESNT_EXIST`: This chore doesn't exist in the catalog.
- `updateReferencePhotos(chore: Chore, group: Group, references: PhotoSet) : returns (chore: Chore)`
  - Refuses `CHORE_DOESNT_EXIST`: This chore doesn't exist in the catalog.
- `remove(chore: Chore, group: Group) : returns (chore: Chore, group: Group)`
  - Refuses `CHORE_DOESNT_EXIST`: This chore doesn't exist in the catalog.

#### Queries

- `_get(chore: Chore) : optional (group: Group, name: String, category: Category, difficulty: Number, description: String, requirements: RequirementSet, references: PhotoSet)`
- `_chores(group: Group, sortByDifficulty: Flag) : many (chore: Chore, name: String, description: String, category: Category, difficulty: Number, requirements: RequirementSet, references: PhotoSet)`
- `_choresByCategory(group: Group, category: Category, sortByDifficulty: Flag) : many (chore: Chore, name: String, description: String, difficulty: Number, requirements: RequirementSet, references: PhotoSet)`
- `_owns(group: Group, chore: Chore) : one (owns: Flag)`
- `_items(group: Group) : one (items: ItemSet)`

#### Instances

- `ChoreCataloguing` — instance of `ChoreCataloguing` — [Shift Happens Application Types](../design/types.md), line 15.
  - `Category` is `HouseholdManaging.Category` — [Shift Happens Application Types](../design/types.md), line 17.
  - `Group` is `HouseholdManaging.Household` — [Shift Happens Application Types](../design/types.md), line 16.
  - `Photo` is `PhotoReference` — [Shift Happens Application Types](../design/types.md), line 18.

### ChorePreferring

Defined in [ChorePreferring](../design/concepts/ChorePreferring.md), line 1.

#### Actions

- `set(group: Group, person: Person, item: Item, preferenceLevel: PreferenceLevel) : returns (item: Item)`
  - Refuses `PREFERENCE_LEVEL_INVALID`: Preference level must be PREFER, NEUTRAL, or AVOID.
- `clear(group: Group, person: Person, item: Item) : returns (item: Item)`
- `clearPerson(group: Group, person: Person) : returns (group: Group, person: Person)`
- `clearItem(group: Group, item: Item) : returns (group: Group, item: Item)`
- `clearGroup(group: Group) : returns (group: Group)`

#### Queries

- `_get(group: Group, person: Person, item: Item) : one (preferenceLevel: PreferenceLevel)`
- `_preferences(group: Group) : many (person: Person, item: Item, preferenceLevel: PreferenceLevel)`
- `_savedChoices(group: Group) : one (choices: ChoiceRows)`

#### Instances

- `ChorePreferring` — instance of `ChorePreferring` — [Shift Happens Application Types](../design/types.md), line 31.
  - `Group` is `HouseholdManaging.Household` — [Shift Happens Application Types](../design/types.md), line 32.
  - `Item` is `ChoreCataloguing.Chore` — [Shift Happens Application Types](../design/types.md), line 34.
  - `Person` is `Registering.User` — [Shift Happens Application Types](../design/types.md), line 33.

### HouseholdManaging

Defined in [HouseholdManaging](../design/concepts/HouseholdManaging.md), line 1.

#### Actions

- `create(name: String, overseer: Person) : returns (household: Household)`
  - Refuses `HOUSEHOLD_NAME_INVALID`: Household name cannot be empty.
- `rename(household: Household, name: String) : returns (household: Household)`
  - Refuses `HOUSEHOLD_NOT_FOUND`: This household does not exist.
  - Refuses `HOUSEHOLD_NAME_INVALID`: Household name is invalid.
- `addResident(household: Household, person: Person) : returns (residency: Residency)`
  - Refuses `HOUSEHOLD_NOT_FOUND`: This household does not exist.
  - Refuses `HOUSEHOLD_RESIDENT_CONFLICT`: This person is already a resident.
- `removeResident(household: Household, person: Person) : returns (residency: Residency, household: Household, person: Person)`
  - Refuses `HOUSEHOLD_NOT_FOUND`: This household does not exist.
  - Refuses `HOUSEHOLD_RESIDENT_NOT_FOUND`: This person does not belong to the household.
  - Refuses `HOUSEHOLD_OVERSEER_CONFLICT`: Household oversight must be transferred before removal.
- `setOverseer(household: Household, person: Person) : returns (household: Household)`
  - Refuses `HOUSEHOLD_NOT_FOUND`: This household does not exist.
  - Refuses `HOUSEHOLD_RESIDENT_NOT_FOUND`: The overseer must belong to the household.
- `addCategory(household: Household, name: String) : returns (category: Category)`
  - Refuses `HOUSEHOLD_NOT_FOUND`: This household does not exist.
  - Refuses `CATEGORY_NAME_INVALID`: Category name is invalid.
  - Refuses `CATEGORY_NAME_CONFLICT`: A category with this name already exists.
- `renameCategory(household: Household, category: Category, name: String) : returns (category: Category)`
  - Refuses `HOUSEHOLD_NOT_FOUND`: This household does not exist.
  - Refuses `CATEGORY_NOT_FOUND`: This category does not belong to the household.
  - Refuses `CATEGORY_NAME_INVALID`: Category name cannot be empty.
  - Refuses `CATEGORY_NAME_CONFLICT`: A category with this name already exists.
- `removeCategory(household: Household, category: Category) : returns (category: Category)`
  - Refuses `HOUSEHOLD_NOT_FOUND`: This household does not exist.
  - Refuses `CATEGORY_NOT_FOUND`: This category does not belong to the household.
- `remove(household: Household) : returns (household: Household)`
  - Refuses `HOUSEHOLD_NOT_FOUND`: This household does not exist.

#### Queries

- `_household(household: Household) : optional (name: String, overseer: Person)`
- `_householdsByPerson(person: Person) : many (household: Household, name: String, overseer: Person, categories: CategorySet)`
- `_categories(household: Household) : many (category: Category, name: String)`
- `_residents(household: Household) : many (person: Person)`
- `_eligiblePeople(household: Household) : one (people: ResidentRows)`
- `_isResident(household: Household, person: Person) : one (resident: Flag)`
- `_allResidents(household: Household, people: PersonSet) : one (all: Flag)`

#### Instances

- `HouseholdManaging` — instance of `HouseholdManaging` — [Shift Happens Application Types](../design/types.md), line 12.
  - `Person` is `Registering.User` — [Shift Happens Application Types](../design/types.md), line 13.

### PhotoChecking

Defined in [PhotoChecking](../design/concepts/PhotoChecking.md), line 1.

#### Actions

- `submit(person: Person, subject: Subject, photo: Photo, criteria: String, baseline: Photo, method: ReviewMethod) : returns (submission: Submission)`
  - Refuses `ALREADY_PENDING`: This subject already has a pending submission.
  - Refuses `ALREADY_APPROVED`: This subject already has an approved submission.
- `approve(submission: Submission, reviewer: Reviewer, method: ReviewMethod, feedback: String) : returns (submission: Submission, subject: Subject, person: Person)`
  - Refuses `NOT_FOUND`: This submission does not exist.
  - Refuses `ALREADY_REVIEWED`: This submission already has a final decision.
  - Refuses `WRONG_REVIEW_METHOD`: This submission is awaiting a different review method.
- `reject(submission: Submission, reviewer: Reviewer, reason: String) : returns (submission: Submission, subject: Subject, person: Person)`
  - Refuses `NOT_FOUND`: This submission does not exist.
  - Refuses `ALREADY_REVIEWED`: This submission already has a final decision.
  - Refuses `MANUAL_REVIEW_REQUIRED`: This submission must move to manual review before rejection.
  - Refuses `MISSING_REASON`: Explain why the submission was rejected.
- `sendToOverseer(submission: Submission) : returns (submission: Submission)`
  - Refuses `NOT_FOUND`: This submission does not exist.
  - Refuses `ALREADY_REVIEWED`: This submission already has a final decision.

#### Queries

- `_ownedUpload(photo: Photo, person: Person) : optional (photo: Photo)`
- `_current(subject: Subject) : optional (submission: Submission)`
- `_submission(submission: Submission) : optional (person: Person, subject: Subject, photo: Photo, criteria: String, baseline: Photo, selectedMethod: ReviewMethod, reviewMethod: ReviewMethod, status: Status, submittedAt: DateTime, reviewer?: Reviewer, reviewedAt?: DateTime, feedback: String)`
- `_history(subject: Subject) : many (submission: Submission, status: Status, submittedAt: DateTime, reviewedAt?: DateTime, feedback: String)`
- `_pending(method: ReviewMethod) : many (submission: Submission, subject: Subject, person: Person, submittedAt: DateTime)`

#### Instances

- `PhotoChecking` — instance of `PhotoChecking` — [Shift Happens Application Types](../design/types.md), line 46.
  - `Person` is `Registering.User` — [Shift Happens Application Types](../design/types.md), line 47.
  - `Photo` is `PhotoReference` — [Shift Happens Application Types](../design/types.md), line 49.
  - `Reviewer` is `ReviewerIdentity` — [Shift Happens Application Types](../design/types.md), line 50.
  - `Subject` is `TaskScheduling.Task` — [Shift Happens Application Types](../design/types.md), line 48.

### Ranking

Defined in [Ranking](../design/concepts/Ranking.md), line 1.

#### Actions

- `credit(group: Group, person: Person, contribution: Contribution) : returns (group: Group, contribution: Contribution)`

#### Queries

- `_score(group: Group, person: Person) : one (score: Number)`
- `_ranking(group: Group) : many (person: Person, score: Number, rank: Number)`

#### Instances

- `Ranking` — instance of `Ranking` — [Shift Happens Application Types](../design/types.md), line 41.
  - `Contribution` is `TaskScheduling.Task` — [Shift Happens Application Types](../design/types.md), line 44.
  - `Group` is `HouseholdManaging.Household` — [Shift Happens Application Types](../design/types.md), line 42.
  - `Person` is `Registering.User` — [Shift Happens Application Types](../design/types.md), line 43.

### Registering

Defined in [Registering](../design/concepts/Registering.md), line 1.

#### Actions

- `register(username: String) : returns (user: User)`
  - Refuses `INVALID_USERNAME`: A username must have 3 to 32 letters, digits, underscores, or hyphens.
  - Refuses `USERNAME_TAKEN`: That username is taken.
- `remove(user: User) : returns (user: User)`

#### Queries

- `_byUsername(username: String) : optional (user: User)`
- `_username(user: User) : optional (username: String)`

#### Instances

- `Registering` — instance of `Registering` — [Shift Happens Application Types](../design/types.md), line 52.

### Sessioning

Defined in [Sessioning](../design/concepts/Sessioning.md), line 1.

#### Actions

- `start(subject: Subject) : returns (session: Session, expiresAt: DateTime)`
- `use(session: Session) : returns (subject: Subject)`
  - Refuses `NOT_SIGNED_IN`: Your session has ended. Sign in again.
- `end(session: Session) : returns (session: Session)`
  - Refuses `NOT_SIGNED_IN`: Your session has ended. Sign in again.
- `endAll(subject: Subject) : returns (subject: Subject)`

#### Instances

- `Sessioning` — instance of `Sessioning` — [Shift Happens Application Types](../design/types.md), line 57.
  - `Subject` is `Registering.User` — [Shift Happens Application Types](../design/types.md), line 58.

### TaskScheduling

Defined in [TaskScheduling](../design/concepts/TaskScheduling.md), line 1.

#### Actions

- `add(group: Group, item: Item, category: Category, weight: Number, deadline?: DateTime, interval?: Interval) : returns (task: Task)`
  - Refuses `TASK_WEIGHT_INVALID`: Task weight must be between 1 and 10.
  - Refuses `TASK_INTERVAL_INVALID`: Provide a deadline or a valid interval that ends by the deadline when both are given.
- `remove(task: Task) : returns (task: Task)`
  - Refuses `TASK_NOT_FOUND`: There is no such task on the schedule.
  - Refuses `TASK_STATUS_CONFLICT`: A completed task cannot be removed.
- `updateDeadline(task: Task, deadline?: DateTime) : returns (task: Task)`
  - Refuses `TASK_NOT_FOUND`: There is no such task on the schedule.
  - Refuses `TASK_STATUS_CONFLICT`: A completed task's deadline cannot be changed.
  - Refuses `TASK_INTERVAL_INVALID`: A task needs a deadline or an interval, and the deadline cannot precede the interval end.
- `updateInterval(task: Task, interval?: Interval, availability?: AvailabilityCoverageSet) : returns (task: Task)`
  - Refuses `PERSON_NOT_AVAILABLE`: The current assignee is not available for the new interval.
  - Refuses `TASK_NOT_FOUND`: There is no such task on the schedule.
  - Refuses `TASK_STATUS_CONFLICT`: A completed task cannot be rescheduled.
  - Refuses `TASK_INTERVAL_INVALID`: Provide a valid interval that ends by the deadline, or keep a deadline when clearing the interval.
- `addAvailability(group: Group, person: Person, start: DateTime, end: DateTime) : returns (availability: Availability)`
  - Refuses `TASK_INTERVAL_INVALID`: Availability interval must end after it starts.
- `addAvailabilityRule(group: Group, person: Person, kind: AvailabilityKind, recurrence: Recurrence, firstDate: LocalDate, throughDate?: LocalDate, startTime: LocalTime, endTime: LocalTime, endDayOffset: Number, timeZone: String) : returns (rule: AvailabilityRule, freed: TaskSet)`
  - Refuses `TASK_INTERVAL_INVALID`: Availability rule fields are invalid.
- `updateAvailabilityRule(group: Group, rule: AvailabilityRule, person: Person, kind: AvailabilityKind, recurrence: Recurrence, firstDate: LocalDate, throughDate?: LocalDate, startTime: LocalTime, endTime: LocalTime, endDayOffset: Number, timeZone: String) : returns (rule: AvailabilityRule, freed: TaskSet)`
  - Refuses `AVAILABILITY_NOT_FOUND`: There is no such availability rule.
  - Refuses `TASK_INTERVAL_INVALID`: Availability rule fields are invalid.
- `removeAvailabilityRule(group: Group, rule: AvailabilityRule, person: Person) : returns (rule: AvailabilityRule, freed: TaskSet)`
  - Refuses `AVAILABILITY_NOT_FOUND`: There is no such availability rule.
- `setAvailabilityException(group: Group, rule: AvailabilityRule, person: Person, date: LocalDate, removed?: Flag, kind?: AvailabilityKind, startTime?: LocalTime, endTime?: LocalTime, endDayOffset?: Number) : returns (rule: AvailabilityRule, date: LocalDate, freed: TaskSet)`
  - Refuses `AVAILABILITY_NOT_FOUND`: There is no such availability occurrence.
  - Refuses `TASK_INTERVAL_INVALID`: Availability exception fields are invalid.
- `removeAvailability(availability: Availability) : returns (freed: TaskSet)`
  - Refuses `AVAILABILITY_NOT_FOUND`: There is no such availability.
- `removePerson(group: Group, person: Person) : returns (freed: TaskSet)`
- `createTaskSeries(group: Group, item: Item, category: Category, weight: Number, firstDate: LocalDate, throughDate: LocalDate, timeZone: String, interval?: LocalTimeTemplate, deadline?: LocalDeadlineTemplate, defaultAssignee?: Person) : returns (rule: TaskSeries, task: Task)`
  - Refuses `TASK_INTERVAL_INVALID`: Task series fields are invalid.
- `updateTaskSeries(group: Group, rule: TaskSeries, item: Item, category: Category, weight: Number, firstDate: LocalDate, throughDate: LocalDate, timeZone: String, interval?: LocalTimeTemplate, deadline?: LocalDeadlineTemplate, defaultAssignee?: Person) : returns (rule: TaskSeries)`
  - Refuses `TASK_INTERVAL_INVALID`: Task series fields are invalid.
- `deleteTaskSeriesOccurrences(group: Group, rule: TaskSeries, scope: TaskSeriesDeleteScope, date?: LocalDate) : returns (deleted: TaskSet)`
  - Refuses `TASK_NOT_FOUND`: There is no such task occurrence series.
- `deactivateTaskSeriesForItem(group: Group, item: Item) : returns (deactivated: TaskSeriesSet)`
- `removeTaskSeries(group: Group, rule: TaskSeries) : returns (rule: TaskSeries)`
  - Refuses `TASK_NOT_FOUND`: There is no such task series.
- `skipTaskOccurrence(group: Group, rule: TaskSeries, date: LocalDate) : returns (rule: TaskSeries, date: LocalDate)`
  - Refuses `TASK_STATUS_CONFLICT`: This occurrence cannot be skipped.
- `generateTaskOccurrences(group: Group, from: DateTime, until: DateTime) : returns (created: TaskSet, existing: TaskSet, skipped: StringSet)`
  - Refuses `SCHEDULE_WINDOW_INVALID`: The period must end after it starts.
- `recheckAutoAssignments(group: Group, person: Person, from: DateTime, until: DateTime, availability: AvailabilityCoverageSet) : returns (freed: TaskSet)`
- `autoSchedule(group: Group, from: DateTime, until: DateTime, people: PersonSet, preferences: PreferenceSet, onlyUnassigned: Flag, availability?: AvailabilityCoverageSet) : returns (scheduled: ScheduledTaskSet, unassigned: TaskSet)`
  - Refuses `SCHEDULE_WINDOW_INVALID`: The period must end after it starts.
  - Refuses `PREFERENCES_INVALID`: The supplied preferences are invalid.
- `setSchedule(group: Group, entries: ScheduleEntrySet, eligible?: EligibleAssignmentSet) : returns (entries: ScheduleEntrySet)`
  - Refuses `TASK_NOT_FOUND`: One of these tasks is not on this schedule.
  - Refuses `TASK_STATUS_CONFLICT`: A completed task cannot be reassigned.
  - Refuses `TASK_INTERVAL_INVALID`: Task must have a scheduled interval before assignment.
  - Refuses `SCHEDULE_ENTRIES_INVALID`: A task cannot have conflicting assignments in one batch.
  - Refuses `PERSON_NOT_AVAILABLE`: An assignee is not available for this task.
- `reset(group: Group, from: DateTime, until: DateTime) : returns (cleared: TaskSet)`
  - Refuses `SCHEDULE_WINDOW_INVALID`: The period must end after it starts.
- `complete(task: Task, completedBy: Person, completedAt: DateTime) : returns (task: Task, completedBy: Person, completedAt: DateTime)`
  - Refuses `TASK_NOT_FOUND`: This task doesn't exist in the schedule.
  - Refuses `TASK_STATUS_CONFLICT`: Task has already been completed.
  - Refuses `COMPLETION_TIME_INVALID`: Provide a valid completion time.
- `uncomplete(task: Task) : returns (task: Task, lastCompletedBy: Person, lastCompletedAt: DateTime)`
  - Refuses `TASK_NOT_FOUND`: This task doesn't exist in the schedule.
  - Refuses `TASK_STATUS_CONFLICT`: This task is not completed.

#### Queries

- `_get(task: Task) : optional (group: Group, item: Item, category: Category, weight: Number, deadline?: DateTime, interval?: Interval, assignee?: Person, source?: Source, completedBy?: Person, completedAt?: DateTime, series?: SeriesOccurrenceRef)`
- `_completionContext(task: Task) : optional (group: Group, item: Item, assignee?: Person, dueAt: DateTime, completion: CompletionState)`
- `_status(task: Task, asOf: DateTime) : optional (status: Status)`
- `_incomplete(task: Task) : optional (group: Group)`
- `_tasks(group: Group) : many (task: Task, item: Item, category: Category, weight: Number, deadline?: DateTime, start?: DateTime, end?: DateTime, assignee?: Person, source?: Source, completedBy?: Person, completedAt?: DateTime, series?: SeriesOccurrenceRef)`
- `_schedule(group: Group, from: DateTime, until: DateTime) : many (task: Task, item: Item, category: Category, weight: Number, deadline?: DateTime, start?: DateTime, end?: DateTime, assignee?: Person, source?: Source, completedBy?: Person, completedAt?: DateTime, series?: SeriesOccurrenceRef, seriesDetails: OptionalTaskSeriesOccurrence)`
- `_pending(group: Group, asOf: DateTime) : many (task: Task, item: Item, assignee?: Person, interval?: Interval, deadline?: DateTime, status: Status)`
- `_completed(group: Group, asOf: DateTime) : many (task: Task, item: Item, completedBy: Person, completedAt: DateTime, status: Status)`
- `_completedByPerson(group: Group, person: Person) : many (task: Task, completedAt: DateTime, status: Status)`
- `_completedInInterval(group: Group, from: DateTime, until: DateTime) : many (task: Task, completedBy: Person, completedAt: DateTime, status: Status)`
- `_availability(group: Group, person: Person) : many (availability: Availability, interval: Interval)`
- `_availabilityWindow(group: Group, person: Person, from: DateTime, until: DateTime) : many (availability: Availability, person: Person, kind: AvailabilityKind, interval: Interval, rule?: AvailabilityRule, occurrenceDate?: LocalDate)`
- `_availabilityPeriods(group: Group, person: Person, from: DateTime, until: DateTime) : one (periods: AvailabilityPeriodSet)`
- `_availabilityRead(group: Group, person: Person, from: DateTime, until: DateTime) : one (availability: LegacyAvailabilityWindowRows, rules: LegacyAvailabilityRuleRows)`
- `_assignmentTasks(group: Group) : one (tasks: TaskScheduleRows)`
- `_availabilityPeriodsForGroup(group: Group, from: DateTime, until: DateTime) : one (periods: GroupAvailabilityPeriodSet)`
- `_availabilityRules(group: Group, person: Person, from: DateTime, until: DateTime) : many (rule: AvailabilityRule, person: Person, kind: AvailabilityKind, recurrence: Recurrence, firstDate: LocalDate, throughDate?: LocalDate, startTime: LocalTime, endTime: LocalTime, endDayOffset: Number, timeZone: String, exceptions: AvailabilityExceptionSet, occurrenceDate: LocalDate, interval: Interval)`
- `_effectiveAvailability(group: Group, person: Person, from: DateTime, until: DateTime) : many (interval: Interval)`
- `_taskSeries(group: Group) : many (rule: TaskSeries, item: Item, category: Category, weight: Number, firstDate: LocalDate, throughDate: LocalDate, timeZone: String, interval?: LocalTimeTemplate, deadline?: LocalDeadlineTemplate, defaultAssignee?: Person, skippedDates: StringSet, active: Flag)`
- `_allTaskSeries() : many (group: Group, rule: TaskSeries, item: Item, category: Category, weight: Number, firstDate: LocalDate, throughDate: LocalDate, timeZone: String, interval?: LocalTimeTemplate, deadline?: LocalDeadlineTemplate, defaultAssignee?: Person, skippedDates: StringSet, active: Flag)`
- `_isAvailable(task: Task, person: Person) : one (available: Flag)`
- `_hasAvailability(group: Group) : one (available: Flag)`
- `_workload(group: Group, person: Person) : one (workload: Number)`

#### Instances

- `TaskScheduling` — instance of `TaskScheduling` — [Shift Happens Application Types](../design/types.md), line 20.
  - `AvailabilityRule` is `AvailabilityTracking.AvailabilityRule` — [Shift Happens Application Types](../design/types.md), line 21.
  - `Category` is `HouseholdManaging.Category` — [Shift Happens Application Types](../design/types.md), line 24.
  - `Group` is `HouseholdManaging.Household` — [Shift Happens Application Types](../design/types.md), line 23.
  - `Item` is `ChoreCataloguing.Chore` — [Shift Happens Application Types](../design/types.md), line 25.
  - `Person` is `Registering.User` — [Shift Happens Application Types](../design/types.md), line 22.

### Trading

Defined in [Trading](../design/concepts/Trading.md), line 1.

#### Actions

- `propose(group: Group, proposer: Person, recipient: Person, offered: Item, requested: Item) : returns (offer: Offer)`
  - Refuses `TRADE_INVALID`: A trade needs two different people and two different items.
  - Refuses `TRADE_DUPLICATE`: This trade has already been offered.
- `accept(offer: Offer) : returns (offer: Offer)`
  - Refuses `OFFER_NOT_FOUND`: There is no such trade offer.
  - Refuses `OFFER_NOT_PENDING`: This trade offer has already been answered or withdrawn.
- `decline(offer: Offer) : returns (offer: Offer)`
  - Refuses `OFFER_NOT_FOUND`: There is no such trade offer.
  - Refuses `OFFER_NOT_PENDING`: This trade offer has already been answered or withdrawn.
- `withdraw(offer: Offer) : returns (offer: Offer)`
  - Refuses `OFFER_NOT_FOUND`: There is no such trade offer.
  - Refuses `OFFER_NOT_PENDING`: This trade offer has already been answered or withdrawn.

#### Queries

- `_get(offer: Offer) : optional (group: Group, proposer: Person, recipient: Person, offered: Item, requested: Item, status: OfferStatus, createdAt: DateTime, resolvedAt?: DateTime)`
- `_offers(group: Group, person: Person) : many (offer: Offer)`

#### Instances

- `Trading` — instance of `Trading` — [Shift Happens Application Types](../design/types.md), line 36.
  - `Group` is `HouseholdManaging.Household` — [Shift Happens Application Types](../design/types.md), line 37.
  - `Item` is `TaskScheduling.Task` — [Shift Happens Application Types](../design/types.md), line 39.
  - `Person` is `Registering.User` — [Shift Happens Application Types](../design/types.md), line 38.

## Application types

Concrete types:

- `PhotoReference` — [Shift Happens Application Types](../design/types.md), line 4.
- `ReviewerIdentity` — [Shift Happens Application Types](../design/types.md), line 7.

## Computations

- `activeChorePreferences(people: ResidentRows, items: ItemSet, choices: ChoiceRows) : PreferenceSet` — [Chore Assignments](../design/compositions/ChoreAssignments.md), line 156.
- `assignmentDate(value: String) : DateTime` — [Chore Assignments](../design/compositions/ChoreAssignments.md), line 136.
- `assignmentInterval(value: IntervalInput) : Interval` — [Chore Assignments](../design/compositions/ChoreAssignments.md), line 138.
- `assignmentPeople(entries: ScheduleEntries) : People` — [Chore Assignments](../design/compositions/ChoreAssignments.md), line 140.
- `assignmentWindow(entries: ScheduleEntries, tasks: TaskRows) : Window` — [Chore Assignments](../design/compositions/ChoreAssignments.md), line 146.
- `autoAssignmentWindow(tasks: TaskRows, person: Person) : Window` — [Chore Assignments](../design/compositions/ChoreAssignments.md), line 128.
- `automaticCoverageWindow(from: DateTime, until: DateTime, tasks: TaskRows) : DateTime` — [Chore Assignments](../design/compositions/ChoreAssignments.md), line 144.
- `availabilityCovers(start: DateTime, end: DateTime, legacyPeriods: AvailabilityPeriods, trackedPeriods: AvailabilityPeriods) : AvailabilityResult` — [TaskSwapping](../design/compositions/TaskSwapping.md), line 36.
- `combineAvailabilityWindow(legacyAvailability: AvailabilityRows, legacyRules: RuleRows, trackedRules: RuleRows) : AvailabilityWindow` — [Chore Assignments](../design/compositions/ChoreAssignments.md), line 154.
- `effectiveAvailability(legacyPeriods: AvailabilityPeriods, trackedPeriods: AvailabilityPeriods, from: DateTime, until: DateTime) : AvailabilityRows` — [Chore Assignments](../design/compositions/ChoreAssignments.md), line 148.
- `eligibleAssignmentRows(entries: ScheduleEntries, tasks: TaskRows, legacyPeriods: AvailabilityPeriods, trackedPeriods: AvailabilityPeriods, from: DateTime, until: DateTime) : EligibleRows` — [Chore Assignments](../design/compositions/ChoreAssignments.md), line 150.
- `evidenceInstructions(requirements?: Requirements, references?: Photos) : EvidenceInstructions` — [Completion Checking](../design/compositions/CompletionChecking.md), line 70.
- `intervalBounds(interval: Interval) : Interval` — [TaskSwapping](../design/compositions/TaskSwapping.md), line 34.
- `intervalCheckWindow(interval?: Interval) : Window` — [Chore Assignments](../design/compositions/ChoreAssignments.md), line 130.
- `matchesPersonalTask(person: String, assignee?: String, completedBy?: String, mode: String) : TaskMatch` — [Chore Assignments](../design/compositions/ChoreAssignments.md), line 142.
- `optionalAssignee(person: String) : People` — [Chore Assignments](../design/compositions/ChoreAssignments.md), line 132.
- `optionalLocalDate(value: String) : String` — [Chore Assignments](../design/compositions/ChoreAssignments.md), line 134.
- `scheduleCoverage(people: ResidentRows, legacyPeriods: AvailabilityPeriods, trackedPeriods: AvailabilityPeriods, from: DateTime, until: DateTime) : AvailabilityRows` — [Chore Assignments](../design/compositions/ChoreAssignments.md), line 152.
- `swapEntries(offered: String, requested: String, proposer: String, recipient: String) : ScheduleEntries` — [TaskSwapping](../design/compositions/TaskSwapping.md), line 38.

## Views

_Views name reusable conditions. Multiple `where` blocks are alternatives._

### (chore) has a valid category in (household)

Authored path: `ChoreAssignments.ValidHouseholdChore`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 42.

```view
(chore) has a valid category in (household) — inputs (chore, household); outputs (category, difficulty); bindings () — answers at most one (category, difficulty)
  where
    ChoreCataloguing._get (chore) has (category, difficulty, group: household)
    HouseholdManaging._categories (household) has (category)
```

### (person) and (chore) still belong to (household)

Authored path: `HouseholdManagement.PreferenceTargetExists`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 67.

```view
(person) and (chore) still belong to (household) — inputs (household, person, chore); outputs (); bindings ()
  where
    HouseholdManaging._isResident (household, person) has (resident: true)
    ChoreCataloguing._owns (chore, group: household) has (owns: true)
```

### (person) can submit (photo) for (task)

Authored path: `CompletionChecking.CanSubmit`.
- Covered by [Completion Checking](../design/compositions/CompletionChecking.md), line 63.

```view
(person) can submit (photo) for (task) — inputs (person, photo, task); outputs (group, item); bindings () — answers at most one (group, item)
  where
    TaskScheduling._completionContext (task) has (assignee: person, completion: "INCOMPLETE", group, item)
    HouseholdManaging._residents (household: group) has (person)
    PhotoChecking._ownedUpload (person, photo)
```

### (person) has availability coverage for (task) in (household)

```view
(person) has availability coverage for (task) in (household) — inputs (person, task, household); outputs (); bindings (interval, start, end, legacyPeriods, trackedPeriods)
  where
    TaskScheduling._get (task) has (group: household, interval)
    (end, start) is intervalBounds (interval)
    TaskScheduling._availabilityPeriods (from: start, group: household, person, until: end) has (periods: legacyPeriods)
    AvailabilityTracking._availabilityPeriods (from: start, group: household, person, until: end) has (periods: trackedPeriods)
    (available: true) is availabilityCovers (end, legacyPeriods, start, trackedPeriods)
```

### (person) holds the open (task) in (household)

Authored path: `TaskSwapping.HoldsOpenTask`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 9.

```view
(person) holds the open (task) in (household) — inputs (person, task, household); outputs (); bindings ()
  where
    TaskScheduling._incomplete (task) has (group: household)
    TaskScheduling._get (task) has (assignee: person, group: household)
```

### (requester) lives in (household)

Authored path: `ChoreAssignments.CanReadSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 98.

```view
(requester) lives in (household) — inputs (requester, household); outputs (); bindings ()
  where HouseholdManaging._residents (household) has (person: requester)
```

### (requester) may edit preferences for (person) in (household)

Authored path: `HouseholdManagement.CanEditPreference`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 65.

```view
(requester) may edit preferences for (person) in (household) — inputs (requester, person, household); outputs (); bindings ()
  where
    HouseholdManaging._residents (household) has (person)
    requester is at most person
    requester is at least person
```

### (requester) oversees (household)

Authored path: `ChoreAssignments.CanManageSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 42.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 68.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 84.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 102.

```view
(requester) oversees (household) — inputs (requester, household); outputs (); bindings ()
  where HouseholdManaging._household (household) has (overseer: requester)
```

### (requester) may remove (person) from (household)

Authored path: `HouseholdManagement.CanRemoveResident`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 21.

```view
(requester) may remove (person) from (household) — inputs (requester, person, household); outputs (); bindings ()
  where view "(requester) oversees (household)" with (household, requester)
  where
    no view "(requester) oversees (household)" with (household, requester)
    requester is at most person
    requester is at least person
```

### (requester) may read preferences for (person) in (household)

Authored path: `HouseholdManagement.CanReadPreferences`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 101.

```view
(requester) may read preferences for (person) in (household) — inputs (requester, person, household); outputs (); bindings ()
  where view "(requester) may remove (person) from (household)" with (household, person, requester)
```

### (requester) may set availability for (person) in (household)

Authored path: `ChoreAssignments.CanEditAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 25.

```view
(requester) may set availability for (person) in (household) — inputs (requester, person, household); outputs (); bindings ()
  where view "(requester) oversees (household)" with (household, requester)
  where
    no view "(requester) oversees (household)" with (household, requester)
    requester is at most person
    requester is at least person
```

### (requester) may read scheduling details for (person) in (household)

Authored path: `ChoreAssignments.CanReadHouseholdDetails`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 104.

```view
(requester) may read scheduling details for (person) in (household) — inputs (requester, person, household); outputs (); bindings ()
  where view "(requester) may set availability for (person) in (household)" with (household, person, requester)
```

### (requester) may swap tasks in (household)

Authored path: `TaskSwapping.CanSwapIn`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 5.

```view
(requester) may swap tasks in (household) — inputs (requester, household); outputs (); bindings ()
  where HouseholdManaging._residents (household) has (person: requester)
```

### (task) is an incomplete task in (household)

Authored path: `ChoreAssignments.AssignmentIsModifiable`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 48.

```view
(task) is an incomplete task in (household) — inputs (task, household); outputs (); bindings ()
  where TaskScheduling._incomplete (task) has (group: household)
```

### (task) matches (mode) for (person)

Authored path: `ChoreAssignments.PersonalTaskMatches`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 100.

```view
(task) matches (mode) for (person) — inputs (task, person, mode); outputs (); bindings (assignee, completedBy)
  where
    whether TaskScheduling._get (task) has (assignee)
    whether TaskScheduling._get (task) has (completedBy)
    (matches: true) is matchesPersonalTask (assignee, completedBy, mode, person)
```

### the holder of the open (task) in (household)

Authored path: `TaskSwapping.OpenTaskHolder`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 9.

```view
the holder of the open (task) in (household) — inputs (task, household); outputs (holder); bindings () — answers at most one (holder)
  where
    TaskScheduling._incomplete (task) has (group: household)
    TaskScheduling._get (task) has (assignee: holder, group: household)
```

### the terms of the pending (offer) in (household)

Authored path: `TaskSwapping.PendingOffer`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 21.

```view
the terms of the pending (offer) in (household) — inputs (offer, household); outputs (proposer, recipient, offered, requested); bindings () — answers at most one (proposer, recipient, offered, requested)
  where Trading._get (offer) has (group: household, offered, proposer, recipient, requested, status: "PENDING")
```

## Formers

_Formers name result shapes evaluated when asked. The source former owns_
_the authored explanation; this section records the generated shape._

### availability for (person) in (household)

Authored path: `ChoreAssignments.PersonAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 102.

```former
Former "availability for (person) in (household)" — inputs (household, person); bindings (availability, interval); promises exactly one record — forms:
  each TaskScheduling._availability (group: household, person) has (availability, interval)
    form a record of
      availability
      interval
```

### the details of the catalogue (item) in (household)

Authored path: `ChoreAssignments.ChoreDetails`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 98.

```former
Former "the details of the catalogue (item) in (household)" — inputs (item, household); bindings (name, description, requirements, references); promises at most one record — forms:
  a record of
    where ChoreCataloguing._get (chore: item) has (description, group: household, name, references, requirements)
    description
    name
    references
    requirements
```

### the display details of (task) in (household) at (asOf)

Authored path: `ChoreAssignments.ScheduleTaskDetails`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 98.

```former
Former "the display details of (task) in (household) at (asOf)" — inputs (task, household, asOf); bindings (item, category, name, deadline, interval, assignee, source, completedAt, completedBy, weight, status, series); promises exactly one record — forms:
  a record of
    where TaskScheduling._get (task) has (category, group: household, item, weight)
    where whether TaskScheduling._get (task) has (deadline)
    where whether TaskScheduling._get (task) has (interval)
    where whether TaskScheduling._get (task) has (assignee, source)
    where whether TaskScheduling._get (task) has (completedAt, completedBy)
    where whether TaskScheduling._get (task) has (series)
    where TaskScheduling._status (asOf, task) has (status)
    assignee
    category
    categoryName: the name of the first HouseholdManaging._categories (household) has (category, name)
    chore: whether former "the details of the catalogue (item) in (household)" with (household, item)
    completedAt
    completedBy
    deadline
    interval
    item
    series
    source
    status
    task
    weight
```

### the (mode) tasks of (person) in (household) from (from) until (until) at (asOf)

Authored path: `ChoreAssignments.MyTasks`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 100.

```former
Former "the (mode) tasks of (person) in (household) from (from) until (until) at (asOf)" — inputs (household, from, until, asOf, person, mode); bindings (task); promises exactly one record — forms:
  each TaskScheduling._schedule (from, group: household, until) has (task)
    where view "(task) matches (mode) for (person)" with (mode, person, task)
    form a record of
      … former "the display details of (task) in (household) at (asOf)" with (asOf, household, task)
```

### the catalogued chores of (household)

Authored path: `HouseholdManagement.HouseholdChores`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.

```former
Former "the catalogued chores of (household)" — inputs (household); bindings (chore, name, category, difficulty, description, requirements, references); promises exactly one record — forms:
  each ChoreCataloguing._chores (group: household, sortByDifficulty: false) has (category, chore, description, difficulty, name, references, requirements)
    form a record of
      category
      chore
      description
      difficulty
      name
      references
      requirements
```

### the categories of (household)

Authored path: `HouseholdManagement.HouseholdCategories`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 99.

```former
Former "the categories of (household)" — inputs (household); bindings (category, name); promises exactly one record — forms:
  each HouseholdManaging._categories (household) has (category, name)
    form a record of
      category
      name
```

### the details of (household)

Authored path: `HouseholdManagement.HouseholdDetails`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 97.

```former
Former "the details of (household)" — inputs (household); bindings (name, overseer, person, category, categoryName); promises exactly one record — forms:
  a record of
    where HouseholdManaging._household (household) has (name, overseer)
    categories: each HouseholdManaging._categories (household) has (category, name: categoryName)
      form a record of
        category
        name: categoryName
    household
    name
    overseer
    residents: each HouseholdManaging._residents (household) has (person)
      form a record of
        person
```

### the households of (person)

Authored path: `HouseholdManagement.PersonHouseholds`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 93.

```former
Former "the households of (person)" — inputs (person); bindings (household, name, overseer, categories); promises exactly one record — forms:
  each HouseholdManaging._householdsByPerson (person) has (categories, household, name, overseer)
    form a record of
      categories
      household
      name
      overseer
```

### the preferences of (person) in (household)

Authored path: `HouseholdManagement.ResidentPreferences`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 102.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 101.

```former
Former "the preferences of (person) in (household)" — inputs (household, person); bindings (chore, preferenceLevel); promises exactly one record — forms:
  each ChorePreferring._preferences (group: household) has (item: chore, person, preferenceLevel)
    where ChoreCataloguing._get (chore) has (group: household)
    form a record of
      chore
      preferenceLevel
```

### the residents of (household)

Authored path: `HouseholdManagement.HouseholdResidents`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 99.

```former
Former "the residents of (household)" — inputs (household); bindings (person, username); promises exactly one record — forms:
  each HouseholdManaging._residents (household) has (person)
    where whether Registering._username (user: person) has (username)
    form a record of
      person
      username
```

### the schedule of (household) from (from) until (until) at (asOf)

Authored path: `ChoreAssignments.HouseholdSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 82.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 98.

```former
Former "the schedule of (household) from (from) until (until) at (asOf)" — inputs (household, from, until, asOf); bindings (task, seriesDetails); promises exactly one record — forms:
  each TaskScheduling._schedule (from, group: household, until) has (seriesDetails, task)
    form a record of
      seriesDetails
      … former "the display details of (task) in (household) at (asOf)" with (asOf, household, task)
```

### the workload of (person) in (household)

Authored path: `ChoreAssignments.ResidentWorkload`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 102.

```former
Former "the workload of (person) in (household)" — inputs (household, person); bindings (workload); promises exactly one record — forms:
  a record of
    where TaskScheduling._workload (group: household, person) has (workload)
    workload
```

### the scheduling overview of (household)

Authored path: `ChoreAssignments.HouseholdOverview`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 102.

```former
Former "the scheduling overview of (household)" — inputs (household); bindings (person); promises exactly one record — forms:
  each HouseholdManaging._residents (household) has (person)
    form a record of
      availability: former "availability for (person) in (household)" with (household, person)
      person
      preferences: former "the preferences of (person) in (household)" with (household, person)
      … former "the workload of (person) in (household)" with (household, person)
```

### the swap card for (task) in (household) at (asOf)

Authored path: `TaskSwapping.SwapTask`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 44.

```former
Former "the swap card for (task) in (household) at (asOf)" — inputs (task, household, asOf); bindings (item, interval, deadline, status, name); promises at most one record — forms:
  a record of
    where TaskScheduling._get (task) has (group: household, item)
    where whether TaskScheduling._get (task) has (interval)
    where whether TaskScheduling._get (task) has (deadline)
    where TaskScheduling._status (asOf, task) has (status)
    where whether ChoreCataloguing._get (chore: item) has (name)
    deadline
    interval
    name
    status
    task
```

### the swap (offer) in (household) at (asOf)

Authored path: `TaskSwapping.SwapDetails`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 44.

```former
Former "the swap (offer) in (household) at (asOf)" — inputs (offer, household, asOf); bindings (proposer, recipient, offered, requested, status, createdAt, resolvedAt); promises exactly one record — forms:
  a record of
    where Trading._get (offer) has (createdAt, group: household, offered, proposer, recipient, requested, status)
    where whether Trading._get (offer) has (resolvedAt)
    createdAt
    offer
    offered: whether former "the swap card for (task) in (household) at (asOf)" with (asOf, household, task: offered)
    proposer
    recipient
    requested: whether former "the swap card for (task) in (household) at (asOf)" with (asOf, household, task: requested)
    resolvedAt
    status
```

### the swaps of (person) in (household) at (asOf)

Authored path: `TaskSwapping.MySwaps`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 44.

```former
Former "the swaps of (person) in (household) at (asOf)" — inputs (person, household, asOf); bindings (offer); promises exactly one record — forms:
  each Trading._offers (group: household, person) has (offer)
    form a record of
      … former "the swap (offer) in (household) at (asOf)" with (asOf, household, offer)
```

## Reactions

### ChoreAssignments.AddAvailability

Authored path: `ChoreAssignments.AddAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 32.

```reaction
when RequestBoundary.request (end, household, path: "/assignments/availability/add", person, requestId, session, start)
then
  Sessioning.use (session)
```

### ChoreAssignments.AddAvailability:added#2

Authored path: `ChoreAssignments.AddAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 32.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.AddAvailability
where
  earlier, RequestBoundary.request (end, household, path: "/assignments/availability/add", person, requestId, session, start)
  view "(requester) may set availability for (person) in (household)" with (household, person, requester)
  HouseholdManaging._residents (household) has (person)
  fromDate is assignmentDate (value: start)
  untilDate is assignmentDate (value: end)
then
  TaskScheduling.addAvailability (end: untilDate, group: household, person, start: fromDate)
```

### ChoreAssignments.AddAvailability:added#3

Authored path: `ChoreAssignments.AddAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 32.

```reaction
when TaskScheduling.addAvailability (end: untilDate, group: household, person, start: fromDate, availability), asked by ChoreAssignments.AddAvailability:added#2
where
  earlier, RequestBoundary.request (end, household, path: "/assignments/availability/add", person, requestId, session, start)
then
  RequestBoundary.respond (availability, requestId)
```

### ChoreAssignments.AddAvailability:denied#2

Authored path: `ChoreAssignments.AddAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 32.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.AddAvailability
where
  earlier, RequestBoundary.request (end, household, path: "/assignments/availability/add", person, requestId, session, start)
  HouseholdManaging._household (household)
  no view "(requester) may set availability for (person) in (household)" with (household, person, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.AddAvailability:missingHousehold#2

Authored path: `ChoreAssignments.AddAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 32.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.AddAvailability
where
  earlier, RequestBoundary.request (end, household, path: "/assignments/availability/add", person, requestId, session, start)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.AddAvailability:missingResident#2

Authored path: `ChoreAssignments.AddAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 32.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.AddAvailability
where
  earlier, RequestBoundary.request (end, household, path: "/assignments/availability/add", person, requestId, session, start)
  view "(requester) may set availability for (person) in (household)" with (household, person, requester)
  no HouseholdManaging._residents (household) has (person)
  HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.AddAvailabilityRule

Authored path: `ChoreAssignments.AddAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 34.

```reaction
when RequestBoundary.request (endDayOffset, endTime, firstDate, household, kind, path: "/assignments/availability/rules/add", person, recurrence, requestId, session, startTime, throughDate, timeZone)
then
  Sessioning.use (session)
```

### ChoreAssignments.AddAvailabilityRule:addedRule#2

Authored path: `ChoreAssignments.AddAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 34.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.AddAvailabilityRule
where
  earlier, RequestBoundary.request (endDayOffset, endTime, firstDate, household, kind, path: "/assignments/availability/rules/add", person, recurrence, requestId, session, startTime, throughDate, timeZone)
  view "(requester) may set availability for (person) in (household)" with (household, person, requester)
  HouseholdManaging._residents (household) has (person)
  endDate is optionalLocalDate (value: throughDate)
then
  AvailabilityTracking.add (endDayOffset, endTime, firstDate, group: household, kind, person, recurrence, startTime, throughDate: endDate, timeZone)
```

### ChoreAssignments.AddAvailabilityRule:addedRule#3

Authored path: `ChoreAssignments.AddAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 34.

```reaction
when AvailabilityTracking.add (endDayOffset, endTime, firstDate, group: household, kind, person, recurrence, startTime, throughDate: endDate, timeZone, rule), asked by ChoreAssignments.AddAvailabilityRule:addedRule#2
where
  earlier, RequestBoundary.request (endDayOffset, endTime, firstDate, household, kind, path: "/assignments/availability/rules/add", person, recurrence, requestId, session, startTime, throughDate, timeZone)
then
  RequestBoundary.respond (freed: [], requestId, rule)
```

### ChoreAssignments.AddAvailabilityRule:denied#2

Authored path: `ChoreAssignments.AddAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 34.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.AddAvailabilityRule
where
  earlier, RequestBoundary.request (endDayOffset, endTime, firstDate, household, kind, path: "/assignments/availability/rules/add", person, recurrence, requestId, session, startTime, throughDate, timeZone)
  HouseholdManaging._household (household)
  no view "(requester) may set availability for (person) in (household)" with (household, person, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.AddAvailabilityRule:missingHousehold#2

Authored path: `ChoreAssignments.AddAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 34.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.AddAvailabilityRule
where
  earlier, RequestBoundary.request (endDayOffset, endTime, firstDate, household, kind, path: "/assignments/availability/rules/add", person, recurrence, requestId, session, startTime, throughDate, timeZone)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.AddAvailabilityRule:missingResident#2

Authored path: `ChoreAssignments.AddAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 34.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.AddAvailabilityRule
where
  earlier, RequestBoundary.request (endDayOffset, endTime, firstDate, household, kind, path: "/assignments/availability/rules/add", person, recurrence, requestId, session, startTime, throughDate, timeZone)
  view "(requester) may set availability for (person) in (household)" with (household, person, requester)
  no HouseholdManaging._residents (household) has (person)
  HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.AutoSchedule

Authored path: `ChoreAssignments.AutoSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 68.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 75.

```reaction
when RequestBoundary.request (from, household, onlyUnassigned, path: "/assignments/auto-schedule", requestId, session, until)
then
  Sessioning.use (session)
```

### ChoreAssignments.AutoSchedule:denied#2

Authored path: `ChoreAssignments.AutoSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 68.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 75.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.AutoSchedule
where
  earlier, RequestBoundary.request (from, household, onlyUnassigned, path: "/assignments/auto-schedule", requestId, session, until)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.AutoSchedule:invalidWindow#2

Authored path: `ChoreAssignments.AutoSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 68.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 75.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.AutoSchedule
where
  earlier, RequestBoundary.request (from, household, onlyUnassigned, path: "/assignments/auto-schedule", requestId, session, until)
  view "(requester) oversees (household)" with (household, requester)
  fromDate is assignmentDate (value: from)
  untilDate is assignmentDate (value: until)
  fromDate is at least untilDate
then
  RequestBoundary.respond (error: "SCHEDULE_WINDOW_INVALID", requestId)
```

### ChoreAssignments.AutoSchedule:missingHousehold#2

Authored path: `ChoreAssignments.AutoSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 68.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 75.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.AutoSchedule
where
  earlier, RequestBoundary.request (from, household, onlyUnassigned, path: "/assignments/auto-schedule", requestId, session, until)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.AutoSchedule:scheduled#2

Authored path: `ChoreAssignments.AutoSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 68.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 75.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.AutoSchedule
where
  earlier, RequestBoundary.request (from, household, onlyUnassigned, path: "/assignments/auto-schedule", requestId, session, until)
  view "(requester) oversees (household)" with (household, requester)
  fromDate is assignmentDate (value: from)
  untilDate is assignmentDate (value: until)
  fromDate is less than untilDate
  HouseholdManaging._eligiblePeople (household) has (people)
  ChoreCataloguing._items (group: household) has (items)
  ChorePreferring._savedChoices (group: household) has (choices)
  preferences is activeChorePreferences (choices, items, people)
  TaskScheduling._assignmentTasks (group: household) has (tasks)
  coverageUntil is automaticCoverageWindow (from: fromDate, tasks, until: untilDate)
  TaskScheduling._availabilityPeriodsForGroup (from: fromDate, group: household, until: coverageUntil) has (periods: legacyPeriods)
  AvailabilityTracking._availabilityPeriodsForGroup (from: fromDate, group: household, until: coverageUntil) has (periods: trackedPeriods)
  availability is scheduleCoverage (from: fromDate, legacyPeriods, people, trackedPeriods, until: coverageUntil)
then
  TaskScheduling.autoSchedule (availability, from: fromDate, group: household, onlyUnassigned, people, preferences, until: untilDate)
```

### ChoreAssignments.AutoSchedule:scheduled#3

Authored path: `ChoreAssignments.AutoSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 68.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 75.

```reaction
when TaskScheduling.autoSchedule (availability, from: fromDate, group: household, onlyUnassigned, people, preferences, until: untilDate, scheduled, unassigned), asked by ChoreAssignments.AutoSchedule:scheduled#2
where
  earlier, RequestBoundary.request (from, household, onlyUnassigned, path: "/assignments/auto-schedule", requestId, session, until)
then
  RequestBoundary.respond (requestId, scheduled, unassigned)
```

### ChoreAssignments.AvailabilityAdded

Authored path: `ChoreAssignments.AvailabilityAdded`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 119.

```reaction
when AvailabilityTracking.add (group, person)
where
  TaskScheduling._assignmentTasks (group) has (tasks)
  (from, until) is autoAssignmentWindow (person, tasks)
  TaskScheduling._availabilityPeriods (from, group, person, until) has (periods: legacyPeriods)
  AvailabilityTracking._availabilityPeriods (from, group, person, until) has (periods: trackedPeriods)
  coverage is effectiveAvailability (from, legacyPeriods, trackedPeriods, until)
then
  TaskScheduling.recheckAutoAssignments (availability: coverage, from, group, person, until)
```

### ChoreAssignments.AvailabilityExceptionChanged

Authored path: `ChoreAssignments.AvailabilityExceptionChanged`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 119.

```reaction
when AvailabilityTracking.setException (group, person)
where
  TaskScheduling._assignmentTasks (group) has (tasks)
  (from, until) is autoAssignmentWindow (person, tasks)
  TaskScheduling._availabilityPeriods (from, group, person, until) has (periods: legacyPeriods)
  AvailabilityTracking._availabilityPeriods (from, group, person, until) has (periods: trackedPeriods)
  coverage is effectiveAvailability (from, legacyPeriods, trackedPeriods, until)
then
  TaskScheduling.recheckAutoAssignments (availability: coverage, from, group, person, until)
```

### ChoreAssignments.AvailabilityRemoved

Authored path: `ChoreAssignments.AvailabilityRemoved`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 119.

```reaction
when AvailabilityTracking.remove (group, person)
where
  TaskScheduling._assignmentTasks (group) has (tasks)
  (from, until) is autoAssignmentWindow (person, tasks)
  TaskScheduling._availabilityPeriods (from, group, person, until) has (periods: legacyPeriods)
  AvailabilityTracking._availabilityPeriods (from, group, person, until) has (periods: trackedPeriods)
  coverage is effectiveAvailability (from, legacyPeriods, trackedPeriods, until)
then
  TaskScheduling.recheckAutoAssignments (availability: coverage, from, group, person, until)
```

### ChoreAssignments.AvailabilityUpdated

Authored path: `ChoreAssignments.AvailabilityUpdated`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 119.

```reaction
when AvailabilityTracking.update (group, person)
where
  TaskScheduling._assignmentTasks (group) has (tasks)
  (from, until) is autoAssignmentWindow (person, tasks)
  TaskScheduling._availabilityPeriods (from, group, person, until) has (periods: legacyPeriods)
  AvailabilityTracking._availabilityPeriods (from, group, person, until) has (periods: trackedPeriods)
  coverage is effectiveAvailability (from, legacyPeriods, trackedPeriods, until)
then
  TaskScheduling.recheckAutoAssignments (availability: coverage, from, group, person, until)
```

### ChoreAssignments.CreateTask

Authored path: `ChoreAssignments.CreateTask`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 44.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 53.

```reaction
when RequestBoundary.request (chore, deadline, household, interval, path: "/assignments/tasks/create", requestId, session)
then
  Sessioning.use (session)
```

### ChoreAssignments.CreateTask:created#2

Authored path: `ChoreAssignments.CreateTask`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 44.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 53.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.CreateTask
where
  earlier, RequestBoundary.request (chore, deadline, household, interval, path: "/assignments/tasks/create", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  view "(chore) has a valid category in (household)" with (chore, household) has (category, difficulty: weight)
  due is assignmentDate (value: deadline)
  scheduledInterval is assignmentInterval (value: interval)
then
  TaskScheduling.add (category, deadline: due, group: household, interval: scheduledInterval, item: chore, weight)
```

### ChoreAssignments.CreateTask:created#3

Authored path: `ChoreAssignments.CreateTask`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 44.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 53.

```reaction
when TaskScheduling.add (category, deadline: due, group: household, interval: scheduledInterval, item: chore, weight, task), asked by ChoreAssignments.CreateTask:created#2
where
  earlier, RequestBoundary.request (chore, deadline, household, interval, path: "/assignments/tasks/create", requestId, session)
then
  RequestBoundary.respond (requestId, task)
```

### ChoreAssignments.CreateTask:denied#2

Authored path: `ChoreAssignments.CreateTask`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 44.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 53.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.CreateTask
where
  earlier, RequestBoundary.request (chore, deadline, household, interval, path: "/assignments/tasks/create", requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.CreateTask:missingChore#2

Authored path: `ChoreAssignments.CreateTask`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 44.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 53.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.CreateTask
where
  earlier, RequestBoundary.request (chore, deadline, household, interval, path: "/assignments/tasks/create", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  no view "(chore) has a valid category in (household)" with (chore, household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.CreateTask:missingHousehold#2

Authored path: `ChoreAssignments.CreateTask`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 44.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 53.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.CreateTask
where
  earlier, RequestBoundary.request (chore, deadline, household, interval, path: "/assignments/tasks/create", requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.CreateTaskSeries

Authored path: `ChoreAssignments.CreateTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 57.

```reaction
when RequestBoundary.request (chore, deadline, defaultAssignee, firstDate, household, interval, path: "/assignments/tasks/series/add", requestId, session, throughDate, timeZone)
then
  Sessioning.use (session)
```

### ChoreAssignments.CreateTaskSeries:createdSeries#2

Authored path: `ChoreAssignments.CreateTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 57.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.CreateTaskSeries
where
  earlier, RequestBoundary.request (chore, deadline, defaultAssignee, firstDate, household, interval, path: "/assignments/tasks/series/add", requestId, session, throughDate, timeZone)
  view "(requester) oversees (household)" with (household, requester)
  view "(chore) has a valid category in (household)" with (chore, household) has (category, difficulty: weight)
  people is optionalAssignee (person: defaultAssignee)
  HouseholdManaging._allResidents (household, people) has (all: true)
then
  TaskScheduling.createTaskSeries (category, deadline, defaultAssignee, firstDate, group: household, interval, item: chore, throughDate, timeZone, weight)
```

### ChoreAssignments.CreateTaskSeries:createdSeries#3

Authored path: `ChoreAssignments.CreateTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 57.

```reaction
when TaskScheduling.createTaskSeries (category, deadline, defaultAssignee, firstDate, group: household, interval, item: chore, throughDate, timeZone, weight, rule, task), asked by ChoreAssignments.CreateTaskSeries:createdSeries#2
where
  earlier, RequestBoundary.request (chore, deadline, defaultAssignee, firstDate, household, interval, path: "/assignments/tasks/series/add", requestId, session, throughDate, timeZone)
then
  RequestBoundary.respond (requestId, rule, task)
```

### ChoreAssignments.CreateTaskSeries:denied#2

Authored path: `ChoreAssignments.CreateTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 57.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.CreateTaskSeries
where
  earlier, RequestBoundary.request (chore, deadline, defaultAssignee, firstDate, household, interval, path: "/assignments/tasks/series/add", requestId, session, throughDate, timeZone)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.CreateTaskSeries:missingAssignee#2

Authored path: `ChoreAssignments.CreateTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 57.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.CreateTaskSeries
where
  earlier, RequestBoundary.request (chore, deadline, defaultAssignee, firstDate, household, interval, path: "/assignments/tasks/series/add", requestId, session, throughDate, timeZone)
  view "(requester) oversees (household)" with (household, requester)
  people is optionalAssignee (person: defaultAssignee)
  HouseholdManaging._allResidents (household, people) has (all: false)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.CreateTaskSeries:missingChore#2

Authored path: `ChoreAssignments.CreateTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 57.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.CreateTaskSeries
where
  earlier, RequestBoundary.request (chore, deadline, defaultAssignee, firstDate, household, interval, path: "/assignments/tasks/series/add", requestId, session, throughDate, timeZone)
  view "(requester) oversees (household)" with (household, requester)
  no view "(chore) has a valid category in (household)" with (chore, household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.CreateTaskSeries:missingHousehold#2

Authored path: `ChoreAssignments.CreateTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 57.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.CreateTaskSeries
where
  earlier, RequestBoundary.request (chore, deadline, defaultAssignee, firstDate, household, interval, path: "/assignments/tasks/series/add", requestId, session, throughDate, timeZone)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.DeleteTaskSeriesOccurrences

Authored path: `ChoreAssignments.DeleteTaskSeriesOccurrences`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 61.

```reaction
when RequestBoundary.request (date, household, path: "/assignments/tasks/series/delete-occurrences", requestId, rule, scope, session)
then
  Sessioning.use (session)
```

### ChoreAssignments.DeleteTaskSeriesOccurrences:deletedSeriesOccurrences#2

Authored path: `ChoreAssignments.DeleteTaskSeriesOccurrences`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 61.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.DeleteTaskSeriesOccurrences
where
  earlier, RequestBoundary.request (date, household, path: "/assignments/tasks/series/delete-occurrences", requestId, rule, scope, session)
  view "(requester) oversees (household)" with (household, requester)
then
  TaskScheduling.deleteTaskSeriesOccurrences (date, group: household, rule, scope)
```

### ChoreAssignments.DeleteTaskSeriesOccurrences:deletedSeriesOccurrences#3

Authored path: `ChoreAssignments.DeleteTaskSeriesOccurrences`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 61.

```reaction
when TaskScheduling.deleteTaskSeriesOccurrences (date, group: household, rule, scope, deleted), asked by ChoreAssignments.DeleteTaskSeriesOccurrences:deletedSeriesOccurrences#2
where
  earlier, RequestBoundary.request (date, household, path: "/assignments/tasks/series/delete-occurrences", requestId, rule, scope, session)
then
  RequestBoundary.respond (deleted, requestId)
```

### ChoreAssignments.DeleteTaskSeriesOccurrences:denied#2

Authored path: `ChoreAssignments.DeleteTaskSeriesOccurrences`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 61.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.DeleteTaskSeriesOccurrences
where
  earlier, RequestBoundary.request (date, household, path: "/assignments/tasks/series/delete-occurrences", requestId, rule, scope, session)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.DeleteTaskSeriesOccurrences:missingHousehold#2

Authored path: `ChoreAssignments.DeleteTaskSeriesOccurrences`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 61.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.DeleteTaskSeriesOccurrences
where
  earlier, RequestBoundary.request (date, household, path: "/assignments/tasks/series/delete-occurrences", requestId, rule, scope, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.GetAvailability

Authored path: `ChoreAssignments.GetAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 112.

```reaction
when RequestBoundary.request (household, path: "/assignments/availability", person, requestId, session)
then
  Sessioning.use (session)
```

### ChoreAssignments.GetAvailability:availability#2

Authored path: `ChoreAssignments.GetAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 112.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetAvailability
where
  earlier, RequestBoundary.request (household, path: "/assignments/availability", person, requestId, session)
  view "(requester) may read scheduling details for (person) in (household)" with (household, person, requester)
  HouseholdManaging._residents (household) has (person)
then
  RequestBoundary.respond (availability: former "availability for (person) in (household)" with (household, person), requestId)
```

### ChoreAssignments.GetAvailability:denied#2

Authored path: `ChoreAssignments.GetAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 112.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetAvailability
where
  earlier, RequestBoundary.request (household, path: "/assignments/availability", person, requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) may read scheduling details for (person) in (household)" with (household, person, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.GetAvailability:missingHousehold#2

Authored path: `ChoreAssignments.GetAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 112.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetAvailability
where
  earlier, RequestBoundary.request (household, path: "/assignments/availability", person, requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.GetAvailability:missingResident#2

Authored path: `ChoreAssignments.GetAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 112.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetAvailability
where
  earlier, RequestBoundary.request (household, path: "/assignments/availability", person, requestId, session)
  view "(requester) may read scheduling details for (person) in (household)" with (household, person, requester)
  no HouseholdManaging._residents (household) has (person)
  HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.GetAvailabilityWindow

Authored path: `ChoreAssignments.GetAvailabilityWindow`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 113.

```reaction
when RequestBoundary.request (from, household, path: "/assignments/availability/window", person, requestId, session, until)
then
  Sessioning.use (session)
```

### ChoreAssignments.GetAvailabilityWindow:denied#2

Authored path: `ChoreAssignments.GetAvailabilityWindow`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 113.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetAvailabilityWindow
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/availability/window", person, requestId, session, until)
  HouseholdManaging._household (household)
  no view "(requester) may read scheduling details for (person) in (household)" with (household, person, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.GetAvailabilityWindow:invalidWindow#2

Authored path: `ChoreAssignments.GetAvailabilityWindow`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 113.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetAvailabilityWindow
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/availability/window", person, requestId, session, until)
  view "(requester) may read scheduling details for (person) in (household)" with (household, person, requester)
  HouseholdManaging._residents (household) has (person)
  fromDate is assignmentDate (value: from)
  untilDate is assignmentDate (value: until)
  fromDate is at least untilDate
then
  RequestBoundary.respond (error: "SCHEDULE_WINDOW_INVALID", requestId)
```

### ChoreAssignments.GetAvailabilityWindow:missingHousehold#2

Authored path: `ChoreAssignments.GetAvailabilityWindow`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 113.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetAvailabilityWindow
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/availability/window", person, requestId, session, until)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.GetAvailabilityWindow:missingResident#2

Authored path: `ChoreAssignments.GetAvailabilityWindow`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 113.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetAvailabilityWindow
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/availability/window", person, requestId, session, until)
  view "(requester) may read scheduling details for (person) in (household)" with (household, person, requester)
  no HouseholdManaging._residents (household) has (person)
  HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.GetAvailabilityWindow:window#2

Authored path: `ChoreAssignments.GetAvailabilityWindow`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 113.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetAvailabilityWindow
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/availability/window", person, requestId, session, until)
  view "(requester) may read scheduling details for (person) in (household)" with (household, person, requester)
  HouseholdManaging._residents (household) has (person)
  fromDate is assignmentDate (value: from)
  untilDate is assignmentDate (value: until)
  fromDate is less than untilDate
  TaskScheduling._availabilityRead (from: fromDate, group: household, person, until: untilDate) has (availability: legacyAvailability, rules: legacyRules)
  AvailabilityTracking._windowRows (from: fromDate, group: household, person, until: untilDate) has (rows: trackedRules)
  (availability, rules) is combineAvailabilityWindow (legacyAvailability, legacyRules, trackedRules)
then
  RequestBoundary.respond (availability, requestId, rules)
```

### ChoreAssignments.GetEffectiveAvailability

Authored path: `ChoreAssignments.GetEffectiveAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 25.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 114.

```reaction
when RequestBoundary.request (from, household, path: "/assignments/availability/effective", person, requestId, session, until)
then
  Sessioning.use (session)
```

### ChoreAssignments.GetEffectiveAvailability:denied#2

Authored path: `ChoreAssignments.GetEffectiveAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 25.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 114.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetEffectiveAvailability
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/availability/effective", person, requestId, session, until)
  HouseholdManaging._household (household)
  no view "(requester) may read scheduling details for (person) in (household)" with (household, person, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.GetEffectiveAvailability:effectiveAvailability#2

Authored path: `ChoreAssignments.GetEffectiveAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 25.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 114.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetEffectiveAvailability
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/availability/effective", person, requestId, session, until)
  view "(requester) may read scheduling details for (person) in (household)" with (household, person, requester)
  HouseholdManaging._residents (household) has (person)
  fromDate is assignmentDate (value: from)
  untilDate is assignmentDate (value: until)
  fromDate is less than untilDate
  TaskScheduling._availabilityPeriods (from: fromDate, group: household, person, until: untilDate) has (periods: legacyPeriods)
  AvailabilityTracking._availabilityPeriods (from: fromDate, group: household, person, until: untilDate) has (periods: trackedPeriods)
  intervals is effectiveAvailability (from: fromDate, legacyPeriods, trackedPeriods, until: untilDate)
then
  RequestBoundary.respond (intervals, requestId)
```

### ChoreAssignments.GetEffectiveAvailability:invalidWindow#2

Authored path: `ChoreAssignments.GetEffectiveAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 25.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 114.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetEffectiveAvailability
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/availability/effective", person, requestId, session, until)
  view "(requester) may read scheduling details for (person) in (household)" with (household, person, requester)
  HouseholdManaging._residents (household) has (person)
  fromDate is assignmentDate (value: from)
  untilDate is assignmentDate (value: until)
  fromDate is at least untilDate
then
  RequestBoundary.respond (error: "SCHEDULE_WINDOW_INVALID", requestId)
```

### ChoreAssignments.GetEffectiveAvailability:missingHousehold#2

Authored path: `ChoreAssignments.GetEffectiveAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 25.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 114.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetEffectiveAvailability
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/availability/effective", person, requestId, session, until)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.GetEffectiveAvailability:missingResident#2

Authored path: `ChoreAssignments.GetEffectiveAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 25.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 114.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetEffectiveAvailability
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/availability/effective", person, requestId, session, until)
  view "(requester) may read scheduling details for (person) in (household)" with (household, person, requester)
  no HouseholdManaging._residents (household) has (person)
  HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.GetHouseholdOverview

Authored path: `ChoreAssignments.GetHouseholdOverview`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 102.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 115.

```reaction
when RequestBoundary.request (household, path: "/assignments/overview", requestId, session)
then
  Sessioning.use (session)
```

### ChoreAssignments.GetHouseholdOverview:denied#2

Authored path: `ChoreAssignments.GetHouseholdOverview`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 102.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 115.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetHouseholdOverview
where
  earlier, RequestBoundary.request (household, path: "/assignments/overview", requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.GetHouseholdOverview:missingHousehold#2

Authored path: `ChoreAssignments.GetHouseholdOverview`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 102.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 115.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetHouseholdOverview
where
  earlier, RequestBoundary.request (household, path: "/assignments/overview", requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.GetHouseholdOverview:overview#2

Authored path: `ChoreAssignments.GetHouseholdOverview`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 102.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 115.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetHouseholdOverview
where
  earlier, RequestBoundary.request (household, path: "/assignments/overview", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (requestId, residents: former "the scheduling overview of (household)" with (household))
```

### ChoreAssignments.GetMyTasks

Authored path: `ChoreAssignments.GetMyTasks`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 100.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 110.

```reaction
when RequestBoundary.request (from, household, mode, path: "/assignments/mine", requestId, session, until)
then
  Sessioning.use (session)
```

### ChoreAssignments.GetMyTasks:denied#2

Authored path: `ChoreAssignments.GetMyTasks`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 100.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 110.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetMyTasks
where
  earlier, RequestBoundary.request (from, household, mode, path: "/assignments/mine", requestId, session, until)
  HouseholdManaging._household (household)
  no view "(requester) lives in (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.GetMyTasks:invalidWindow#2

Authored path: `ChoreAssignments.GetMyTasks`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 100.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 110.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetMyTasks
where
  earlier, RequestBoundary.request (from, household, mode, path: "/assignments/mine", requestId, session, until)
  view "(requester) lives in (household)" with (household, requester)
  fromDate is assignmentDate (value: from)
  untilDate is assignmentDate (value: until)
  fromDate is at least untilDate
then
  RequestBoundary.respond (error: "SCHEDULE_WINDOW_INVALID", requestId)
```

### ChoreAssignments.GetMyTasks:missingHousehold#2

Authored path: `ChoreAssignments.GetMyTasks`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 100.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 110.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetMyTasks
where
  earlier, RequestBoundary.request (from, household, mode, path: "/assignments/mine", requestId, session, until)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.GetMyTasks:tasks#2

Authored path: `ChoreAssignments.GetMyTasks`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 100.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 110.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetMyTasks
where
  asOf is the current flow's instant
  earlier, RequestBoundary.request (from, household, mode, path: "/assignments/mine", requestId, session, until)
  view "(requester) lives in (household)" with (household, requester)
  fromDate is assignmentDate (value: from)
  untilDate is assignmentDate (value: until)
  fromDate is less than untilDate
then
  RequestBoundary.respond (requestId, tasks: former "the (mode) tasks of (person) in (household) from (from) until (until) at (asOf)" with (asOf, from: fromDate, household, mode, person: requester, until: untilDate))
```

### ChoreAssignments.GetSchedule

Authored path: `ChoreAssignments.GetSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 98.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 109.

```reaction
when RequestBoundary.request (from, household, path: "/assignments/schedule", requestId, session, until)
then
  Sessioning.use (session)
```

### ChoreAssignments.GetSchedule:denied#2

Authored path: `ChoreAssignments.GetSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 98.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 109.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetSchedule
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/schedule", requestId, session, until)
  HouseholdManaging._household (household)
  no view "(requester) lives in (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.GetSchedule:invalidWindow#2

Authored path: `ChoreAssignments.GetSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 98.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 109.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetSchedule
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/schedule", requestId, session, until)
  view "(requester) lives in (household)" with (household, requester)
  fromDate is assignmentDate (value: from)
  untilDate is assignmentDate (value: until)
  fromDate is at least untilDate
then
  RequestBoundary.respond (error: "SCHEDULE_WINDOW_INVALID", requestId)
```

### ChoreAssignments.GetSchedule:missingHousehold#2

Authored path: `ChoreAssignments.GetSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 98.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 109.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetSchedule
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/schedule", requestId, session, until)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.GetSchedule:schedule#2

Authored path: `ChoreAssignments.GetSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 98.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 109.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetSchedule
where
  asOf is the current flow's instant
  earlier, RequestBoundary.request (from, household, path: "/assignments/schedule", requestId, session, until)
  view "(requester) lives in (household)" with (household, requester)
  fromDate is assignmentDate (value: from)
  untilDate is assignmentDate (value: until)
  fromDate is less than untilDate
then
  RequestBoundary.respond (requestId, tasks: former "the schedule of (household) from (from) until (until) at (asOf)" with (asOf, from: fromDate, household, until: untilDate))
```

### ChoreAssignments.GetTotal

Authored path: `ChoreAssignments.GetTotal`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 111.

```reaction
when RequestBoundary.request (household, path: "/assignments/total", person, requestId, session)
then
  Sessioning.use (session)
```

### ChoreAssignments.GetTotal:denied#2

Authored path: `ChoreAssignments.GetTotal`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 111.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetTotal
where
  earlier, RequestBoundary.request (household, path: "/assignments/total", person, requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) may read scheduling details for (person) in (household)" with (household, person, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.GetTotal:missingHousehold#2

Authored path: `ChoreAssignments.GetTotal`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 111.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetTotal
where
  earlier, RequestBoundary.request (household, path: "/assignments/total", person, requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.GetTotal:missingResident#2

Authored path: `ChoreAssignments.GetTotal`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 111.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetTotal
where
  earlier, RequestBoundary.request (household, path: "/assignments/total", person, requestId, session)
  view "(requester) may read scheduling details for (person) in (household)" with (household, person, requester)
  no HouseholdManaging._residents (household) has (person)
  HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.GetTotal:total#2

Authored path: `ChoreAssignments.GetTotal`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 111.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.GetTotal
where
  earlier, RequestBoundary.request (household, path: "/assignments/total", person, requestId, session)
  view "(requester) may read scheduling details for (person) in (household)" with (household, person, requester)
  HouseholdManaging._residents (household) has (person)
  TaskScheduling._workload (group: household, person) has (workload)
then
  RequestBoundary.respond (requestId, workload)
```

### ChoreAssignments.RemoveAvailability

Authored path: `ChoreAssignments.RemoveAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 33.

```reaction
when RequestBoundary.request (availability, household, path: "/assignments/availability/remove", person, requestId, session)
then
  Sessioning.use (session)
```

### ChoreAssignments.RemoveAvailability:denied#2

Authored path: `ChoreAssignments.RemoveAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 33.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RemoveAvailability
where
  earlier, RequestBoundary.request (availability, household, path: "/assignments/availability/remove", person, requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) may set availability for (person) in (household)" with (household, person, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.RemoveAvailability:missingAvailability#2

Authored path: `ChoreAssignments.RemoveAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 33.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RemoveAvailability
where
  earlier, RequestBoundary.request (availability, household, path: "/assignments/availability/remove", person, requestId, session)
  view "(requester) may set availability for (person) in (household)" with (household, person, requester)
  HouseholdManaging._residents (household) has (person)
  no TaskScheduling._availability (group: household, person) has (availability)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.RemoveAvailability:missingHousehold#2

Authored path: `ChoreAssignments.RemoveAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 33.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RemoveAvailability
where
  earlier, RequestBoundary.request (availability, household, path: "/assignments/availability/remove", person, requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.RemoveAvailability:missingResident#2

Authored path: `ChoreAssignments.RemoveAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 33.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RemoveAvailability
where
  earlier, RequestBoundary.request (availability, household, path: "/assignments/availability/remove", person, requestId, session)
  view "(requester) may set availability for (person) in (household)" with (household, person, requester)
  no HouseholdManaging._residents (household) has (person)
  HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.RemoveAvailability:removed#2

Authored path: `ChoreAssignments.RemoveAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 33.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RemoveAvailability
where
  earlier, RequestBoundary.request (availability, household, path: "/assignments/availability/remove", person, requestId, session)
  view "(requester) may set availability for (person) in (household)" with (household, person, requester)
  HouseholdManaging._residents (household) has (person)
  TaskScheduling._availability (group: household, person) has (availability)
then
  TaskScheduling.removeAvailability (availability)
```

### ChoreAssignments.RemoveAvailability:removed#3

Authored path: `ChoreAssignments.RemoveAvailability`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 29.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 33.

```reaction
when TaskScheduling.removeAvailability (availability, freed), asked by ChoreAssignments.RemoveAvailability:removed#2
where
  earlier, RequestBoundary.request (availability, household, path: "/assignments/availability/remove", person, requestId, session)
then
  RequestBoundary.respond (freed, requestId)
```

### ChoreAssignments.RemoveAvailabilityRule

Authored path: `ChoreAssignments.RemoveAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 36.

```reaction
when RequestBoundary.request (household, path: "/assignments/availability/rules/remove", person, requestId, rule, session)
then
  Sessioning.use (session)
```

### ChoreAssignments.RemoveAvailabilityRule:changedLegacyRule#2

Authored path: `ChoreAssignments.RemoveAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 36.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RemoveAvailabilityRule
where
  earlier, RequestBoundary.request (household, path: "/assignments/availability/rules/remove", person, requestId, rule, session)
  view "(requester) may set availability for (person) in (household)" with (household, person, requester)
  HouseholdManaging._residents (household) has (person)
  no AvailabilityTracking._rules (group: household, person) has (rule)
then
  TaskScheduling.removeAvailabilityRule (group: household, person, rule)
```

### ChoreAssignments.RemoveAvailabilityRule:changedLegacyRule#3

Authored path: `ChoreAssignments.RemoveAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 36.

```reaction
when TaskScheduling.removeAvailabilityRule (group: household, person, rule, freed), asked by ChoreAssignments.RemoveAvailabilityRule:changedLegacyRule#2
where
  earlier, RequestBoundary.request (household, path: "/assignments/availability/rules/remove", person, requestId, rule, session)
then
  RequestBoundary.respond (freed, requestId)
```

### ChoreAssignments.RemoveAvailabilityRule:denied#2

Authored path: `ChoreAssignments.RemoveAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 36.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RemoveAvailabilityRule
where
  earlier, RequestBoundary.request (household, path: "/assignments/availability/rules/remove", person, requestId, rule, session)
  HouseholdManaging._household (household)
  no view "(requester) may set availability for (person) in (household)" with (household, person, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.RemoveAvailabilityRule:missingHousehold#2

Authored path: `ChoreAssignments.RemoveAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 36.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RemoveAvailabilityRule
where
  earlier, RequestBoundary.request (household, path: "/assignments/availability/rules/remove", person, requestId, rule, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.RemoveAvailabilityRule:missingResident#2

Authored path: `ChoreAssignments.RemoveAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 36.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RemoveAvailabilityRule
where
  earlier, RequestBoundary.request (household, path: "/assignments/availability/rules/remove", person, requestId, rule, session)
  view "(requester) may set availability for (person) in (household)" with (household, person, requester)
  no HouseholdManaging._residents (household) has (person)
  HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.RemoveAvailabilityRule:removedRule#2

Authored path: `ChoreAssignments.RemoveAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 36.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RemoveAvailabilityRule
where
  earlier, RequestBoundary.request (household, path: "/assignments/availability/rules/remove", person, requestId, rule, session)
  view "(requester) may set availability for (person) in (household)" with (household, person, requester)
  HouseholdManaging._residents (household) has (person)
  AvailabilityTracking._rules (group: household, person) has (rule)
then
  AvailabilityTracking.remove (group: household, person, rule)
```

### ChoreAssignments.RemoveAvailabilityRule:removedRule#3

Authored path: `ChoreAssignments.RemoveAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 36.

```reaction
when AvailabilityTracking.remove (group: household, person, rule), asked by ChoreAssignments.RemoveAvailabilityRule:removedRule#2
where
  earlier, RequestBoundary.request (household, path: "/assignments/availability/rules/remove", person, requestId, rule, session)
then
  RequestBoundary.respond (freed: [], requestId)
```

### ChoreAssignments.RemoveTask

Authored path: `ChoreAssignments.RemoveTask`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 54.

```reaction
when RequestBoundary.request (household, path: "/assignments/tasks/remove", requestId, session, task)
then
  Sessioning.use (session)
```

### ChoreAssignments.RemoveTask:changed#2

Authored path: `ChoreAssignments.RemoveTask`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 54.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RemoveTask
where
  earlier, RequestBoundary.request (household, path: "/assignments/tasks/remove", requestId, session, task)
  view "(requester) oversees (household)" with (household, requester)
  view "(task) is an incomplete task in (household)" with (household, task)
then
  TaskScheduling.remove (task)
```

### ChoreAssignments.RemoveTask:changed#3

Authored path: `ChoreAssignments.RemoveTask`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 54.

```reaction
when TaskScheduling.remove (task), asked by ChoreAssignments.RemoveTask:changed#2
where
  earlier, RequestBoundary.request (household, path: "/assignments/tasks/remove", requestId, session, task)
then
  RequestBoundary.respond (requestId, task)
```

### ChoreAssignments.RemoveTask:completedTask#2

Authored path: `ChoreAssignments.RemoveTask`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 54.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RemoveTask
where
  earlier, RequestBoundary.request (household, path: "/assignments/tasks/remove", requestId, session, task)
  view "(requester) oversees (household)" with (household, requester)
  TaskScheduling._get (task) has (group: household)
  no view "(task) is an incomplete task in (household)" with (household, task)
then
  RequestBoundary.respond (error: "TASK_STATUS_CONFLICT", requestId)
```

### ChoreAssignments.RemoveTask:denied#2

Authored path: `ChoreAssignments.RemoveTask`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 54.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RemoveTask
where
  earlier, RequestBoundary.request (household, path: "/assignments/tasks/remove", requestId, session, task)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.RemoveTask:missingHousehold#2

Authored path: `ChoreAssignments.RemoveTask`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 54.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RemoveTask
where
  earlier, RequestBoundary.request (household, path: "/assignments/tasks/remove", requestId, session, task)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.RemoveTask:missingTask#2

Authored path: `ChoreAssignments.RemoveTask`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 54.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RemoveTask
where
  earlier, RequestBoundary.request (household, path: "/assignments/tasks/remove", requestId, session, task)
  view "(requester) oversees (household)" with (household, requester)
  no TaskScheduling._get (task) has (group: household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.RemoveTaskSeries

Authored path: `ChoreAssignments.RemoveTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 59.

```reaction
when RequestBoundary.request (household, path: "/assignments/tasks/series/remove", requestId, rule, session)
then
  Sessioning.use (session)
```

### ChoreAssignments.RemoveTaskSeries:denied#2

Authored path: `ChoreAssignments.RemoveTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 59.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RemoveTaskSeries
where
  earlier, RequestBoundary.request (household, path: "/assignments/tasks/series/remove", requestId, rule, session)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.RemoveTaskSeries:missingHousehold#2

Authored path: `ChoreAssignments.RemoveTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 59.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RemoveTaskSeries
where
  earlier, RequestBoundary.request (household, path: "/assignments/tasks/series/remove", requestId, rule, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.RemoveTaskSeries:removedSeries#2

Authored path: `ChoreAssignments.RemoveTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 59.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RemoveTaskSeries
where
  earlier, RequestBoundary.request (household, path: "/assignments/tasks/series/remove", requestId, rule, session)
  view "(requester) oversees (household)" with (household, requester)
then
  TaskScheduling.removeTaskSeries (group: household, rule)
```

### ChoreAssignments.RemoveTaskSeries:removedSeries#3

Authored path: `ChoreAssignments.RemoveTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 59.

```reaction
when TaskScheduling.removeTaskSeries (group: household, rule), asked by ChoreAssignments.RemoveTaskSeries:removedSeries#2
where
  earlier, RequestBoundary.request (household, path: "/assignments/tasks/series/remove", requestId, rule, session)
then
  RequestBoundary.respond (requestId, rule)
```

### ChoreAssignments.Reset

Authored path: `ChoreAssignments.Reset`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 72.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 77.

```reaction
when RequestBoundary.request (from, household, path: "/assignments/reset", requestId, session, until)
then
  Sessioning.use (session)
```

### ChoreAssignments.Reset:denied#2

Authored path: `ChoreAssignments.Reset`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 72.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 77.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.Reset
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/reset", requestId, session, until)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.Reset:missingHousehold#2

Authored path: `ChoreAssignments.Reset`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 72.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 77.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.Reset
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/reset", requestId, session, until)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.Reset:reset#2

Authored path: `ChoreAssignments.Reset`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 72.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 77.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.Reset
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/reset", requestId, session, until)
  view "(requester) oversees (household)" with (household, requester)
  fromDate is assignmentDate (value: from)
  untilDate is assignmentDate (value: until)
then
  TaskScheduling.reset (from: fromDate, group: household, until: untilDate)
```

### ChoreAssignments.Reset:reset#3

Authored path: `ChoreAssignments.Reset`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 72.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 77.

```reaction
when TaskScheduling.reset (from: fromDate, group: household, until: untilDate, cleared), asked by ChoreAssignments.Reset:reset#2
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/reset", requestId, session, until)
then
  RequestBoundary.respond (cleared, requestId)
```

### ChoreAssignments.ResidentRemoved

Authored path: `ChoreAssignments.ResidentRemoved`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 11.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 23.

```reaction
when HouseholdManaging.removeResident (household, person)
where
  no HouseholdManaging._residents (household) has (person)
then
  TaskScheduling.removePerson (group: household, person)
```

### ChoreAssignments.ResidentRemoved#2

Authored path: `ChoreAssignments.ResidentRemoved`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 11.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 23.

```reaction
when TaskScheduling.removePerson (group: household, person), asked by ChoreAssignments.ResidentRemoved
then
  AvailabilityTracking.removePerson (group: household, person)
```

### ChoreAssignments.RetryResidentCleanup

Authored path: `ChoreAssignments.RetryResidentCleanup`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 13.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 16.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 23.

```reaction
when RequestBoundary.request (household, path: "/assignments/residents/cleanup", person, requestId, session)
then
  Sessioning.use (session)
```

### ChoreAssignments.RetryResidentCleanup:cleaned#2

Authored path: `ChoreAssignments.RetryResidentCleanup`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 13.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 16.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 23.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RetryResidentCleanup
where
  earlier, RequestBoundary.request (household, path: "/assignments/residents/cleanup", person, requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  no HouseholdManaging._residents (household) has (person)
then
  ChorePreferring.clearPerson (group: household, person)
```

### ChoreAssignments.RetryResidentCleanup:cleaned#3

Authored path: `ChoreAssignments.RetryResidentCleanup`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 13.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 16.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 23.

```reaction
when ChorePreferring.clearPerson (group: household, person), asked by ChoreAssignments.RetryResidentCleanup:cleaned#2
then
  TaskScheduling.removePerson (group: household, person)
```

### ChoreAssignments.RetryResidentCleanup:cleaned#4

Authored path: `ChoreAssignments.RetryResidentCleanup`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 13.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 16.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 23.

```reaction
when TaskScheduling.removePerson (group: household, person, freed), asked by ChoreAssignments.RetryResidentCleanup:cleaned#3
then
  AvailabilityTracking.removePerson (group: household, person)
```

### ChoreAssignments.RetryResidentCleanup:cleaned#5

Authored path: `ChoreAssignments.RetryResidentCleanup`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 13.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 16.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 23.

```reaction
when AvailabilityTracking.removePerson (group: household, person), asked by ChoreAssignments.RetryResidentCleanup:cleaned#4
where
  earlier, TaskScheduling.removePerson (group: household, person, freed), asked by ChoreAssignments.RetryResidentCleanup:cleaned#3
  earlier, RequestBoundary.request (household, path: "/assignments/residents/cleanup", person, requestId, session)
then
  RequestBoundary.respond (freed, requestId)
```

### ChoreAssignments.RetryResidentCleanup:denied#2

Authored path: `ChoreAssignments.RetryResidentCleanup`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 13.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 16.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 23.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RetryResidentCleanup
where
  earlier, RequestBoundary.request (household, path: "/assignments/residents/cleanup", person, requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.RetryResidentCleanup:missingHousehold#2

Authored path: `ChoreAssignments.RetryResidentCleanup`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 13.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 16.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 23.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RetryResidentCleanup
where
  earlier, RequestBoundary.request (household, path: "/assignments/residents/cleanup", person, requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.RetryResidentCleanup:stillResident#2

Authored path: `ChoreAssignments.RetryResidentCleanup`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 13.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 16.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 23.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.RetryResidentCleanup
where
  earlier, RequestBoundary.request (household, path: "/assignments/residents/cleanup", person, requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  HouseholdManaging._residents (household) has (person)
then
  RequestBoundary.respond (error: "RESIDENT_STILL_PRESENT", requestId)
```

### ChoreAssignments.SetAvailabilityException

Authored path: `ChoreAssignments.SetAvailabilityException`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 37.

```reaction
when RequestBoundary.request (date, endDayOffset, endTime, household, kind, path: "/assignments/availability/occurrence", person, removed, requestId, rule, session, startTime)
then
  Sessioning.use (session)
```

### ChoreAssignments.SetAvailabilityException:changedLegacyRule#2

Authored path: `ChoreAssignments.SetAvailabilityException`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 37.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.SetAvailabilityException
where
  earlier, RequestBoundary.request (date, endDayOffset, endTime, household, kind, path: "/assignments/availability/occurrence", person, removed, requestId, rule, session, startTime)
  view "(requester) may set availability for (person) in (household)" with (household, person, requester)
  HouseholdManaging._residents (household) has (person)
  no AvailabilityTracking._rules (group: household, person) has (rule)
then
  TaskScheduling.setAvailabilityException (date, endDayOffset, endTime, group: household, kind, person, removed, rule, startTime)
```

### ChoreAssignments.SetAvailabilityException:changedLegacyRule#3

Authored path: `ChoreAssignments.SetAvailabilityException`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 37.

```reaction
when TaskScheduling.setAvailabilityException (date, endDayOffset, endTime, group: household, kind, person, removed, rule, startTime, freed), asked by ChoreAssignments.SetAvailabilityException:changedLegacyRule#2
where
  earlier, RequestBoundary.request (date, endDayOffset, endTime, household, kind, path: "/assignments/availability/occurrence", person, removed, requestId, rule, session, startTime)
then
  RequestBoundary.respond (freed, requestId)
```

### ChoreAssignments.SetAvailabilityException:changedOccurrence#2

Authored path: `ChoreAssignments.SetAvailabilityException`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 37.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.SetAvailabilityException
where
  earlier, RequestBoundary.request (date, endDayOffset, endTime, household, kind, path: "/assignments/availability/occurrence", person, removed, requestId, rule, session, startTime)
  view "(requester) may set availability for (person) in (household)" with (household, person, requester)
  HouseholdManaging._residents (household) has (person)
  AvailabilityTracking._rules (group: household, person) has (rule)
then
  AvailabilityTracking.setException (date, endDayOffset, endTime, group: household, kind, person, removed, rule, startTime)
```

### ChoreAssignments.SetAvailabilityException:changedOccurrence#3

Authored path: `ChoreAssignments.SetAvailabilityException`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 37.

```reaction
when AvailabilityTracking.setException (date, endDayOffset, endTime, group: household, kind, person, removed, rule, startTime), asked by ChoreAssignments.SetAvailabilityException:changedOccurrence#2
where
  earlier, RequestBoundary.request (date, endDayOffset, endTime, household, kind, path: "/assignments/availability/occurrence", person, removed, requestId, rule, session, startTime)
then
  RequestBoundary.respond (freed: [], requestId)
```

### ChoreAssignments.SetAvailabilityException:denied#2

Authored path: `ChoreAssignments.SetAvailabilityException`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 37.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.SetAvailabilityException
where
  earlier, RequestBoundary.request (date, endDayOffset, endTime, household, kind, path: "/assignments/availability/occurrence", person, removed, requestId, rule, session, startTime)
  HouseholdManaging._household (household)
  no view "(requester) may set availability for (person) in (household)" with (household, person, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.SetAvailabilityException:missingHousehold#2

Authored path: `ChoreAssignments.SetAvailabilityException`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 37.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.SetAvailabilityException
where
  earlier, RequestBoundary.request (date, endDayOffset, endTime, household, kind, path: "/assignments/availability/occurrence", person, removed, requestId, rule, session, startTime)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.SetAvailabilityException:missingResident#2

Authored path: `ChoreAssignments.SetAvailabilityException`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 37.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.SetAvailabilityException
where
  earlier, RequestBoundary.request (date, endDayOffset, endTime, household, kind, path: "/assignments/availability/occurrence", person, removed, requestId, rule, session, startTime)
  view "(requester) may set availability for (person) in (household)" with (household, person, requester)
  no HouseholdManaging._residents (household) has (person)
  HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.SetSchedule

Authored path: `ChoreAssignments.SetSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 82.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 89.

```reaction
when RequestBoundary.request (entries, household, path: "/assignments/set", requestId, session)
then
  Sessioning.use (session)
```

### ChoreAssignments.SetSchedule:assigned#2

Authored path: `ChoreAssignments.SetSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 82.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 89.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.SetSchedule
where
  earlier, RequestBoundary.request (entries, household, path: "/assignments/set", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  people is assignmentPeople (entries)
  HouseholdManaging._allResidents (household, people) has (all: true)
  TaskScheduling._assignmentTasks (group: household) has (tasks)
  (from: fromDate, until: untilDate) is assignmentWindow (entries, tasks)
  TaskScheduling._availabilityPeriodsForGroup (from: fromDate, group: household, until: untilDate) has (periods: legacyPeriods)
  AvailabilityTracking._availabilityPeriodsForGroup (from: fromDate, group: household, until: untilDate) has (periods: trackedPeriods)
  eligible is eligibleAssignmentRows (entries, from: fromDate, legacyPeriods, tasks, trackedPeriods, until: untilDate)
then
  TaskScheduling.setSchedule (eligible, entries, group: household)
```

### ChoreAssignments.SetSchedule:assigned#3

Authored path: `ChoreAssignments.SetSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 82.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 89.

```reaction
when TaskScheduling.setSchedule (eligible, entries, group: household, result.entries: updated), asked by ChoreAssignments.SetSchedule:assigned#2
where
  earlier, RequestBoundary.request (entries, household, path: "/assignments/set", requestId, session)
then
  RequestBoundary.respond (entries: updated, requestId)
```

### ChoreAssignments.SetSchedule:denied#2

Authored path: `ChoreAssignments.SetSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 82.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 89.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.SetSchedule
where
  earlier, RequestBoundary.request (entries, household, path: "/assignments/set", requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.SetSchedule:missingAssignee#2

Authored path: `ChoreAssignments.SetSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 82.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 89.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.SetSchedule
where
  earlier, RequestBoundary.request (entries, household, path: "/assignments/set", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  people is assignmentPeople (entries)
  HouseholdManaging._allResidents (household, people) has (all: false)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.SetSchedule:missingHousehold#2

Authored path: `ChoreAssignments.SetSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 82.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 89.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.SetSchedule
where
  earlier, RequestBoundary.request (entries, household, path: "/assignments/set", requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.SkipTaskOccurrence

Authored path: `ChoreAssignments.SkipTaskOccurrence`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 60.

```reaction
when RequestBoundary.request (date, household, path: "/assignments/tasks/series/skip", requestId, rule, session)
then
  Sessioning.use (session)
```

### ChoreAssignments.SkipTaskOccurrence:denied#2

Authored path: `ChoreAssignments.SkipTaskOccurrence`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 60.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.SkipTaskOccurrence
where
  earlier, RequestBoundary.request (date, household, path: "/assignments/tasks/series/skip", requestId, rule, session)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.SkipTaskOccurrence:missingHousehold#2

Authored path: `ChoreAssignments.SkipTaskOccurrence`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 60.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.SkipTaskOccurrence
where
  earlier, RequestBoundary.request (date, household, path: "/assignments/tasks/series/skip", requestId, rule, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.SkipTaskOccurrence:skippedOccurrence#2

Authored path: `ChoreAssignments.SkipTaskOccurrence`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 60.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.SkipTaskOccurrence
where
  earlier, RequestBoundary.request (date, household, path: "/assignments/tasks/series/skip", requestId, rule, session)
  view "(requester) oversees (household)" with (household, requester)
then
  TaskScheduling.skipTaskOccurrence (date, group: household, rule)
```

### ChoreAssignments.SkipTaskOccurrence:skippedOccurrence#3

Authored path: `ChoreAssignments.SkipTaskOccurrence`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 60.

```reaction
when TaskScheduling.skipTaskOccurrence (date, group: household, rule), asked by ChoreAssignments.SkipTaskOccurrence:skippedOccurrence#2
where
  earlier, RequestBoundary.request (date, household, path: "/assignments/tasks/series/skip", requestId, rule, session)
then
  RequestBoundary.respond (date, requestId, rule)
```

### ChoreAssignments.UpdateAvailabilityRule

Authored path: `ChoreAssignments.UpdateAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 35.

```reaction
when RequestBoundary.request (endDayOffset, endTime, firstDate, household, kind, path: "/assignments/availability/rules/update", person, recurrence, requestId, rule, session, startTime, throughDate, timeZone)
then
  Sessioning.use (session)
```

### ChoreAssignments.UpdateAvailabilityRule:changedLegacyRule#2

Authored path: `ChoreAssignments.UpdateAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 35.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateAvailabilityRule
where
  earlier, RequestBoundary.request (endDayOffset, endTime, firstDate, household, kind, path: "/assignments/availability/rules/update", person, recurrence, requestId, rule, session, startTime, throughDate, timeZone)
  view "(requester) may set availability for (person) in (household)" with (household, person, requester)
  HouseholdManaging._residents (household) has (person)
  no AvailabilityTracking._rules (group: household, person) has (rule)
  endDate is optionalLocalDate (value: throughDate)
then
  TaskScheduling.updateAvailabilityRule (endDayOffset, endTime, firstDate, group: household, kind, person, recurrence, rule, startTime, throughDate: endDate, timeZone)
```

### ChoreAssignments.UpdateAvailabilityRule:changedLegacyRule#3

Authored path: `ChoreAssignments.UpdateAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 35.

```reaction
when TaskScheduling.updateAvailabilityRule (endDayOffset, endTime, firstDate, group: household, kind, person, recurrence, rule, startTime, throughDate: endDate, timeZone, freed), asked by ChoreAssignments.UpdateAvailabilityRule:changedLegacyRule#2
where
  earlier, RequestBoundary.request (endDayOffset, endTime, firstDate, household, kind, path: "/assignments/availability/rules/update", person, recurrence, requestId, rule, session, startTime, throughDate, timeZone)
then
  RequestBoundary.respond (freed, requestId)
```

### ChoreAssignments.UpdateAvailabilityRule:denied#2

Authored path: `ChoreAssignments.UpdateAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 35.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateAvailabilityRule
where
  earlier, RequestBoundary.request (endDayOffset, endTime, firstDate, household, kind, path: "/assignments/availability/rules/update", person, recurrence, requestId, rule, session, startTime, throughDate, timeZone)
  HouseholdManaging._household (household)
  no view "(requester) may set availability for (person) in (household)" with (household, person, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.UpdateAvailabilityRule:missingHousehold#2

Authored path: `ChoreAssignments.UpdateAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 35.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateAvailabilityRule
where
  earlier, RequestBoundary.request (endDayOffset, endTime, firstDate, household, kind, path: "/assignments/availability/rules/update", person, recurrence, requestId, rule, session, startTime, throughDate, timeZone)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.UpdateAvailabilityRule:missingResident#2

Authored path: `ChoreAssignments.UpdateAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 35.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateAvailabilityRule
where
  earlier, RequestBoundary.request (endDayOffset, endTime, firstDate, household, kind, path: "/assignments/availability/rules/update", person, recurrence, requestId, rule, session, startTime, throughDate, timeZone)
  view "(requester) may set availability for (person) in (household)" with (household, person, requester)
  no HouseholdManaging._residents (household) has (person)
  HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.UpdateAvailabilityRule:updatedRule#2

Authored path: `ChoreAssignments.UpdateAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 35.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateAvailabilityRule
where
  earlier, RequestBoundary.request (endDayOffset, endTime, firstDate, household, kind, path: "/assignments/availability/rules/update", person, recurrence, requestId, rule, session, startTime, throughDate, timeZone)
  view "(requester) may set availability for (person) in (household)" with (household, person, requester)
  HouseholdManaging._residents (household) has (person)
  AvailabilityTracking._rules (group: household, person) has (rule)
  endDate is optionalLocalDate (value: throughDate)
then
  AvailabilityTracking.update (endDayOffset, endTime, firstDate, group: household, kind, person, recurrence, rule, startTime, throughDate: endDate, timeZone)
```

### ChoreAssignments.UpdateAvailabilityRule:updatedRule#3

Authored path: `ChoreAssignments.UpdateAvailabilityRule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 21.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 35.

```reaction
when AvailabilityTracking.update (endDayOffset, endTime, firstDate, group: household, kind, person, recurrence, rule, startTime, throughDate: endDate, timeZone), asked by ChoreAssignments.UpdateAvailabilityRule:updatedRule#2
where
  earlier, RequestBoundary.request (endDayOffset, endTime, firstDate, household, kind, path: "/assignments/availability/rules/update", person, recurrence, requestId, rule, session, startTime, throughDate, timeZone)
then
  RequestBoundary.respond (freed: [], requestId)
```

### ChoreAssignments.UpdateDeadline

Authored path: `ChoreAssignments.UpdateDeadline`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 55.

```reaction
when RequestBoundary.request (deadline, household, path: "/assignments/tasks/deadline", requestId, session, task)
then
  Sessioning.use (session)
```

### ChoreAssignments.UpdateDeadline:changed#2

Authored path: `ChoreAssignments.UpdateDeadline`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 55.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateDeadline
where
  earlier, RequestBoundary.request (deadline, household, path: "/assignments/tasks/deadline", requestId, session, task)
  view "(requester) oversees (household)" with (household, requester)
  view "(task) is an incomplete task in (household)" with (household, task)
  timing is assignmentDate (value: deadline)
then
  TaskScheduling.updateDeadline (deadline: timing, task)
```

### ChoreAssignments.UpdateDeadline:changed#3

Authored path: `ChoreAssignments.UpdateDeadline`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 55.

```reaction
when TaskScheduling.updateDeadline (deadline: timing, task), asked by ChoreAssignments.UpdateDeadline:changed#2
where
  earlier, RequestBoundary.request (deadline, household, path: "/assignments/tasks/deadline", requestId, session, task)
then
  RequestBoundary.respond (requestId, task)
```

### ChoreAssignments.UpdateDeadline:completedTask#2

Authored path: `ChoreAssignments.UpdateDeadline`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 55.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateDeadline
where
  earlier, RequestBoundary.request (deadline, household, path: "/assignments/tasks/deadline", requestId, session, task)
  view "(requester) oversees (household)" with (household, requester)
  TaskScheduling._get (task) has (group: household)
  no view "(task) is an incomplete task in (household)" with (household, task)
then
  RequestBoundary.respond (error: "TASK_STATUS_CONFLICT", requestId)
```

### ChoreAssignments.UpdateDeadline:denied#2

Authored path: `ChoreAssignments.UpdateDeadline`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 55.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateDeadline
where
  earlier, RequestBoundary.request (deadline, household, path: "/assignments/tasks/deadline", requestId, session, task)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.UpdateDeadline:missingHousehold#2

Authored path: `ChoreAssignments.UpdateDeadline`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 55.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateDeadline
where
  earlier, RequestBoundary.request (deadline, household, path: "/assignments/tasks/deadline", requestId, session, task)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.UpdateDeadline:missingTask#2

Authored path: `ChoreAssignments.UpdateDeadline`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 55.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateDeadline
where
  earlier, RequestBoundary.request (deadline, household, path: "/assignments/tasks/deadline", requestId, session, task)
  view "(requester) oversees (household)" with (household, requester)
  no TaskScheduling._get (task) has (group: household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.UpdateInterval

Authored path: `ChoreAssignments.UpdateInterval`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 56.

```reaction
when RequestBoundary.request (household, interval, path: "/assignments/tasks/interval", requestId, session, task)
then
  Sessioning.use (session)
```

### ChoreAssignments.UpdateInterval:changed#2

Authored path: `ChoreAssignments.UpdateInterval`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 56.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateInterval
where
  earlier, RequestBoundary.request (household, interval, path: "/assignments/tasks/interval", requestId, session, task)
  view "(requester) oversees (household)" with (household, requester)
  view "(task) is an incomplete task in (household)" with (household, task)
  timing is assignmentInterval (value: interval)
  (from, until) is intervalCheckWindow (interval: timing)
  HouseholdManaging._eligiblePeople (household) has (people)
  TaskScheduling._availabilityPeriodsForGroup (from, group: household, until) has (periods: legacyPeriods)
  AvailabilityTracking._availabilityPeriodsForGroup (from, group: household, until) has (periods: trackedPeriods)
  availability is scheduleCoverage (from, legacyPeriods, people, trackedPeriods, until)
then
  TaskScheduling.updateInterval (availability, interval: timing, task)
```

### ChoreAssignments.UpdateInterval:changed#3

Authored path: `ChoreAssignments.UpdateInterval`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 56.

```reaction
when TaskScheduling.updateInterval (availability, interval: timing, task), asked by ChoreAssignments.UpdateInterval:changed#2
where
  earlier, RequestBoundary.request (household, interval, path: "/assignments/tasks/interval", requestId, session, task)
then
  RequestBoundary.respond (requestId, task)
```

### ChoreAssignments.UpdateInterval:completedTask#2

Authored path: `ChoreAssignments.UpdateInterval`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 56.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateInterval
where
  earlier, RequestBoundary.request (household, interval, path: "/assignments/tasks/interval", requestId, session, task)
  view "(requester) oversees (household)" with (household, requester)
  TaskScheduling._get (task) has (group: household)
  no view "(task) is an incomplete task in (household)" with (household, task)
then
  RequestBoundary.respond (error: "TASK_STATUS_CONFLICT", requestId)
```

### ChoreAssignments.UpdateInterval:denied#2

Authored path: `ChoreAssignments.UpdateInterval`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 56.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateInterval
where
  earlier, RequestBoundary.request (household, interval, path: "/assignments/tasks/interval", requestId, session, task)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.UpdateInterval:missingHousehold#2

Authored path: `ChoreAssignments.UpdateInterval`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 56.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateInterval
where
  earlier, RequestBoundary.request (household, interval, path: "/assignments/tasks/interval", requestId, session, task)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.UpdateInterval:missingTask#2

Authored path: `ChoreAssignments.UpdateInterval`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 56.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateInterval
where
  earlier, RequestBoundary.request (household, interval, path: "/assignments/tasks/interval", requestId, session, task)
  view "(requester) oversees (household)" with (household, requester)
  no TaskScheduling._get (task) has (group: household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.UpdateTaskSeries

Authored path: `ChoreAssignments.UpdateTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 58.

```reaction
when RequestBoundary.request (chore, deadline, defaultAssignee, firstDate, household, interval, path: "/assignments/tasks/series/update", requestId, rule, session, throughDate, timeZone)
then
  Sessioning.use (session)
```

### ChoreAssignments.UpdateTaskSeries:denied#2

Authored path: `ChoreAssignments.UpdateTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 58.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateTaskSeries
where
  earlier, RequestBoundary.request (chore, deadline, defaultAssignee, firstDate, household, interval, path: "/assignments/tasks/series/update", requestId, rule, session, throughDate, timeZone)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.UpdateTaskSeries:missingAssignee#2

Authored path: `ChoreAssignments.UpdateTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 58.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateTaskSeries
where
  earlier, RequestBoundary.request (chore, deadline, defaultAssignee, firstDate, household, interval, path: "/assignments/tasks/series/update", requestId, rule, session, throughDate, timeZone)
  view "(requester) oversees (household)" with (household, requester)
  people is optionalAssignee (person: defaultAssignee)
  HouseholdManaging._allResidents (household, people) has (all: false)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.UpdateTaskSeries:missingChore#2

Authored path: `ChoreAssignments.UpdateTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 58.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateTaskSeries
where
  earlier, RequestBoundary.request (chore, deadline, defaultAssignee, firstDate, household, interval, path: "/assignments/tasks/series/update", requestId, rule, session, throughDate, timeZone)
  view "(requester) oversees (household)" with (household, requester)
  no view "(chore) has a valid category in (household)" with (chore, household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.UpdateTaskSeries:missingHousehold#2

Authored path: `ChoreAssignments.UpdateTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 58.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateTaskSeries
where
  earlier, RequestBoundary.request (chore, deadline, defaultAssignee, firstDate, household, interval, path: "/assignments/tasks/series/update", requestId, rule, session, throughDate, timeZone)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.UpdateTaskSeries:updatedSeries#2

Authored path: `ChoreAssignments.UpdateTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 58.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.UpdateTaskSeries
where
  earlier, RequestBoundary.request (chore, deadline, defaultAssignee, firstDate, household, interval, path: "/assignments/tasks/series/update", requestId, rule, session, throughDate, timeZone)
  view "(requester) oversees (household)" with (household, requester)
  view "(chore) has a valid category in (household)" with (chore, household) has (category, difficulty: weight)
  people is optionalAssignee (person: defaultAssignee)
  HouseholdManaging._allResidents (household, people) has (all: true)
then
  TaskScheduling.updateTaskSeries (category, deadline, defaultAssignee, firstDate, group: household, interval, item: chore, rule, throughDate, timeZone, weight)
```

### ChoreAssignments.UpdateTaskSeries:updatedSeries#3

Authored path: `ChoreAssignments.UpdateTaskSeries`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 46.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 58.

```reaction
when TaskScheduling.updateTaskSeries (category, deadline, defaultAssignee, firstDate, group: household, interval, item: chore, rule, throughDate, timeZone, weight), asked by ChoreAssignments.UpdateTaskSeries:updatedSeries#2
where
  earlier, RequestBoundary.request (chore, deadline, defaultAssignee, firstDate, household, interval, path: "/assignments/tasks/series/update", requestId, rule, session, throughDate, timeZone)
then
  RequestBoundary.respond (requestId, rule)
```

### ChoreAssignments.WeeklyAutoSchedule

Authored path: `ChoreAssignments.WeeklyAutoSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 66.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 76.

```reaction
when RequestBoundary.request (from, household, path: "/assignments/weekly", requestId, session, until)
then
  Sessioning.use (session)
```

### ChoreAssignments.WeeklyAutoSchedule:denied#2

Authored path: `ChoreAssignments.WeeklyAutoSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 66.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 76.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.WeeklyAutoSchedule
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/weekly", requestId, session, until)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### ChoreAssignments.WeeklyAutoSchedule:invalidWindow#2

Authored path: `ChoreAssignments.WeeklyAutoSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 66.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 76.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.WeeklyAutoSchedule
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/weekly", requestId, session, until)
  view "(requester) oversees (household)" with (household, requester)
  fromDate is assignmentDate (value: from)
  untilDate is assignmentDate (value: until)
  fromDate is at least untilDate
then
  RequestBoundary.respond (error: "SCHEDULE_WINDOW_INVALID", requestId)
```

### ChoreAssignments.WeeklyAutoSchedule:missingHousehold#2

Authored path: `ChoreAssignments.WeeklyAutoSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 66.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 76.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.WeeklyAutoSchedule
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/weekly", requestId, session, until)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### ChoreAssignments.WeeklyAutoSchedule:scheduled#2

Authored path: `ChoreAssignments.WeeklyAutoSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 66.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 76.

```reaction
when Sessioning.use (session, subject: requester), asked by ChoreAssignments.WeeklyAutoSchedule
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/weekly", requestId, session, until)
  view "(requester) oversees (household)" with (household, requester)
  fromDate is assignmentDate (value: from)
  untilDate is assignmentDate (value: until)
  fromDate is less than untilDate
  HouseholdManaging._eligiblePeople (household) has (people)
  ChoreCataloguing._items (group: household) has (items)
  ChorePreferring._savedChoices (group: household) has (choices)
  preferences is activeChorePreferences (choices, items, people)
  TaskScheduling._assignmentTasks (group: household) has (tasks)
  coverageUntil is automaticCoverageWindow (from: fromDate, tasks, until: untilDate)
  TaskScheduling._availabilityPeriodsForGroup (from: fromDate, group: household, until: coverageUntil) has (periods: legacyPeriods)
  AvailabilityTracking._availabilityPeriodsForGroup (from: fromDate, group: household, until: coverageUntil) has (periods: trackedPeriods)
  availability is scheduleCoverage (from: fromDate, legacyPeriods, people, trackedPeriods, until: coverageUntil)
then
  TaskScheduling.autoSchedule (availability, from: fromDate, group: household, onlyUnassigned: true, people, preferences, until: untilDate)
```

### ChoreAssignments.WeeklyAutoSchedule:scheduled#3

Authored path: `ChoreAssignments.WeeklyAutoSchedule`.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 66.
- Covered by [Chore Assignments](../design/compositions/ChoreAssignments.md), line 76.

```reaction
when TaskScheduling.autoSchedule (availability, from: fromDate, group: household, onlyUnassigned: true, people, preferences, until: untilDate, scheduled, unassigned), asked by ChoreAssignments.WeeklyAutoSchedule:scheduled#2
where
  earlier, RequestBoundary.request (from, household, path: "/assignments/weekly", requestId, session, until)
then
  RequestBoundary.respond (requestId, scheduled, unassigned)
```

### CompletionChecking.Submit

Authored path: `CompletionChecking.Submit`.
- Covered by [Completion Checking](../design/compositions/CompletionChecking.md), line 63.
- Covered by [Completion Checking](../design/compositions/CompletionChecking.md), line 66.

```reaction
when RequestBoundary.request (path: "/completion/submit", photo, requestId, session, task)
then
  Sessioning.use (session)
```

### CompletionChecking.Submit:missing#2

Authored path: `CompletionChecking.Submit`.
- Covered by [Completion Checking](../design/compositions/CompletionChecking.md), line 63.
- Covered by [Completion Checking](../design/compositions/CompletionChecking.md), line 66.

```reaction
when Sessioning.use (session, subject: person), asked by CompletionChecking.Submit
where
  earlier, RequestBoundary.request (path: "/completion/submit", photo, requestId, session, task)
  no view "(person) can submit (photo) for (task)" with (person, photo, task)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### CompletionChecking.Submit:submitted#2

Authored path: `CompletionChecking.Submit`.
- Covered by [Completion Checking](../design/compositions/CompletionChecking.md), line 63.
- Covered by [Completion Checking](../design/compositions/CompletionChecking.md), line 66.

```reaction
when Sessioning.use (session, subject: person), asked by CompletionChecking.Submit
where
  earlier, RequestBoundary.request (path: "/completion/submit", photo, requestId, session, task)
  view "(person) can submit (photo) for (task)" with (person, photo, task) has (group, item)
  whether ChoreCataloguing._get (chore: item) has (group, references, requirements)
  (baseline, criteria) is evidenceInstructions (references, requirements)
then
  PhotoChecking.submit (baseline, criteria, method: "MANUAL", person, photo, subject: task)
```

### CompletionChecking.Submit:submitted#3

Authored path: `CompletionChecking.Submit`.
- Covered by [Completion Checking](../design/compositions/CompletionChecking.md), line 63.
- Covered by [Completion Checking](../design/compositions/CompletionChecking.md), line 66.

```reaction
when PhotoChecking.submit (baseline, criteria, method: "MANUAL", person, photo, subject: task, submission), asked by CompletionChecking.Submit:submitted#2
where
  earlier, RequestBoundary.request (path: "/completion/submit", photo, requestId, session, task)
then
  RequestBoundary.respond (requestId, submission)
```

### DeliverFaultToAsker

```reaction
when any action is faulted, not asked by DeliverFaultToAsker
where
  earlier, RequestBoundary.request (requestId)
then
  RequestBoundary.respondFramework (error: "INTERNAL_ERROR", requestId)
```

### DeliverRefusalToAsker

```reaction
when any action is refused (message), except RequestBoundary
where
  earlier, RequestBoundary.request (requestId)
then
  RequestBoundary.respond (error: message, requestId)
```

### HouseholdManagement.AddCategory

Authored path: `HouseholdManagement.AddCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 49.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 56.

```reaction
when RequestBoundary.request (household, name, path: "/households/categories/add", requestId, session)
then
  Sessioning.use (session)
```

### HouseholdManagement.AddCategory:accessDenied#2

Authored path: `HouseholdManagement.AddCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 49.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 56.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.AddCategory
where
  earlier, RequestBoundary.request (household, name, path: "/households/categories/add", requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### HouseholdManagement.AddCategory:added#2

Authored path: `HouseholdManagement.AddCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 49.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 56.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.AddCategory
where
  earlier, RequestBoundary.request (household, name, path: "/households/categories/add", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
then
  HouseholdManaging.addCategory (household, name)
```

### HouseholdManagement.AddCategory:added#3

Authored path: `HouseholdManagement.AddCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 49.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 56.

```reaction
when HouseholdManaging.addCategory (household, name, category), asked by HouseholdManagement.AddCategory:added#2
where
  earlier, RequestBoundary.request (household, name, path: "/households/categories/add", requestId, session)
then
  RequestBoundary.respond (category, requestId)
```

### HouseholdManagement.AddCategory:missingHousehold#2

Authored path: `HouseholdManagement.AddCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 49.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 56.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.AddCategory
where
  earlier, RequestBoundary.request (household, name, path: "/households/categories/add", requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.AddResident

Authored path: `HouseholdManagement.AddResident`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 19.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 28.

```reaction
when RequestBoundary.request (household, path: "/households/residents/add", requestId, session, username)
then
  Sessioning.use (session)
```

### HouseholdManagement.AddResident:accessDenied#2

Authored path: `HouseholdManagement.AddResident`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 19.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 28.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.AddResident
where
  earlier, RequestBoundary.request (household, path: "/households/residents/add", requestId, session, username)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### HouseholdManagement.AddResident:added#2

Authored path: `HouseholdManagement.AddResident`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 19.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 28.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.AddResident
where
  earlier, RequestBoundary.request (household, path: "/households/residents/add", requestId, session, username)
  view "(requester) oversees (household)" with (household, requester)
  Registering._byUsername (username) has (user: person)
then
  HouseholdManaging.addResident (household, person)
```

### HouseholdManagement.AddResident:added#3

Authored path: `HouseholdManagement.AddResident`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 19.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 28.

```reaction
when HouseholdManaging.addResident (household, person, residency), asked by HouseholdManagement.AddResident:added#2
where
  earlier, RequestBoundary.request (household, path: "/households/residents/add", requestId, session, username)
then
  RequestBoundary.respond (requestId, residency)
```

### HouseholdManagement.AddResident:missingHousehold#2

Authored path: `HouseholdManagement.AddResident`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 19.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 28.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.AddResident
where
  earlier, RequestBoundary.request (household, path: "/households/residents/add", requestId, session, username)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.AddResident:missingPerson#2

Authored path: `HouseholdManagement.AddResident`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 19.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 28.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.AddResident
where
  earlier, RequestBoundary.request (household, path: "/households/residents/add", requestId, session, username)
  view "(requester) oversees (household)" with (household, requester)
  no Registering._byUsername (username)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.ClearFormerResidentPreferences

Authored path: `HouseholdManagement.ClearFormerResidentPreferences`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 23.

```reaction
when HouseholdManaging.removeResident (household, person)
where
  no HouseholdManaging._residents (household) has (person)
then
  ChorePreferring.clearPerson (group: household, person)
```

### HouseholdManagement.ClearOrphanPreference

Authored path: `HouseholdManagement.ClearOrphanPreference`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 67.

```reaction
when ChorePreferring.set (group: household, item: chore, person)
where
  no view "(person) and (chore) still belong to (household)" with (chore, household, person)
then
  ChorePreferring.clear (group: household, item: chore, person)
```

### HouseholdManagement.ClearRemovedChorePreferences

Authored path: `HouseholdManagement.ClearRemovedChorePreferences`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 85.

```reaction
when ChoreCataloguing.remove (chore, group: household)
then
  ChorePreferring.clearItem (group: household, item: chore)
```

### HouseholdManagement.ClearRemovedHouseholdPreferences

Authored path: `HouseholdManagement.ClearRemovedHouseholdPreferences`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 117.

```reaction
when HouseholdManaging.remove (household)
then
  ChorePreferring.clearGroup (group: household)
```

### HouseholdManagement.CreateChore

Authored path: `HouseholdManagement.CreateChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 81.

```reaction
when RequestBoundary.request (category, description, difficulty, household, name, path: "/households/chores/create", references, requestId, requirements, session)
then
  Sessioning.use (session)
```

### HouseholdManagement.CreateChore:accessDenied#2

Authored path: `HouseholdManagement.CreateChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 81.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.CreateChore
where
  earlier, RequestBoundary.request (category, description, difficulty, household, name, path: "/households/chores/create", references, requestId, requirements, session)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### HouseholdManagement.CreateChore:created#2

Authored path: `HouseholdManagement.CreateChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 81.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.CreateChore
where
  earlier, RequestBoundary.request (category, description, difficulty, household, name, path: "/households/chores/create", references, requestId, requirements, session)
  view "(requester) oversees (household)" with (household, requester)
  HouseholdManaging._categories (household) has (category)
then
  ChoreCataloguing.create (category, description, difficulty, group: household, name, references, requirements)
```

### HouseholdManagement.CreateChore:created#3

Authored path: `HouseholdManagement.CreateChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 81.

```reaction
when ChoreCataloguing.create (category, description, difficulty, group: household, name, references, requirements, chore), asked by HouseholdManagement.CreateChore:created#2
where
  earlier, RequestBoundary.request (category, description, difficulty, household, name, path: "/households/chores/create", references, requestId, requirements, session)
then
  RequestBoundary.respond (chore, requestId)
```

### HouseholdManagement.CreateChore:missingCategory#2

Authored path: `HouseholdManagement.CreateChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 81.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.CreateChore
where
  earlier, RequestBoundary.request (category, description, difficulty, household, name, path: "/households/chores/create", references, requestId, requirements, session)
  view "(requester) oversees (household)" with (household, requester)
  no HouseholdManaging._categories (household) has (category)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.CreateChore:missingHousehold#2

Authored path: `HouseholdManagement.CreateChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 81.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.CreateChore
where
  earlier, RequestBoundary.request (category, description, difficulty, household, name, path: "/households/chores/create", references, requestId, requirements, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.CreateHousehold

Authored path: `HouseholdManagement.CreateHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 9.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 14.

```reaction
when RequestBoundary.request (name, path: "/households/create", requestId, session)
then
  Sessioning.use (session)
```

### HouseholdManagement.CreateHousehold#2

Authored path: `HouseholdManagement.CreateHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 9.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 14.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.CreateHousehold
where
  earlier, RequestBoundary.request (name, path: "/households/create", requestId, session)
then
  HouseholdManaging.create (name, overseer: requester)
```

### HouseholdManagement.CreateHousehold#3

Authored path: `HouseholdManagement.CreateHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 9.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 14.

```reaction
when HouseholdManaging.create (name, overseer: requester, household), asked by HouseholdManagement.CreateHousehold#2
where
  earlier, RequestBoundary.request (name, path: "/households/create", requestId, session)
then
  RequestBoundary.respond (household, requestId)
```

### HouseholdManagement.GetCategories

Authored path: `HouseholdManagement.GetCategories`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 99.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 109.

```reaction
when RequestBoundary.request (household, path: "/households/categories", requestId, session)
then
  Sessioning.use (session)
```

### HouseholdManagement.GetCategories:accessDenied#2

Authored path: `HouseholdManagement.GetCategories`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 99.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 109.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.GetCategories
where
  earlier, RequestBoundary.request (household, path: "/households/categories", requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) lives in (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### HouseholdManagement.GetCategories:categories#2

Authored path: `HouseholdManagement.GetCategories`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 99.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 109.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.GetCategories
where
  earlier, RequestBoundary.request (household, path: "/households/categories", requestId, session)
  view "(requester) lives in (household)" with (household, requester)
then
  RequestBoundary.respond (categories: former "the categories of (household)" with (household), requestId)
```

### HouseholdManagement.GetCategories:missingHousehold#2

Authored path: `HouseholdManagement.GetCategories`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 99.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 109.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.GetCategories
where
  earlier, RequestBoundary.request (household, path: "/households/categories", requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.GetChores

Authored path: `HouseholdManagement.GetChores`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 80.

```reaction
when RequestBoundary.request (household, path: "/households/chores", requestId, session)
then
  Sessioning.use (session)
```

### HouseholdManagement.GetChores:accessDenied#2

Authored path: `HouseholdManagement.GetChores`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 80.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.GetChores
where
  earlier, RequestBoundary.request (household, path: "/households/chores", requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) lives in (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### HouseholdManagement.GetChores:chores#2

Authored path: `HouseholdManagement.GetChores`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 80.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.GetChores
where
  earlier, RequestBoundary.request (household, path: "/households/chores", requestId, session)
  view "(requester) lives in (household)" with (household, requester)
then
  RequestBoundary.respond (chores: former "the catalogued chores of (household)" with (household), requestId)
```

### HouseholdManagement.GetChores:missingHousehold#2

Authored path: `HouseholdManagement.GetChores`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 80.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.GetChores
where
  earlier, RequestBoundary.request (household, path: "/households/chores", requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.GetHousehold

Authored path: `HouseholdManagement.GetHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 97.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 107.

```reaction
when RequestBoundary.request (household, path: "/households/get", requestId, session)
then
  Sessioning.use (session)
```

### HouseholdManagement.GetHousehold:accessDenied#2

Authored path: `HouseholdManagement.GetHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 97.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 107.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.GetHousehold
where
  earlier, RequestBoundary.request (household, path: "/households/get", requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) lives in (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### HouseholdManagement.GetHousehold:details#2

Authored path: `HouseholdManagement.GetHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 97.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 107.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.GetHousehold
where
  earlier, RequestBoundary.request (household, path: "/households/get", requestId, session)
  view "(requester) lives in (household)" with (household, requester)
then
  RequestBoundary.respond (household: former "the details of (household)" with (household), requestId)
```

### HouseholdManagement.GetHousehold:missingHousehold#2

Authored path: `HouseholdManagement.GetHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 97.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 107.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.GetHousehold
where
  earlier, RequestBoundary.request (household, path: "/households/get", requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.GetPreferences

Authored path: `HouseholdManagement.GetPreferences`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 101.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 110.

```reaction
when RequestBoundary.request (household, path: "/households/preferences", person, requestId, session)
then
  Sessioning.use (session)
```

### HouseholdManagement.GetPreferences:accessDenied#2

Authored path: `HouseholdManagement.GetPreferences`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 101.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 110.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.GetPreferences
where
  earlier, RequestBoundary.request (household, path: "/households/preferences", person, requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) may read preferences for (person) in (household)" with (household, person, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### HouseholdManagement.GetPreferences:missingHousehold#2

Authored path: `HouseholdManagement.GetPreferences`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 101.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 110.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.GetPreferences
where
  earlier, RequestBoundary.request (household, path: "/households/preferences", person, requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.GetPreferences:missingResident#2

Authored path: `HouseholdManagement.GetPreferences`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 101.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 110.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.GetPreferences
where
  earlier, RequestBoundary.request (household, path: "/households/preferences", person, requestId, session)
  view "(requester) may read preferences for (person) in (household)" with (household, person, requester)
  no HouseholdManaging._residents (household) has (person)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.GetPreferences:preferences#2

Authored path: `HouseholdManagement.GetPreferences`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 101.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 110.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.GetPreferences
where
  earlier, RequestBoundary.request (household, path: "/households/preferences", person, requestId, session)
  view "(requester) may read preferences for (person) in (household)" with (household, person, requester)
  HouseholdManaging._residents (household) has (person)
then
  RequestBoundary.respond (preferences: former "the preferences of (person) in (household)" with (household, person), requestId)
```

### HouseholdManagement.GetResidents

Authored path: `HouseholdManagement.GetResidents`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 99.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 108.

```reaction
when RequestBoundary.request (household, path: "/households/residents", requestId, session)
then
  Sessioning.use (session)
```

### HouseholdManagement.GetResidents:accessDenied#2

Authored path: `HouseholdManagement.GetResidents`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 99.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 108.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.GetResidents
where
  earlier, RequestBoundary.request (household, path: "/households/residents", requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) lives in (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### HouseholdManagement.GetResidents:missingHousehold#2

Authored path: `HouseholdManagement.GetResidents`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 99.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 108.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.GetResidents
where
  earlier, RequestBoundary.request (household, path: "/households/residents", requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.GetResidents:residents#2

Authored path: `HouseholdManagement.GetResidents`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 99.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 108.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.GetResidents
where
  earlier, RequestBoundary.request (household, path: "/households/residents", requestId, session)
  view "(requester) lives in (household)" with (household, requester)
then
  RequestBoundary.respond (requestId, residents: former "the residents of (household)" with (household))
```

### HouseholdManagement.MyHouseholds

Authored path: `HouseholdManagement.MyHouseholds`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 93.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 106.

```reaction
when RequestBoundary.request (path: "/households/mine", requestId, session)
then
  Sessioning.use (session)
```

### HouseholdManagement.MyHouseholds#2

Authored path: `HouseholdManagement.MyHouseholds`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 93.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 106.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.MyHouseholds
where
  earlier, RequestBoundary.request (path: "/households/mine", requestId, session)
then
  RequestBoundary.respond (households: former "the households of (person)" with (person: requester), requestId)
```

### HouseholdManagement.RemoveCategory

Authored path: `HouseholdManagement.RemoveCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 51.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 58.

```reaction
when RequestBoundary.request (category, household, path: "/households/categories/remove", requestId, session)
then
  Sessioning.use (session)
```

### HouseholdManagement.RemoveCategory:accessDenied#2

Authored path: `HouseholdManagement.RemoveCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 51.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 58.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveCategory
where
  earlier, RequestBoundary.request (category, household, path: "/households/categories/remove", requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### HouseholdManagement.RemoveCategory:hasChores#2

Authored path: `HouseholdManagement.RemoveCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 51.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 58.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveCategory
where
  earlier, RequestBoundary.request (category, household, path: "/households/categories/remove", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  HouseholdManaging._categories (household) has (category)
  ChoreCataloguing._choresByCategory (category, group: household, sortByDifficulty: false)
then
  RequestBoundary.respond (error: "CATEGORY_IN_USE", requestId)
```

### HouseholdManagement.RemoveCategory:hasTasks#2

Authored path: `HouseholdManagement.RemoveCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 51.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 58.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveCategory
where
  earlier, RequestBoundary.request (category, household, path: "/households/categories/remove", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  HouseholdManaging._categories (household) has (category)
  no ChoreCataloguing._choresByCategory (category, group: household, sortByDifficulty: false)
  TaskScheduling._tasks (group: household) has (category)
then
  RequestBoundary.respond (error: "CATEGORY_IN_USE", requestId)
```

### HouseholdManagement.RemoveCategory:missingCategory#2

Authored path: `HouseholdManagement.RemoveCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 51.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 58.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveCategory
where
  earlier, RequestBoundary.request (category, household, path: "/households/categories/remove", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  no HouseholdManaging._categories (household) has (category)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.RemoveCategory:missingHousehold#2

Authored path: `HouseholdManagement.RemoveCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 51.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 58.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveCategory
where
  earlier, RequestBoundary.request (category, household, path: "/households/categories/remove", requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.RemoveCategory:removed#2

Authored path: `HouseholdManagement.RemoveCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 51.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 58.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveCategory
where
  earlier, RequestBoundary.request (category, household, path: "/households/categories/remove", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  HouseholdManaging._categories (household) has (category)
  no ChoreCataloguing._choresByCategory (category, group: household, sortByDifficulty: false)
  no TaskScheduling._tasks (group: household) has (category)
then
  HouseholdManaging.removeCategory (category, household)
```

### HouseholdManagement.RemoveCategory:removed#3

Authored path: `HouseholdManagement.RemoveCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 51.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 58.

```reaction
when HouseholdManaging.removeCategory (category, household), asked by HouseholdManagement.RemoveCategory:removed#2
where
  earlier, RequestBoundary.request (category, household, path: "/households/categories/remove", requestId, session)
then
  RequestBoundary.respond (category, requestId)
```

### HouseholdManagement.RemoveChore

Authored path: `HouseholdManagement.RemoveChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 85.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 88.

```reaction
when RequestBoundary.request (chore, household, path: "/households/chores/remove", requestId, session)
then
  Sessioning.use (session)
```

### HouseholdManagement.RemoveChore:accessDenied#2

Authored path: `HouseholdManagement.RemoveChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 85.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 88.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveChore
where
  earlier, RequestBoundary.request (chore, household, path: "/households/chores/remove", requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### HouseholdManagement.RemoveChore:missingChore#2

Authored path: `HouseholdManagement.RemoveChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 85.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 88.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveChore
where
  earlier, RequestBoundary.request (chore, household, path: "/households/chores/remove", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  no ChoreCataloguing._get (chore) has (group: household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.RemoveChore:missingHousehold#2

Authored path: `HouseholdManagement.RemoveChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 85.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 88.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveChore
where
  earlier, RequestBoundary.request (chore, household, path: "/households/chores/remove", requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.RemoveChore:removed#2

Authored path: `HouseholdManagement.RemoveChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 85.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 88.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveChore
where
  earlier, RequestBoundary.request (chore, household, path: "/households/chores/remove", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  ChoreCataloguing._get (chore) has (group: household)
then
  ChoreCataloguing.remove (chore, group: household)
```

### HouseholdManagement.RemoveChore:removed#3

Authored path: `HouseholdManagement.RemoveChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 85.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 88.

```reaction
when ChoreCataloguing.remove (chore, group: household), asked by HouseholdManagement.RemoveChore:removed#2
then
  TaskScheduling.deactivateTaskSeriesForItem (group: household, item: chore)
```

### HouseholdManagement.RemoveChore:removed#4

Authored path: `HouseholdManagement.RemoveChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 85.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 88.

```reaction
when TaskScheduling.deactivateTaskSeriesForItem (group: household, item: chore, deactivated), asked by HouseholdManagement.RemoveChore:removed#3
where
  earlier, RequestBoundary.request (chore, household, path: "/households/chores/remove", requestId, session)
then
  RequestBoundary.respond (chore, requestId)
```

### HouseholdManagement.RemoveHousehold

Authored path: `HouseholdManagement.RemoveHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 117.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 122.

```reaction
when RequestBoundary.request (household, path: "/households/remove", requestId, session)
then
  Sessioning.use (session)
```

### HouseholdManagement.RemoveHousehold:accessDenied#2

Authored path: `HouseholdManagement.RemoveHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 117.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 122.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveHousehold
where
  earlier, RequestBoundary.request (household, path: "/households/remove", requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### HouseholdManagement.RemoveHousehold:hasAvailability#2

Authored path: `HouseholdManagement.RemoveHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 117.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 122.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveHousehold
where
  earlier, RequestBoundary.request (household, path: "/households/remove", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  no ChoreCataloguing._chores (group: household, sortByDifficulty: false)
  no TaskScheduling._tasks (group: household)
  TaskScheduling._hasAvailability (group: household) has (available: true)
then
  RequestBoundary.respond (error: "HOUSEHOLD_IN_USE", requestId)
```

### HouseholdManagement.RemoveHousehold:hasChores#2

Authored path: `HouseholdManagement.RemoveHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 117.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 122.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveHousehold
where
  earlier, RequestBoundary.request (household, path: "/households/remove", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  ChoreCataloguing._chores (group: household, sortByDifficulty: false)
then
  RequestBoundary.respond (error: "HOUSEHOLD_IN_USE", requestId)
```

### HouseholdManagement.RemoveHousehold:hasTasks#2

Authored path: `HouseholdManagement.RemoveHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 117.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 122.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveHousehold
where
  earlier, RequestBoundary.request (household, path: "/households/remove", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  no ChoreCataloguing._chores (group: household, sortByDifficulty: false)
  TaskScheduling._tasks (group: household)
then
  RequestBoundary.respond (error: "HOUSEHOLD_IN_USE", requestId)
```

### HouseholdManagement.RemoveHousehold:hasTrackedAvailability#2

Authored path: `HouseholdManagement.RemoveHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 117.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 122.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveHousehold
where
  earlier, RequestBoundary.request (household, path: "/households/remove", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  no ChoreCataloguing._chores (group: household, sortByDifficulty: false)
  no TaskScheduling._tasks (group: household)
  no TaskScheduling._hasAvailability (group: household) has (available: true)
  AvailabilityTracking._hasAvailability (group: household) has (available: true)
then
  RequestBoundary.respond (error: "HOUSEHOLD_IN_USE", requestId)
```

### HouseholdManagement.RemoveHousehold:missingHousehold#2

Authored path: `HouseholdManagement.RemoveHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 117.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 122.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveHousehold
where
  earlier, RequestBoundary.request (household, path: "/households/remove", requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.RemoveHousehold:removed#2

Authored path: `HouseholdManagement.RemoveHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 117.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 122.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveHousehold
where
  earlier, RequestBoundary.request (household, path: "/households/remove", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  no ChoreCataloguing._chores (group: household, sortByDifficulty: false)
  no TaskScheduling._tasks (group: household)
  no TaskScheduling._hasAvailability (group: household) has (available: true)
  no AvailabilityTracking._hasAvailability (group: household) has (available: true)
then
  HouseholdManaging.remove (household)
```

### HouseholdManagement.RemoveHousehold:removed#3

Authored path: `HouseholdManagement.RemoveHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 117.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 122.

```reaction
when HouseholdManaging.remove (household), asked by HouseholdManagement.RemoveHousehold:removed#2
where
  earlier, RequestBoundary.request (household, path: "/households/remove", requestId, session)
then
  RequestBoundary.respond (household, requestId)
```

### HouseholdManagement.RemoveResident

Authored path: `HouseholdManagement.RemoveResident`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 21.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 29.

```reaction
when RequestBoundary.request (household, path: "/households/residents/remove", person, requestId, session)
then
  Sessioning.use (session)
```

### HouseholdManagement.RemoveResident:accessDenied#2

Authored path: `HouseholdManagement.RemoveResident`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 21.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 29.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveResident
where
  earlier, RequestBoundary.request (household, path: "/households/residents/remove", person, requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) may remove (person) from (household)" with (household, person, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### HouseholdManagement.RemoveResident:missingHousehold#2

Authored path: `HouseholdManagement.RemoveResident`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 21.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 29.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveResident
where
  earlier, RequestBoundary.request (household, path: "/households/residents/remove", person, requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.RemoveResident:missingResident#2

Authored path: `HouseholdManagement.RemoveResident`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 21.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 29.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveResident
where
  earlier, RequestBoundary.request (household, path: "/households/residents/remove", person, requestId, session)
  view "(requester) may remove (person) from (household)" with (household, person, requester)
  no HouseholdManaging._residents (household) has (person)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.RemoveResident:removed#2

Authored path: `HouseholdManagement.RemoveResident`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 21.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 29.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RemoveResident
where
  earlier, RequestBoundary.request (household, path: "/households/residents/remove", person, requestId, session)
  view "(requester) may remove (person) from (household)" with (household, person, requester)
  HouseholdManaging._residents (household) has (person)
then
  HouseholdManaging.removeResident (household, person)
```

### HouseholdManagement.RemoveResident:removed#3

Authored path: `HouseholdManagement.RemoveResident`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 21.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 29.

```reaction
when HouseholdManaging.removeResident (household, person, residency), asked by HouseholdManagement.RemoveResident:removed#2
where
  earlier, RequestBoundary.request (household, path: "/households/residents/remove", person, requestId, session)
then
  RequestBoundary.respond (household, person, requestId, residency)
```

### HouseholdManagement.RenameCategory

Authored path: `HouseholdManagement.RenameCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 49.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 57.

```reaction
when RequestBoundary.request (category, household, name, path: "/households/categories/rename", requestId, session)
then
  Sessioning.use (session)
```

### HouseholdManagement.RenameCategory:accessDenied#2

Authored path: `HouseholdManagement.RenameCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 49.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 57.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RenameCategory
where
  earlier, RequestBoundary.request (category, household, name, path: "/households/categories/rename", requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### HouseholdManagement.RenameCategory:missingCategory#2

Authored path: `HouseholdManagement.RenameCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 49.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 57.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RenameCategory
where
  earlier, RequestBoundary.request (category, household, name, path: "/households/categories/rename", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  no HouseholdManaging._categories (household) has (category)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.RenameCategory:missingHousehold#2

Authored path: `HouseholdManagement.RenameCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 49.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 57.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RenameCategory
where
  earlier, RequestBoundary.request (category, household, name, path: "/households/categories/rename", requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.RenameCategory:renamed#2

Authored path: `HouseholdManagement.RenameCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 49.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 57.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RenameCategory
where
  earlier, RequestBoundary.request (category, household, name, path: "/households/categories/rename", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  HouseholdManaging._categories (household) has (category)
then
  HouseholdManaging.renameCategory (category, household, name)
```

### HouseholdManagement.RenameCategory:renamed#3

Authored path: `HouseholdManagement.RenameCategory`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 49.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 57.

```reaction
when HouseholdManaging.renameCategory (category, household, name), asked by HouseholdManagement.RenameCategory:renamed#2
where
  earlier, RequestBoundary.request (category, household, name, path: "/households/categories/rename", requestId, session)
then
  RequestBoundary.respond (category, requestId)
```

### HouseholdManagement.RenameHousehold

Authored path: `HouseholdManagement.RenameHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 36.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 41.

```reaction
when RequestBoundary.request (household, name, path: "/households/rename", requestId, session)
then
  Sessioning.use (session)
```

### HouseholdManagement.RenameHousehold:accessDenied#2

Authored path: `HouseholdManagement.RenameHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 36.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 41.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RenameHousehold
where
  earlier, RequestBoundary.request (household, name, path: "/households/rename", requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### HouseholdManagement.RenameHousehold:missingHousehold#2

Authored path: `HouseholdManagement.RenameHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 36.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 41.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RenameHousehold
where
  earlier, RequestBoundary.request (household, name, path: "/households/rename", requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.RenameHousehold:renamed#2

Authored path: `HouseholdManagement.RenameHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 36.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 41.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.RenameHousehold
where
  earlier, RequestBoundary.request (household, name, path: "/households/rename", requestId, session)
  view "(requester) oversees (household)" with (household, requester)
then
  HouseholdManaging.rename (household, name)
```

### HouseholdManagement.RenameHousehold:renamed#3

Authored path: `HouseholdManagement.RenameHousehold`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 36.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 41.

```reaction
when HouseholdManaging.rename (household, name), asked by HouseholdManagement.RenameHousehold:renamed#2
where
  earlier, RequestBoundary.request (household, name, path: "/households/rename", requestId, session)
then
  RequestBoundary.respond (household, requestId)
```

### HouseholdManagement.SetOverseer

Authored path: `HouseholdManagement.SetOverseer`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 36.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 42.

```reaction
when RequestBoundary.request (household, path: "/households/overseer", person, requestId, session)
then
  Sessioning.use (session)
```

### HouseholdManagement.SetOverseer:accessDenied#2

Authored path: `HouseholdManagement.SetOverseer`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 36.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 42.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.SetOverseer
where
  earlier, RequestBoundary.request (household, path: "/households/overseer", person, requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### HouseholdManagement.SetOverseer:missingHousehold#2

Authored path: `HouseholdManagement.SetOverseer`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 36.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 42.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.SetOverseer
where
  earlier, RequestBoundary.request (household, path: "/households/overseer", person, requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.SetOverseer:missingResident#2

Authored path: `HouseholdManagement.SetOverseer`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 36.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 42.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.SetOverseer
where
  earlier, RequestBoundary.request (household, path: "/households/overseer", person, requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  no HouseholdManaging._residents (household) has (person)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.SetOverseer:transferred#2

Authored path: `HouseholdManagement.SetOverseer`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 36.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 42.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.SetOverseer
where
  earlier, RequestBoundary.request (household, path: "/households/overseer", person, requestId, session)
  view "(requester) oversees (household)" with (household, requester)
  HouseholdManaging._residents (household) has (person)
then
  HouseholdManaging.setOverseer (household, person)
```

### HouseholdManagement.SetOverseer:transferred#3

Authored path: `HouseholdManagement.SetOverseer`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 36.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 42.

```reaction
when HouseholdManaging.setOverseer (household, person), asked by HouseholdManagement.SetOverseer:transferred#2
where
  earlier, RequestBoundary.request (household, path: "/households/overseer", person, requestId, session)
then
  RequestBoundary.respond (household, requestId)
```

### HouseholdManagement.SetPreference

Authored path: `HouseholdManagement.SetPreference`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 65.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 72.

```reaction
when RequestBoundary.request (chore, household, path: "/households/preferences/set", person, preferenceLevel, requestId, session)
then
  Sessioning.use (session)
```

### HouseholdManagement.SetPreference:accessDenied#2

Authored path: `HouseholdManagement.SetPreference`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 65.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 72.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.SetPreference
where
  earlier, RequestBoundary.request (chore, household, path: "/households/preferences/set", person, preferenceLevel, requestId, session)
  HouseholdManaging._residents (household) has (person)
  view "(requester) lives in (household)" with (household, requester)
  no view "(requester) may edit preferences for (person) in (household)" with (household, person, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### HouseholdManagement.SetPreference:edited#2

Authored path: `HouseholdManagement.SetPreference`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 65.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 72.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.SetPreference
where
  earlier, RequestBoundary.request (chore, household, path: "/households/preferences/set", person, preferenceLevel, requestId, session)
  view "(requester) may edit preferences for (person) in (household)" with (household, person, requester)
  ChoreCataloguing._get (chore) has (group: household)
then
  ChorePreferring.set (group: household, item: chore, person, preferenceLevel)
```

### HouseholdManagement.SetPreference:edited#3

Authored path: `HouseholdManagement.SetPreference`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 65.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 72.

```reaction
when ChorePreferring.set (group: household, item: chore, person, preferenceLevel), asked by HouseholdManagement.SetPreference:edited#2
where
  earlier, RequestBoundary.request (chore, household, path: "/households/preferences/set", person, preferenceLevel, requestId, session)
then
  RequestBoundary.respond (chore, requestId)
```

### HouseholdManagement.SetPreference:missingChore#2

Authored path: `HouseholdManagement.SetPreference`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 65.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 72.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.SetPreference
where
  earlier, RequestBoundary.request (chore, household, path: "/households/preferences/set", person, preferenceLevel, requestId, session)
  view "(requester) may edit preferences for (person) in (household)" with (household, person, requester)
  no ChoreCataloguing._get (chore) has (group: household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.SetPreference:missingHousehold#2

Authored path: `HouseholdManagement.SetPreference`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 65.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 72.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.SetPreference
where
  earlier, RequestBoundary.request (chore, household, path: "/households/preferences/set", person, preferenceLevel, requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.SetPreference:missingResident#2

Authored path: `HouseholdManagement.SetPreference`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 65.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 72.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.SetPreference
where
  earlier, RequestBoundary.request (chore, household, path: "/households/preferences/set", person, preferenceLevel, requestId, session)
  HouseholdManaging._household (household)
  no HouseholdManaging._residents (household) has (person)
  view "(requester) lives in (household)" with (household, requester)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.SetPreference:notMember#2

Authored path: `HouseholdManagement.SetPreference`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 65.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 72.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.SetPreference
where
  earlier, RequestBoundary.request (chore, household, path: "/households/preferences/set", person, preferenceLevel, requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) lives in (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### HouseholdManagement.UpdateChore

Authored path: `HouseholdManagement.UpdateChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 82.

```reaction
when RequestBoundary.request (category, chore, description, difficulty, household, name, path: "/households/chores/update", references, requestId, requirements, session)
then
  Sessioning.use (session)
```

### HouseholdManagement.UpdateChore:accessDenied#2

Authored path: `HouseholdManagement.UpdateChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 82.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.UpdateChore
where
  earlier, RequestBoundary.request (category, chore, description, difficulty, household, name, path: "/households/chores/update", references, requestId, requirements, session)
  HouseholdManaging._household (household)
  no view "(requester) oversees (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### HouseholdManagement.UpdateChore:missingCategory#2

Authored path: `HouseholdManagement.UpdateChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 82.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.UpdateChore
where
  earlier, RequestBoundary.request (category, chore, description, difficulty, household, name, path: "/households/chores/update", references, requestId, requirements, session)
  view "(requester) oversees (household)" with (household, requester)
  ChoreCataloguing._get (chore) has (group: household)
  no HouseholdManaging._categories (household) has (category)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.UpdateChore:missingChore#2

Authored path: `HouseholdManagement.UpdateChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 82.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.UpdateChore
where
  earlier, RequestBoundary.request (category, chore, description, difficulty, household, name, path: "/households/chores/update", references, requestId, requirements, session)
  view "(requester) oversees (household)" with (household, requester)
  no ChoreCataloguing._get (chore) has (group: household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.UpdateChore:missingHousehold#2

Authored path: `HouseholdManagement.UpdateChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 82.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.UpdateChore
where
  earlier, RequestBoundary.request (category, chore, description, difficulty, household, name, path: "/households/chores/update", references, requestId, requirements, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### HouseholdManagement.UpdateChore:updated#2

Authored path: `HouseholdManagement.UpdateChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 82.

```reaction
when Sessioning.use (session, subject: requester), asked by HouseholdManagement.UpdateChore
where
  earlier, RequestBoundary.request (category, chore, description, difficulty, household, name, path: "/households/chores/update", references, requestId, requirements, session)
  view "(requester) oversees (household)" with (household, requester)
  ChoreCataloguing._get (chore) has (group: household)
  HouseholdManaging._categories (household) has (category)
then
  ChoreCataloguing.updateDetails (chore, group: household, newCategory: category, newDescription: description, newName: name)
```

### HouseholdManagement.UpdateChore:updated#3

Authored path: `HouseholdManagement.UpdateChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 82.

```reaction
when ChoreCataloguing.updateDetails (chore, group: household, newCategory: category, newDescription: description, newName: name), asked by HouseholdManagement.UpdateChore:updated#2
where
  earlier, RequestBoundary.request (category, chore, description, difficulty, household, name, path: "/households/chores/update", references, requestId, requirements, session)
then
  ChoreCataloguing.updateDifficulty (chore, difficulty, group: household)
```

### HouseholdManagement.UpdateChore:updated#4

Authored path: `HouseholdManagement.UpdateChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 82.

```reaction
when ChoreCataloguing.updateDifficulty (chore, difficulty, group: household), asked by HouseholdManagement.UpdateChore:updated#3
where
  earlier, RequestBoundary.request (category, chore, description, difficulty, household, name, path: "/households/chores/update", references, requestId, requirements, session)
then
  ChoreCataloguing.updateRequirements (chore, group: household, requirements)
```

### HouseholdManagement.UpdateChore:updated#5

Authored path: `HouseholdManagement.UpdateChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 82.

```reaction
when ChoreCataloguing.updateRequirements (chore, group: household, requirements), asked by HouseholdManagement.UpdateChore:updated#4
where
  earlier, RequestBoundary.request (category, chore, description, difficulty, household, name, path: "/households/chores/update", references, requestId, requirements, session)
then
  ChoreCataloguing.updateReferencePhotos (chore, group: household, references)
```

### HouseholdManagement.UpdateChore:updated#6

Authored path: `HouseholdManagement.UpdateChore`.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 77.
- Covered by [Household Management](../design/compositions/HouseholdManagement.md), line 82.

```reaction
when ChoreCataloguing.updateReferencePhotos (chore, group: household, references), asked by HouseholdManagement.UpdateChore:updated#5
where
  earlier, RequestBoundary.request (category, chore, description, difficulty, household, name, path: "/households/chores/update", references, requestId, requirements, session)
then
  RequestBoundary.respond (chore, requestId)
```

### TaskSwapping.AcceptSwap

Authored path: `TaskSwapping.AcceptSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 21.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 28.

```reaction
when RequestBoundary.request (household, offer, path: "/assignments/swap/accept", requestId, session)
then
  Sessioning.use (session)
```

### TaskSwapping.AcceptSwap:accepted#2

Authored path: `TaskSwapping.AcceptSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 21.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 28.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.AcceptSwap
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/accept", requestId, session)
  view "(requester) may swap tasks in (household)" with (household, requester)
  view "the terms of the pending (offer) in (household)" with (household, offer) has (offered, proposer, recipient: requester, requested)
  view "(person) holds the open (task) in (household)" with (household, person: proposer, task: offered)
  view "(person) holds the open (task) in (household)" with (household, person: requester, task: requested)
  view "(person) has availability coverage for (task) in (household)" with (household, person: requester, task: offered)
  view "(person) has availability coverage for (task) in (household)" with (household, person: proposer, task: requested)
  entries is swapEntries (offered, proposer, recipient: requester, requested)
then
  TaskScheduling.setSchedule (entries, group: household)
```

### TaskSwapping.AcceptSwap:accepted#3

Authored path: `TaskSwapping.AcceptSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 21.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 28.

```reaction
when TaskScheduling.setSchedule (entries, group: household), asked by TaskSwapping.AcceptSwap:accepted#2
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/accept", requestId, session)
then
  Trading.accept (offer)
```

### TaskSwapping.AcceptSwap:accepted#4

Authored path: `TaskSwapping.AcceptSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 21.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 28.

```reaction
when Trading.accept (offer), asked by TaskSwapping.AcceptSwap:accepted#3
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/accept", requestId, session)
then
  RequestBoundary.respond (offer, requestId)
```

### TaskSwapping.AcceptSwap:answered#2

Authored path: `TaskSwapping.AcceptSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 21.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 28.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.AcceptSwap
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/accept", requestId, session)
  view "(requester) may swap tasks in (household)" with (household, requester)
  Trading._get (offer) has (group: household, recipient: requester)
  no view "the terms of the pending (offer) in (household)" with (household, offer)
then
  RequestBoundary.respond (error: "OFFER_NOT_PENDING", requestId)
```

### TaskSwapping.AcceptSwap:denied#2

Authored path: `TaskSwapping.AcceptSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 21.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 28.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.AcceptSwap
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/accept", requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) may swap tasks in (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### TaskSwapping.AcceptSwap:missingHousehold#2

Authored path: `TaskSwapping.AcceptSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 21.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 28.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.AcceptSwap
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/accept", requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### TaskSwapping.AcceptSwap:missingOffer#2

Authored path: `TaskSwapping.AcceptSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 21.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 28.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.AcceptSwap
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/accept", requestId, session)
  view "(requester) may swap tasks in (household)" with (household, requester)
  no Trading._get (offer) has (group: household, recipient: requester)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### TaskSwapping.AcceptSwap:offeredChanged#2

Authored path: `TaskSwapping.AcceptSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 21.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 28.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.AcceptSwap
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/accept", requestId, session)
  view "(requester) may swap tasks in (household)" with (household, requester)
  view "the terms of the pending (offer) in (household)" with (household, offer) has (offered, proposer, recipient: requester)
  no view "(person) holds the open (task) in (household)" with (household, person: proposer, task: offered)
then
  RequestBoundary.respond (error: "SWAP_OUT_OF_DATE", requestId)
```

### TaskSwapping.AcceptSwap:proposerUnavailable#2

Authored path: `TaskSwapping.AcceptSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 21.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 28.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.AcceptSwap
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/accept", requestId, session)
  view "(requester) may swap tasks in (household)" with (household, requester)
  view "the terms of the pending (offer) in (household)" with (household, offer) has (offered, proposer, recipient: requester, requested)
  view "(person) holds the open (task) in (household)" with (household, person: proposer, task: offered)
  view "(person) holds the open (task) in (household)" with (household, person: requester, task: requested)
  view "(person) has availability coverage for (task) in (household)" with (household, person: requester, task: offered)
  no view "(person) has availability coverage for (task) in (household)" with (household, person: proposer, task: requested)
then
  RequestBoundary.respond (error: "PERSON_NOT_AVAILABLE", requestId)
```

### TaskSwapping.AcceptSwap:recipientUnavailable#2

Authored path: `TaskSwapping.AcceptSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 21.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 28.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.AcceptSwap
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/accept", requestId, session)
  view "(requester) may swap tasks in (household)" with (household, requester)
  view "the terms of the pending (offer) in (household)" with (household, offer) has (offered, proposer, recipient: requester, requested)
  view "(person) holds the open (task) in (household)" with (household, person: proposer, task: offered)
  view "(person) holds the open (task) in (household)" with (household, person: requester, task: requested)
  no view "(person) has availability coverage for (task) in (household)" with (household, person: requester, task: offered)
then
  RequestBoundary.respond (error: "PERSON_NOT_AVAILABLE", requestId)
```

### TaskSwapping.AcceptSwap:requestedChanged#2

Authored path: `TaskSwapping.AcceptSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 21.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 28.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.AcceptSwap
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/accept", requestId, session)
  view "(requester) may swap tasks in (household)" with (household, requester)
  view "the terms of the pending (offer) in (household)" with (household, offer) has (offered, proposer, recipient: requester, requested)
  view "(person) holds the open (task) in (household)" with (household, person: proposer, task: offered)
  no view "(person) holds the open (task) in (household)" with (household, person: requester, task: requested)
then
  RequestBoundary.respond (error: "SWAP_OUT_OF_DATE", requestId)
```

### TaskSwapping.DeclineSwap

Authored path: `TaskSwapping.DeclineSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 25.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 29.

```reaction
when RequestBoundary.request (household, offer, path: "/assignments/swap/decline", requestId, session)
then
  Sessioning.use (session)
```

### TaskSwapping.DeclineSwap:answered#2

Authored path: `TaskSwapping.DeclineSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 25.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 29.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.DeclineSwap
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/decline", requestId, session)
  view "(requester) may swap tasks in (household)" with (household, requester)
  Trading._get (offer) has (group: household, recipient: requester)
then
  Trading.decline (offer)
```

### TaskSwapping.DeclineSwap:answered#3

Authored path: `TaskSwapping.DeclineSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 25.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 29.

```reaction
when Trading.decline (offer), asked by TaskSwapping.DeclineSwap:answered#2
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/decline", requestId, session)
then
  RequestBoundary.respond (offer, requestId)
```

### TaskSwapping.DeclineSwap:denied#2

Authored path: `TaskSwapping.DeclineSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 25.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 29.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.DeclineSwap
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/decline", requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) may swap tasks in (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### TaskSwapping.DeclineSwap:missingHousehold#2

Authored path: `TaskSwapping.DeclineSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 25.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 29.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.DeclineSwap
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/decline", requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### TaskSwapping.DeclineSwap:missingOffer#2

Authored path: `TaskSwapping.DeclineSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 25.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 29.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.DeclineSwap
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/decline", requestId, session)
  view "(requester) may swap tasks in (household)" with (household, requester)
  no Trading._get (offer) has (group: household, recipient: requester)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### TaskSwapping.ListSwaps

Authored path: `TaskSwapping.ListSwaps`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 44.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 47.

```reaction
when RequestBoundary.request (household, path: "/assignments/swap/mine", requestId, session)
then
  Sessioning.use (session)
```

### TaskSwapping.ListSwaps:denied#2

Authored path: `TaskSwapping.ListSwaps`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 44.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 47.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.ListSwaps
where
  earlier, RequestBoundary.request (household, path: "/assignments/swap/mine", requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) may swap tasks in (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### TaskSwapping.ListSwaps:missingHousehold#2

Authored path: `TaskSwapping.ListSwaps`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 44.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 47.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.ListSwaps
where
  earlier, RequestBoundary.request (household, path: "/assignments/swap/mine", requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### TaskSwapping.ListSwaps:swaps#2

Authored path: `TaskSwapping.ListSwaps`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 44.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 47.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.ListSwaps
where
  asOf is the current flow's instant
  earlier, RequestBoundary.request (household, path: "/assignments/swap/mine", requestId, session)
  view "(requester) may swap tasks in (household)" with (household, requester)
then
  RequestBoundary.respond (requestId, swaps: former "the swaps of (person) in (household) at (asOf)" with (asOf, household, person: requester))
```

### TaskSwapping.ProposeSwap

Authored path: `TaskSwapping.ProposeSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 9.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 14.

```reaction
when RequestBoundary.request (household, offered, path: "/assignments/swap/propose", requestId, requested, session)
then
  Sessioning.use (session)
```

### TaskSwapping.ProposeSwap:denied#2

Authored path: `TaskSwapping.ProposeSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 9.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 14.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.ProposeSwap
where
  earlier, RequestBoundary.request (household, offered, path: "/assignments/swap/propose", requestId, requested, session)
  HouseholdManaging._household (household)
  no view "(requester) may swap tasks in (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### TaskSwapping.ProposeSwap:missingHousehold#2

Authored path: `TaskSwapping.ProposeSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 9.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 14.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.ProposeSwap
where
  earlier, RequestBoundary.request (household, offered, path: "/assignments/swap/propose", requestId, requested, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### TaskSwapping.ProposeSwap:notTheirTask#2

Authored path: `TaskSwapping.ProposeSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 9.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 14.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.ProposeSwap
where
  earlier, RequestBoundary.request (household, offered, path: "/assignments/swap/propose", requestId, requested, session)
  view "(requester) may swap tasks in (household)" with (household, requester)
  view "(person) holds the open (task) in (household)" with (household, person: requester, task: offered)
  no view "the holder of the open (task) in (household)" with (household, task: requested)
then
  RequestBoundary.respond (error: "SWAP_TASK_INVALID", requestId)
```

### TaskSwapping.ProposeSwap:notYourTask#2

Authored path: `TaskSwapping.ProposeSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 9.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 14.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.ProposeSwap
where
  earlier, RequestBoundary.request (household, offered, path: "/assignments/swap/propose", requestId, requested, session)
  view "(requester) may swap tasks in (household)" with (household, requester)
  no view "(person) holds the open (task) in (household)" with (household, person: requester, task: offered)
then
  RequestBoundary.respond (error: "SWAP_TASK_INVALID", requestId)
```

### TaskSwapping.ProposeSwap:proposed#2

Authored path: `TaskSwapping.ProposeSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 9.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 14.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.ProposeSwap
where
  earlier, RequestBoundary.request (household, offered, path: "/assignments/swap/propose", requestId, requested, session)
  view "(requester) may swap tasks in (household)" with (household, requester)
  view "(person) holds the open (task) in (household)" with (household, person: requester, task: offered)
  view "the holder of the open (task) in (household)" with (household, task: requested) has (holder: recipient)
  view "(person) has availability coverage for (task) in (household)" with (household, person: requester, task: requested)
  view "(person) has availability coverage for (task) in (household)" with (household, person: recipient, task: offered)
then
  Trading.propose (group: household, offered, proposer: requester, recipient, requested)
```

### TaskSwapping.ProposeSwap:proposed#3

Authored path: `TaskSwapping.ProposeSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 9.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 14.

```reaction
when Trading.propose (group: household, offered, proposer: requester, recipient, requested, offer), asked by TaskSwapping.ProposeSwap:proposed#2
where
  earlier, RequestBoundary.request (household, offered, path: "/assignments/swap/propose", requestId, requested, session)
then
  RequestBoundary.respond (offer, requestId)
```

### TaskSwapping.ProposeSwap:proposerUnavailable#2

Authored path: `TaskSwapping.ProposeSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 9.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 14.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.ProposeSwap
where
  earlier, RequestBoundary.request (household, offered, path: "/assignments/swap/propose", requestId, requested, session)
  view "(requester) may swap tasks in (household)" with (household, requester)
  view "(person) holds the open (task) in (household)" with (household, person: requester, task: offered)
  view "the holder of the open (task) in (household)" with (household, task: requested)
  no view "(person) has availability coverage for (task) in (household)" with (household, person: requester, task: requested)
then
  RequestBoundary.respond (error: "PERSON_NOT_AVAILABLE", requestId)
```

### TaskSwapping.ProposeSwap:recipientUnavailable#2

Authored path: `TaskSwapping.ProposeSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 9.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 14.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.ProposeSwap
where
  earlier, RequestBoundary.request (household, offered, path: "/assignments/swap/propose", requestId, requested, session)
  view "(requester) may swap tasks in (household)" with (household, requester)
  view "(person) holds the open (task) in (household)" with (household, person: requester, task: offered)
  view "the holder of the open (task) in (household)" with (household, task: requested) has (holder: recipient)
  view "(person) has availability coverage for (task) in (household)" with (household, person: requester, task: requested)
  no view "(person) has availability coverage for (task) in (household)" with (household, person: recipient, task: offered)
then
  RequestBoundary.respond (error: "PERSON_NOT_AVAILABLE", requestId)
```

### TaskSwapping.WithdrawSwap

Authored path: `TaskSwapping.WithdrawSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 25.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 30.

```reaction
when RequestBoundary.request (household, offer, path: "/assignments/swap/withdraw", requestId, session)
then
  Sessioning.use (session)
```

### TaskSwapping.WithdrawSwap:answered#2

Authored path: `TaskSwapping.WithdrawSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 25.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 30.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.WithdrawSwap
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/withdraw", requestId, session)
  view "(requester) may swap tasks in (household)" with (household, requester)
  Trading._get (offer) has (group: household, proposer: requester)
then
  Trading.withdraw (offer)
```

### TaskSwapping.WithdrawSwap:answered#3

Authored path: `TaskSwapping.WithdrawSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 25.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 30.

```reaction
when Trading.withdraw (offer), asked by TaskSwapping.WithdrawSwap:answered#2
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/withdraw", requestId, session)
then
  RequestBoundary.respond (offer, requestId)
```

### TaskSwapping.WithdrawSwap:denied#2

Authored path: `TaskSwapping.WithdrawSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 25.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 30.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.WithdrawSwap
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/withdraw", requestId, session)
  HouseholdManaging._household (household)
  no view "(requester) may swap tasks in (household)" with (household, requester)
then
  RequestBoundary.respond (error: "ACCESS_DENIED", requestId)
```

### TaskSwapping.WithdrawSwap:missingHousehold#2

Authored path: `TaskSwapping.WithdrawSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 25.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 30.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.WithdrawSwap
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/withdraw", requestId, session)
  no HouseholdManaging._household (household)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### TaskSwapping.WithdrawSwap:missingOffer#2

Authored path: `TaskSwapping.WithdrawSwap`.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 25.
- Covered by [TaskSwapping](../design/compositions/TaskSwapping.md), line 30.

```reaction
when Sessioning.use (session, subject: requester), asked by TaskSwapping.WithdrawSwap
where
  earlier, RequestBoundary.request (household, offer, path: "/assignments/swap/withdraw", requestId, session)
  view "(requester) may swap tasks in (household)" with (household, requester)
  no Trading._get (offer) has (group: household, proposer: requester)
then
  RequestBoundary.respond (error: "NOT_FOUND", requestId)
```

### Users.DeleteAccount

Authored path: `Users.DeleteAccount`.
- Covered by [Users](../design/compositions/Users.md), line 21.
- Covered by [Users](../design/compositions/Users.md), line 28.

```reaction
when RequestBoundary.request (password, path: "/user/delete", requestId, session)
then
  Sessioning.use (session)
```

### Users.DeleteAccount#2

Authored path: `Users.DeleteAccount`.
- Covered by [Users](../design/compositions/Users.md), line 21.
- Covered by [Users](../design/compositions/Users.md), line 28.

```reaction
when Sessioning.use (session, subject: user), asked by Users.DeleteAccount
where
  earlier, RequestBoundary.request (password, path: "/user/delete", requestId, session)
then
  Authenticating.authenticate (password, user)
```

### Users.DeleteAccount:finish#3

Authored path: `Users.DeleteAccount`.
- Covered by [Users](../design/compositions/Users.md), line 21.
- Covered by [Users](../design/compositions/Users.md), line 28.

```reaction
when Authenticating.authenticate (password, user), asked by Users.DeleteAccount#2
at the flow's settlement frontier
where
  no HouseholdManaging._householdsByPerson (person: user)
then
  Registering.remove (user)
```

### Users.DeleteAccount:finish#4

Authored path: `Users.DeleteAccount`.
- Covered by [Users](../design/compositions/Users.md), line 21.
- Covered by [Users](../design/compositions/Users.md), line 28.

```reaction
when Registering.remove (user), asked by Users.DeleteAccount:finish#3
then
  Sessioning.endAll (subject: user)
```

### Users.DeleteAccount:finish#5

Authored path: `Users.DeleteAccount`.
- Covered by [Users](../design/compositions/Users.md), line 21.
- Covered by [Users](../design/compositions/Users.md), line 28.

```reaction
when Sessioning.endAll (subject: user), asked by Users.DeleteAccount:finish#4
then
  Authenticating.remove (user)
```

### Users.DeleteAccount:finish#6

Authored path: `Users.DeleteAccount`.
- Covered by [Users](../design/compositions/Users.md), line 21.
- Covered by [Users](../design/compositions/Users.md), line 28.

```reaction
when Authenticating.remove (user), asked by Users.DeleteAccount:finish#5
where
  earlier, RequestBoundary.request (password, path: "/user/delete", requestId, session)
then
  RequestBoundary.respond (requestId)
```

### Users.DeleteAccount:overseer#3

Authored path: `Users.DeleteAccount`.
- Covered by [Users](../design/compositions/Users.md), line 21.
- Covered by [Users](../design/compositions/Users.md), line 28.

```reaction
when Authenticating.authenticate (password, user), asked by Users.DeleteAccount#2
at the flow's settlement frontier
where
  HouseholdManaging._householdsByPerson (person: user) has (overseer: user)
  earlier, RequestBoundary.request (password, path: "/user/delete", requestId, session)
then
  RequestBoundary.respond (error: "ACCOUNT_OVERSEES_HOUSEHOLD", requestId)
```

### Users.DeleteAccount:removeMemberships#3

Authored path: `Users.DeleteAccount`.
- Covered by [Users](../design/compositions/Users.md), line 21.
- Covered by [Users](../design/compositions/Users.md), line 28.

```reaction
when Authenticating.authenticate (password, user), asked by Users.DeleteAccount#2
at the flow's settlement frontier
where
  no HouseholdManaging._householdsByPerson (person: user) has (overseer: user)
  HouseholdManaging._householdsByPerson (person: user) has (household)
then
  ChorePreferring.clearPerson (group: household, person: user)
```

### Users.DeleteAccount:removeMemberships#4

Authored path: `Users.DeleteAccount`.
- Covered by [Users](../design/compositions/Users.md), line 21.
- Covered by [Users](../design/compositions/Users.md), line 28.

```reaction
when ChorePreferring.clearPerson (group: household, person: user), asked by Users.DeleteAccount:removeMemberships#3
then
  TaskScheduling.removePerson (group: household, person: user)
```

### Users.DeleteAccount:removeMemberships#5

Authored path: `Users.DeleteAccount`.
- Covered by [Users](../design/compositions/Users.md), line 21.
- Covered by [Users](../design/compositions/Users.md), line 28.

```reaction
when TaskScheduling.removePerson (group: household, person: user), asked by Users.DeleteAccount:removeMemberships#4
then
  HouseholdManaging.removeResident (household, person: user)
```

### Users.Register:accepted

Authored path: `Users.Register`.
- Covered by [Users](../design/compositions/Users.md), line 35.
- Covered by [Users](../design/compositions/Users.md), line 44.

```reaction
when RequestBoundary.request (password, path: "/user/register", requestId, username)
where
  Authenticating._acceptable (password) has (acceptable: true)
then
  Registering.register (username)
```

### Users.Register:accepted#2

Authored path: `Users.Register`.
- Covered by [Users](../design/compositions/Users.md), line 35.
- Covered by [Users](../design/compositions/Users.md), line 44.

```reaction
when Registering.register (username, user), asked by Users.Register:accepted
where
  earlier, RequestBoundary.request (password, path: "/user/register", requestId, username)
then
  Authenticating.set (password, user)
```

### Users.Register:accepted#3

Authored path: `Users.Register`.
- Covered by [Users](../design/compositions/Users.md), line 35.
- Covered by [Users](../design/compositions/Users.md), line 44.

```reaction
when Authenticating.set (password, user), asked by Users.Register:accepted#2
then
  Sessioning.start (subject: user)
```

### Users.Register:accepted#4

Authored path: `Users.Register`.
- Covered by [Users](../design/compositions/Users.md), line 35.
- Covered by [Users](../design/compositions/Users.md), line 44.

```reaction
when Sessioning.start (subject: user, expiresAt, session), asked by Users.Register:accepted#3
where
  earlier, RequestBoundary.request (password, path: "/user/register", requestId, username)
then
  RequestBoundary.respond (expiresAt, requestId, session, user)
```

### Users.Register:refused

Authored path: `Users.Register`.
- Covered by [Users](../design/compositions/Users.md), line 35.
- Covered by [Users](../design/compositions/Users.md), line 44.

```reaction
when RequestBoundary.request (password, path: "/user/register", requestId, username)
where
  Authenticating._acceptable (password) has (acceptable: false)
then
  RequestBoundary.respond (error: "INVALID_PASSWORD", requestId)
```

### Users.RejectUnknownSignIn

Authored path: `Users.RejectUnknownSignIn`.
- Covered by [Users](../design/compositions/Users.md), line 39.
- Covered by [Users](../design/compositions/Users.md), line 46.

```reaction
when RequestBoundary.request (password, path: "/user/login", requestId, username)
where
  no Registering._byUsername (username)
then
  RequestBoundary.respond (error: "INVALID_CREDENTIALS", requestId)
```

### Users.SignIn

Authored path: `Users.SignIn`.
- Covered by [Users](../design/compositions/Users.md), line 37.
- Covered by [Users](../design/compositions/Users.md), line 45.

```reaction
when RequestBoundary.request (password, path: "/user/login", requestId, username)
where
  Registering._byUsername (username) has (user)
then
  Authenticating.authenticate (password, user)
```

### Users.SignIn#2

Authored path: `Users.SignIn`.
- Covered by [Users](../design/compositions/Users.md), line 37.
- Covered by [Users](../design/compositions/Users.md), line 45.

```reaction
when Authenticating.authenticate (password, user), asked by Users.SignIn
then
  Sessioning.start (subject: user)
```

### Users.SignIn:registered#3

Authored path: `Users.SignIn`.
- Covered by [Users](../design/compositions/Users.md), line 37.
- Covered by [Users](../design/compositions/Users.md), line 45.

```reaction
when Sessioning.start (subject: user, expiresAt, session), asked by Users.SignIn#2
where
  Registering._username (user)
  earlier, RequestBoundary.request (password, path: "/user/login", requestId, username)
then
  RequestBoundary.respond (expiresAt, requestId, session, user)
```

### Users.SignIn:removed#3

Authored path: `Users.SignIn`.
- Covered by [Users](../design/compositions/Users.md), line 37.
- Covered by [Users](../design/compositions/Users.md), line 45.

```reaction
when Sessioning.start (subject: user, expiresAt, session), asked by Users.SignIn#2
where
  no Registering._username (user)
then
  Sessioning.end (session)
```

### Users.SignIn:removed#4

Authored path: `Users.SignIn`.
- Covered by [Users](../design/compositions/Users.md), line 37.
- Covered by [Users](../design/compositions/Users.md), line 45.

```reaction
when Sessioning.end (session), asked by Users.SignIn:removed#3
where
  earlier, RequestBoundary.request (password, path: "/user/login", requestId, username)
then
  RequestBoundary.respond (error: "INVALID_CREDENTIALS", requestId)
```

### Users.SignOut

Authored path: `Users.SignOut`.
- Covered by [Users](../design/compositions/Users.md), line 13.
- Covered by [Users](../design/compositions/Users.md), line 16.

```reaction
when RequestBoundary.request (path: "/user/logout", requestId, session)
then
  Sessioning.end (session)
```

### Users.SignOut#2

Authored path: `Users.SignOut`.
- Covered by [Users](../design/compositions/Users.md), line 13.
- Covered by [Users](../design/compositions/Users.md), line 16.

```reaction
when Sessioning.end (session), asked by Users.SignOut
where
  earlier, RequestBoundary.request (path: "/user/logout", requestId, session)
then
  RequestBoundary.respond (requestId)
```

### Users.identifyMe

Authored path: `Users.identifyMe`.
- Covered by [Users](../design/compositions/Users.md), line 7.
- Covered by [Users](../design/compositions/Users.md), line 10.

```reaction
when RequestBoundary.request (path: "/user/me", requestId, session)
then
  Sessioning.use (session)
```

### Users.identifyMe#2

Authored path: `Users.identifyMe`.
- Covered by [Users](../design/compositions/Users.md), line 7.
- Covered by [Users](../design/compositions/Users.md), line 10.

```reaction
when Sessioning.use (session, subject: user), asked by Users.identifyMe
where
  Registering._username (user) has (username)
  earlier, RequestBoundary.request (path: "/user/me", requestId, session)
then
  RequestBoundary.respond (requestId, user, username)
```

## Endpoint input contracts

Before recording an action ask, the boundary rejects a body that is not an
object or lacks a required key. The response uses `INVALID_INPUT` and names
the path or missing key. A declared default fills an absent key. Endpoints
not listed here have no explicit input contract.

- `/assignments/auto-schedule` — requires `session`, `household`, `from`, `until`, `onlyUnassigned`
- `/assignments/availability` — requires `session`, `household`, `person`
- `/assignments/availability/add` — requires `session`, `household`, `person`, `start`, `end`
- `/assignments/availability/effective` — requires `session`, `household`, `person`, `from`, `until`
- `/assignments/availability/occurrence` — requires `session`, `household`, `person`, `rule`, `date`; fills `endDayOffset` with null when absent; fills `endTime` with null when absent; fills `kind` with null when absent; fills `removed` with false when absent; fills `startTime` with null when absent
- `/assignments/availability/remove` — requires `session`, `household`, `person`, `availability`
- `/assignments/availability/rules/add` — requires `session`, `household`, `person`, `kind`, `recurrence`, `firstDate`, `startTime`, `endTime`, `endDayOffset`, `timeZone`; fills `throughDate` with null when absent
- `/assignments/availability/rules/remove` — requires `session`, `household`, `person`, `rule`
- `/assignments/availability/rules/update` — requires `session`, `household`, `person`, `rule`, `kind`, `recurrence`, `firstDate`, `startTime`, `endTime`, `endDayOffset`, `timeZone`; fills `throughDate` with null when absent
- `/assignments/availability/window` — requires `session`, `household`, `person`, `from`, `until`
- `/assignments/mine` — requires `session`, `household`, `from`, `until`; fills `mode` with "all" when absent
- `/assignments/overview` — requires `session`, `household`
- `/assignments/reset` — requires `session`, `household`, `from`, `until`
- `/assignments/residents/cleanup` — requires `session`, `household`, `person`
- `/assignments/schedule` — requires `session`, `household`, `from`, `until`
- `/assignments/set` — requires `session`, `household`, `entries`
- `/assignments/swap/accept` — requires `session`, `household`, `offer`
- `/assignments/swap/decline` — requires `session`, `household`, `offer`
- `/assignments/swap/mine` — requires `session`, `household`
- `/assignments/swap/propose` — requires `session`, `household`, `offered`, `requested`
- `/assignments/swap/withdraw` — requires `session`, `household`, `offer`
- `/assignments/tasks/create` — requires `session`, `household`, `chore`; fills `deadline` with null when absent; fills `interval` with null when absent
- `/assignments/tasks/deadline` — requires `session`, `household`, `task`; fills `deadline` with null when absent
- `/assignments/tasks/interval` — requires `session`, `household`, `task`; fills `interval` with null when absent
- `/assignments/tasks/remove` — requires `session`, `household`, `task`
- `/assignments/tasks/series/add` — requires `session`, `household`, `chore`, `firstDate`, `throughDate`, `timeZone`, `interval`, `deadline`, `defaultAssignee`
- `/assignments/tasks/series/delete-occurrences` — requires `session`, `household`, `rule`, `scope`; fills `date` with null when absent
- `/assignments/tasks/series/remove` — requires `session`, `household`, `rule`
- `/assignments/tasks/series/skip` — requires `session`, `household`, `rule`, `date`
- `/assignments/tasks/series/update` — requires `session`, `household`, `rule`, `chore`, `firstDate`, `throughDate`, `timeZone`, `interval`, `deadline`, `defaultAssignee`
- `/assignments/total` — requires `session`, `household`, `person`
- `/assignments/weekly` — requires `session`, `household`, `from`, `until`
- `/completion/submit` — requires `photo`, `session`, `task`
- `/households/categories` — requires `household`, `session`
- `/households/categories/add` — requires `household`, `name`, `session`
- `/households/categories/remove` — requires `category`, `household`, `session`
- `/households/categories/rename` — requires `category`, `household`, `name`, `session`
- `/households/chores` — requires `household`, `session`
- `/households/chores/create` — requires `category`, `description`, `difficulty`, `household`, `name`, `references`, `requirements`, `session`
- `/households/chores/remove` — requires `chore`, `household`, `session`
- `/households/chores/update` — requires `category`, `chore`, `description`, `difficulty`, `household`, `name`, `references`, `requirements`, `session`
- `/households/create` — requires `name`, `session`
- `/households/get` — requires `household`, `session`
- `/households/mine` — requires `session`
- `/households/overseer` — requires `household`, `person`, `session`
- `/households/preferences` — requires `household`, `person`, `session`
- `/households/preferences/set` — requires `chore`, `household`, `person`, `preferenceLevel`, `session`
- `/households/remove` — requires `household`, `session`
- `/households/rename` — requires `household`, `name`, `session`
- `/households/residents` — requires `household`, `session`
- `/households/residents/add` — requires `household`, `session`, `username`
- `/households/residents/remove` — requires `household`, `person`, `session`
- `/user/delete` — requires `password`, `session`
- `/user/login` — requires `password`, `username`
- `/user/logout` — requires `session`
- `/user/me` — requires `session`
- `/user/register` — requires `password`, `username`
