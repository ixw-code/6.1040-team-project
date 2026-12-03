import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { compute, each, former, is, no, now, reaction, view, when, where, whether } from "@mit-sdg/sync-engine/language";
import { concepts, computations } from "../concepts.ts";
import { ResidentPreferences } from "./HouseholdManagement.ts";

const { HouseholdManaging, ChoreCataloguing, ChorePreferring, TaskScheduling, AvailabilityTracking, Sessioning } = concepts;
const {
  assignmentDate, assignmentInterval, assignmentPeople,
  matchesPersonalTask, activeChorePreferences, effectiveAvailability,
  eligibleAssignmentRows, automaticCoverageWindow, assignmentWindow, scheduleCoverage, combineAvailabilityWindow, optionalLocalDate, optionalAssignee, autoAssignmentWindow, intervalCheckWindow,
} = computations;

const CanManageSchedule = view("(requester) oversees (household)", ({ requester, household }) =>
  where(HouseholdManaging._household({ household }).is({ overseer: requester })),
).holds();

const CanReadSchedule = view("(requester) lives in (household)", ({ requester, household }) =>
  where(HouseholdManaging._residents({ household }).is({ person: requester })),
).holds();

const CanEditAvailability = view(
  "(requester) may set availability for (person) in (household)",
  ({ requester, person, household }) => [
    where(CanManageSchedule({ requester, household })),
    where(no(CanManageSchedule({ requester, household })), is.le(requester, person), is.ge(requester, person)),
  ],
).holds();

const CanReadHouseholdDetails = view(
  "(requester) may read scheduling details for (person) in (household)",
  ({ requester, person, household }) => where(CanEditAvailability({ requester, person, household })),
).holds();

const ValidHouseholdChore = view(
  "(chore) has a valid category in (household)",
  ({ chore, household }, { category, difficulty }) => where(
    ChoreCataloguing._get({ chore }).is({ group: household, category, difficulty }),
    HouseholdManaging._categories({ household }).is({ category }),
  ),
).optional();

const AssignmentIsModifiable = view(
  "(task) is an incomplete task in (household)",
  ({ task, household }) => where(
    TaskScheduling._incomplete({ task }).is({ group: household }),
  ),
).holds();

const PersonAvailability = former("availability for (person) in (household)", ({ household, person }, { availability, interval }) =>
  each(TaskScheduling._availability({ group: household, person }).is({ availability, interval })).form({ availability, interval }),
);

const ResidentWorkload = former("the workload of (person) in (household)", ({ household, person }, { workload }) =>
  where(TaskScheduling._workload({ group: household, person }).is({ workload })).form({ workload }),
);

const HouseholdOverview = former(
  "the scheduling overview of (household)",
  ({ household }, { person }) =>
    each(HouseholdManaging._residents({ household }).is({ person }))
      .form({
        person,
        availability: PersonAvailability({ household, person }),
        preferences: ResidentPreferences({ household, person }),
      }).splicing(ResidentWorkload({ household, person })),
);

const ChoreDetails = former(
  "the details of the catalogue (item) in (household)",
  ({ item, household }, { name, description, requirements, references }) =>
    where(ChoreCataloguing._get({ chore: item }).is({ group: household, name, description, requirements, references }))
      .form({ name, description, requirements, references }),
).optional();

const ScheduleTaskDetails = former(
  "the display details of (task) in (household) at (asOf)",
  ({ task, household, asOf }, { item, category, name, deadline, interval, assignee, source, completedAt, completedBy, weight, status, series }) =>
    where(
      TaskScheduling._get({ task }).is({ group: household, item, category, weight }),
      whether(TaskScheduling._get({ task }).is({ deadline })),
      whether(TaskScheduling._get({ task }).is({ interval })),
      whether(TaskScheduling._get({ task }).is({ assignee, source })),
      whether(TaskScheduling._get({ task }).is({ completedAt, completedBy })),
      whether(TaskScheduling._get({ task }).is({ series })),
      TaskScheduling._status({ task, asOf }).is({ status }),
    ).form({
      task, item, category, deadline, interval, assignee, source, completedAt, completedBy, weight, status,
      series,
      categoryName: each(HouseholdManaging._categories({ household }).is({ category, name })).first(name),
      chore: whether(ChoreDetails({ item, household })),
    }),
);

const HouseholdSchedule = former(
  "the schedule of (household) from (from) until (until) at (asOf)",
  ({ household, from, until, asOf }, { task, seriesDetails }) =>
    each(TaskScheduling._schedule({ group: household, from, until }).is({ task, seriesDetails }))
      .form({ seriesDetails }).splicing(ScheduleTaskDetails({ task, household, asOf })),
);

const PersonalTaskMatches = view(
  "(task) matches (mode) for (person)",
  ({ task, person, mode }, _outputs, { assignee, completedBy }) => where(
    whether(TaskScheduling._get({ task }).is({ assignee })),
    whether(TaskScheduling._get({ task }).is({ completedBy })),
    compute(matchesPersonalTask, { person, assignee, completedBy, mode }, { matches: true }),
  ),
).holds();

const MyTasks = former(
  "the (mode) tasks of (person) in (household) from (from) until (until) at (asOf)",
  ({ household, from, until, asOf, person, mode }, { task }) =>
    each(TaskScheduling._schedule({ group: household, from, until }).is({ task }))
      .where(PersonalTaskMatches({ task, person, mode }))
      .form({}).splicing(ScheduleTaskDetails({ task, household, asOf })),
);

const ResidentRemoved = reaction(({ household, person }) =>
  when(HouseholdManaging.removeResident({}).responds({ household, person }))
    .where(no(HouseholdManaging._residents({ household }).is({ person })))
    .then(TaskScheduling.removePerson({ group: household, person }).responds({}))
    .then(AvailabilityTracking.removePerson({ group: household, person }).responds({})),
);

const text = (value: unknown) => typeof value === "string";
function date(value: unknown): boolean {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return false;
  const instant = new Date(value);
  return Number.isFinite(instant.getTime()) && instant.toISOString().slice(0, 19) === value.slice(0, 19);
}
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const interval = (value: unknown) => object(value) && Object.keys(value).length === 2 && date(value.start) && date(value.end);
const entries = (value: unknown) => Array.isArray(value) && value.every((entry: unknown) =>
  object(entry) && text(entry.task) && Object.keys(entry).every((key) => key === "task" || key === "assignee")
  && (!Object.hasOwn(entry, "assignee") || text(entry.assignee)));
const nullable = (validate: (value: unknown) => boolean) => (value: unknown) => value === null || validate(value);
const localDate = (value: unknown) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && Number.isFinite(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const clock = (value: unknown) => typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
const recurrence = (value: unknown) => value === "ONCE" || value === "WEEKLY";
const availabilityKind = (value: unknown) => value === "AVAILABLE" || value === "UNAVAILABLE";
const endDayOffset = (value: unknown) => value === 0 || value === 1;
const nullableValue = (validator: (value: unknown) => boolean) => (value: unknown) => value === null || validator(value);
const availabilityTemplate = (value: unknown) => object(value) && Object.keys(value).every((key) => ["startTime", "endTime", "endDayOffset"].includes(key))
  && clock(value.startTime) && clock(value.endTime) && endDayOffset(value.endDayOffset);
const deadlineTemplate = (value: unknown) => object(value) && Object.keys(value).every((key) => ["time", "dayOffset"].includes(key))
  && clock(value.time) && Number.isInteger(value.dayOffset) && (value.dayOffset as number) >= 0 && (value.dayOffset as number) <= 1;

function route(path: string, fields: Record<string, (value: unknown) => boolean>,
  build: Parameters<typeof endpoint>[1], defaults: Record<string, unknown> = {}) {
  const validators = { session: nullable(text), household: text, ...fields };
  return endpoint(`/assignments/${path}`, build, {
    input: { required: Object.keys(validators).filter((key) => !Object.hasOwn(defaults, key)), defaults },
    validators: {
      input: (value) => object(value) && Object.entries(value).every(([key, field]) =>
        Object.hasOwn(validators, key) && validators[key as keyof typeof validators](field))
        ? { ok: true } : { ok: false, detail: "invalid assignment request" },
    },
  });
}

const householdExists = (household: symbol) => HouseholdManaging._household({ household }).is({});
const residentExists = (household: symbol, person: symbol) => HouseholdManaging._residents({ household }).is({ person });
const missingHousehold = (household: symbol) =>
  where(no(householdExists(household))).then(respond({ error: "NOT_FOUND" })).named("missingHousehold");
const denied = (household: symbol, allowed: ReturnType<typeof CanManageSchedule>) =>
  where(householdExists(household), no(allowed)).then(respond({ error: "ACCESS_DENIED" })).named("denied");
const missingResident = (allowed: ReturnType<typeof CanManageSchedule>, household: symbol, person: symbol) =>
  where(allowed, no(residentExists(household, person)), householdExists(household))
    .then(respond({ error: "NOT_FOUND" })).named("missingResident");

const AddAvailability = route("availability/add", { person: text, start: date, end: date }, (
  { session, requester, household, person, start, end, fromDate, untilDate, availability },
) => {
  const allowed = CanEditAvailability({ requester, person, household });
  return receive({ session, household, person, start, end }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household), denied(household, allowed), missingResident(allowed, household, person),
    where(allowed, residentExists(household, person),
      compute(assignmentDate, { value: start }, fromDate), compute(assignmentDate, { value: end }, untilDate))
      .then(TaskScheduling.addAvailability({ group: household, person, start: fromDate, end: untilDate }).responds({ availability }))
      .then(respond({ availability })).named("added"),
  );
});

const RemoveAvailability = route("availability/remove", { person: text, availability: text }, (
  { session, requester, household, person, availability, freed },
) => {
  const allowed = CanEditAvailability({ requester, person, household });
  const exists = TaskScheduling._availability({ group: household, person }).is({ availability });
  return receive({ session, household, person, availability }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household), denied(household, allowed), missingResident(allowed, household, person),
    where(allowed, residentExists(household, person), no(exists)).then(respond({ error: "NOT_FOUND" })).named("missingAvailability"),
    where(allowed, residentExists(household, person), exists)
      .then(TaskScheduling.removeAvailability({ availability }).responds({ freed })).then(respond({ freed })).named("removed"),
  );
});

function onAvailabilityChange(trigger: (group: symbol, person: symbol) => ReturnType<typeof when>) {
  return reaction(({ group, person, tasks, from, until, legacyPeriods, trackedPeriods, coverage }) =>
    trigger(group, person)
      .where(
        TaskScheduling._assignmentTasks({ group }).is({ tasks }),
        compute(autoAssignmentWindow, { tasks, person }, { from, until }),
        TaskScheduling._availabilityPeriods({ group, person, from, until }).is({ periods: legacyPeriods }),
        AvailabilityTracking._availabilityPeriods({ group, person, from, until }).is({ periods: trackedPeriods }),
        compute(effectiveAvailability, { legacyPeriods, trackedPeriods, from, until }, coverage),
      )
      .then(TaskScheduling.recheckAutoAssignments({ group, person, from, until, availability: coverage }).responds({})),
  );
}

const AvailabilityAdded = onAvailabilityChange((group, person) => when(AvailabilityTracking.add({ group, person }).responds({})));
const AvailabilityUpdated = onAvailabilityChange((group, person) => when(AvailabilityTracking.update({ group, person }).responds({})));
const AvailabilityRemoved = onAvailabilityChange((group, person) => when(AvailabilityTracking.remove({ group, person }).responds({})));
const AvailabilityExceptionChanged = onAvailabilityChange((group, person) => when(AvailabilityTracking.setException({ group, person }).responds({})));

const AddAvailabilityRule = route("availability/rules/add", {
  person: text, kind: availabilityKind, recurrence, firstDate: localDate,
  throughDate: nullableValue(localDate), startTime: clock, endTime: clock, endDayOffset, timeZone: text,
}, ({ session, requester, household, person, kind, recurrence, firstDate, throughDate, startTime, endTime, endDayOffset, timeZone, rule, freed, endDate }) => {
  const allowed = CanEditAvailability({ requester, person, household });
  return receive({ session, household, person, kind, recurrence, firstDate, throughDate, startTime, endTime, endDayOffset, timeZone })
    .then(Sessioning.use({ session }).responds({ subject: requester })).then(
      missingHousehold(household), denied(household, allowed), missingResident(allowed, household, person),
      where(allowed, residentExists(household, person), compute(optionalLocalDate, { value: throughDate }, endDate))
        .then(AvailabilityTracking.add({
          group: household, person, kind, recurrence, firstDate, throughDate: endDate,
          startTime, endTime, endDayOffset, timeZone,
        }).responds({ rule }))
        .then(respond({ rule, freed: [] })).named("addedRule"),
    );
}, { throughDate: null });

const UpdateAvailabilityRule = route("availability/rules/update", {
  person: text, rule: text, kind: availabilityKind, recurrence, firstDate: localDate,
  throughDate: nullableValue(localDate), startTime: clock, endTime: clock, endDayOffset, timeZone: text,
}, ({ session, requester, household, person, rule, kind, recurrence, firstDate, throughDate, startTime, endTime, endDayOffset, timeZone, freed, endDate }) => {
  const tracked = AvailabilityTracking._rules({ group: household, person }).is({ rule });
  const allowed = CanEditAvailability({ requester, person, household });
  return receive({ session, household, person, rule, kind, recurrence, firstDate, throughDate, startTime, endTime, endDayOffset, timeZone })
    .then(Sessioning.use({ session }).responds({ subject: requester })).then(
      missingHousehold(household), denied(household, allowed), missingResident(allowed, household, person),
      where(allowed, residentExists(household, person), no(tracked), compute(optionalLocalDate, { value: throughDate }, endDate))
        .then(TaskScheduling.updateAvailabilityRule({
          group: household, person, rule, kind, recurrence, firstDate, throughDate: endDate, startTime, endTime, endDayOffset, timeZone,
        }).responds({ freed }))
        .then(respond({ freed })).named("changedLegacyRule"),
      where(allowed, residentExists(household, person), tracked, compute(optionalLocalDate, { value: throughDate }, endDate))
        .then(AvailabilityTracking.update({
          group: household, person, rule, kind, recurrence, firstDate, throughDate: endDate,
          startTime, endTime, endDayOffset, timeZone,
        }).responds({ rule }))
        .then(respond({ freed: [] })).named("updatedRule"),
    );
}, { throughDate: null });

const RemoveAvailabilityRule = route("availability/rules/remove", { person: text, rule: text },
  ({ session, requester, household, person, rule, freed }) => {
    const tracked = AvailabilityTracking._rules({ group: household, person }).is({ rule });
    const allowed = CanEditAvailability({ requester, person, household });
    return receive({ session, household, person, rule }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
      missingHousehold(household), denied(household, allowed), missingResident(allowed, household, person),
      where(allowed, residentExists(household, person), no(tracked))
        .then(TaskScheduling.removeAvailabilityRule({ group: household, person, rule }).responds({ freed }))
        .then(respond({ freed })).named("changedLegacyRule"),
      where(allowed, residentExists(household, person), tracked)
        .then(AvailabilityTracking.remove({ group: household, person, rule }).responds({ rule }))
        .then(respond({ freed: [] })).named("removedRule"),
    );
  });

const SetAvailabilityException = route("availability/occurrence", {
  person: text, rule: text, date: localDate, removed: (value) => typeof value === "boolean",
  kind: nullableValue(availabilityKind), startTime: nullableValue(clock), endTime: nullableValue(clock),
  endDayOffset: nullableValue(endDayOffset),
}, ({ session, requester, household, person, rule, date, removed, kind, startTime, endTime, endDayOffset, freed }) => {
  const tracked = AvailabilityTracking._rules({ group: household, person }).is({ rule });
  const allowed = CanEditAvailability({ requester, person, household });
  return receive({ session, household, person, rule, date, removed, kind, startTime, endTime, endDayOffset })
    .then(Sessioning.use({ session }).responds({ subject: requester })).then(
      missingHousehold(household), denied(household, allowed), missingResident(allowed, household, person),
      where(allowed, residentExists(household, person), no(tracked))
        .then(TaskScheduling.setAvailabilityException({
          group: household, person, rule, date, removed, kind, startTime, endTime, endDayOffset,
        }).responds({ freed }))
        .then(respond({ freed })).named("changedLegacyRule"),
      where(allowed, residentExists(household, person), tracked)
        .then(AvailabilityTracking.setException({
          group: household, person, rule, date, removed, ...(kind && { kind }),
          ...(startTime && { startTime }), ...(endTime && { endTime }), ...(endDayOffset !== null && { endDayOffset }),
        }).responds({ rule, date }))
        .then(respond({ freed: [] })).named("changedOccurrence"),
    );
}, { removed: false, kind: null, startTime: null, endTime: null, endDayOffset: null });

const RetryResidentCleanup = route("residents/cleanup", { person: text }, ({ session, requester, household, person, freed }) => {
  const allowed = CanManageSchedule({ requester, household });
  const resident = residentExists(household, person);
  return receive({ session, household, person }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household), denied(household, allowed),
    where(allowed, resident).then(respond({ error: "RESIDENT_STILL_PRESENT" })).named("stillResident"),
    where(allowed, no(resident)).then(ChorePreferring.clearPerson({ group: household, person }).responds({ group: household, person }))
      .then(TaskScheduling.removePerson({ group: household, person }).responds({ freed }))
      .then(AvailabilityTracking.removePerson({ group: household, person }).responds({}))
      .then(respond({ freed })).named("cleaned"),
  );
});

const CreateTask = route("tasks/create", { chore: text, deadline: nullable(date), interval: nullable(interval) }, (
  { session, requester, household, chore, deadline, interval, due, scheduledInterval, category, weight, task },
) => {
  const allowed = CanManageSchedule({ requester, household });
  const valid = ValidHouseholdChore({ chore, household });
  return receive({ session, household, chore, deadline, interval }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household), denied(household, allowed),
    where(allowed, no(valid.is({}))).then(respond({ error: "NOT_FOUND" })).named("missingChore"),
    where(allowed, valid.is({ category, difficulty: weight }),
      compute(assignmentDate, { value: deadline }, due), compute(assignmentInterval, { value: interval }, scheduledInterval))
      .then(TaskScheduling.add({ group: household, item: chore, category, weight, deadline: due, interval: scheduledInterval }).responds({ task }))
      .then(respond({ task })).named("created"),
  );
}, { deadline: null, interval: null });

const CreateTaskSeries = route("tasks/series/add", {
  chore: text, firstDate: localDate, throughDate: localDate, timeZone: text,
  interval: nullableValue(availabilityTemplate), deadline: nullableValue(deadlineTemplate), defaultAssignee: nullableValue(text),
}, ({ session, requester, household, chore, firstDate, throughDate, timeZone, interval, deadline, defaultAssignee, category, weight, people, rule, task }) => {
  const allowed = CanManageSchedule({ requester, household });
  const valid = ValidHouseholdChore({ chore, household });
  return receive({ session, household, chore, firstDate, throughDate, timeZone, interval, deadline, defaultAssignee })
    .then(Sessioning.use({ session }).responds({ subject: requester })).then(
      missingHousehold(household), denied(household, allowed),
      where(allowed, no(valid.is({}))).then(respond({ error: "NOT_FOUND" })).named("missingChore"),
      where(allowed, compute(optionalAssignee, { person: defaultAssignee }, people), HouseholdManaging._allResidents({ household, people }).is({ all: false }))
        .then(respond({ error: "NOT_FOUND" })).named("missingAssignee"),
      where(allowed, valid.is({ category, difficulty: weight }), compute(optionalAssignee, { person: defaultAssignee }, people),
        HouseholdManaging._allResidents({ household, people }).is({ all: true }))
        .then(TaskScheduling.createTaskSeries({
          group: household, item: chore, category, weight, firstDate, throughDate, timeZone,
          ...(interval && { interval }), ...(deadline && { deadline }), ...(defaultAssignee && { defaultAssignee }),
        }).responds({ rule, task }))
        .then(respond({ rule, task })).named("createdSeries"),
    );
});

const UpdateTaskSeries = route("tasks/series/update", {
  rule: text, chore: text, firstDate: localDate, throughDate: localDate, timeZone: text,
  interval: nullableValue(availabilityTemplate), deadline: nullableValue(deadlineTemplate), defaultAssignee: nullableValue(text),
}, ({ session, requester, household, rule, chore, firstDate, throughDate, timeZone, interval, deadline, defaultAssignee, category, weight, people }) => {
  const allowed = CanManageSchedule({ requester, household });
  const valid = ValidHouseholdChore({ chore, household });
  return receive({ session, household, rule, chore, firstDate, throughDate, timeZone, interval, deadline, defaultAssignee })
    .then(Sessioning.use({ session }).responds({ subject: requester })).then(
      missingHousehold(household), denied(household, allowed),
      where(allowed, no(valid.is({}))).then(respond({ error: "NOT_FOUND" })).named("missingChore"),
      where(allowed, compute(optionalAssignee, { person: defaultAssignee }, people), HouseholdManaging._allResidents({ household, people }).is({ all: false }))
        .then(respond({ error: "NOT_FOUND" })).named("missingAssignee"),
      where(allowed, valid.is({ category, difficulty: weight }), compute(optionalAssignee, { person: defaultAssignee }, people),
        HouseholdManaging._allResidents({ household, people }).is({ all: true }))
        .then(TaskScheduling.updateTaskSeries({
          group: household, rule, item: chore, category, weight, firstDate, throughDate, timeZone,
          ...(interval && { interval }), ...(deadline && { deadline }), ...(defaultAssignee && { defaultAssignee }),
        }).responds({ rule }))
        .then(respond({ rule })).named("updatedSeries"),
    );
});

const RemoveTaskSeries = route("tasks/series/remove", { rule: text }, ({ session, requester, household, rule }) => {
  const allowed = CanManageSchedule({ requester, household });
  return receive({ session, household, rule }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household), denied(household, allowed),
    where(allowed).then(TaskScheduling.removeTaskSeries({ group: household, rule }).responds({ rule }))
      .then(respond({ rule })).named("removedSeries"),
  );
});

const SkipTaskOccurrence = route("tasks/series/skip", { rule: text, date: localDate }, ({ session, requester, household, rule, date }) => {
  const allowed = CanManageSchedule({ requester, household });
  return receive({ session, household, rule, date }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household), denied(household, allowed),
    where(allowed).then(TaskScheduling.skipTaskOccurrence({ group: household, rule, date }).responds({ rule, date }))
      .then(respond({ rule, date })).named("skippedOccurrence"),
  );
});

const DeleteTaskSeriesOccurrences = route("tasks/series/delete-occurrences", {
  rule: text,
  scope: (value) => value === "FOLLOWING" || value === "ALL",
  date: nullableValue(localDate),
}, ({ session, requester, household, rule, scope, date, deleted }) => {
  const allowed = CanManageSchedule({ requester, household });
  return receive({ session, household, rule, scope, date }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household), denied(household, allowed),
    where(allowed).then(TaskScheduling.deleteTaskSeriesOccurrences({
      group: household, rule, scope, ...(date && { date }),
    }).responds({ deleted }))
      .then(respond({ deleted })).named("deletedSeriesOccurrences"),
  );
}, { date: null });

function taskChange(path: string, field: "deadline" | "interval" | undefined) {
  return route(path, { task: text, ...(field === "deadline" ? { deadline: nullable(date) }
    : field === "interval" ? { interval: nullable(interval) } : {}) },
    ({ session, requester, household, task, deadline, interval, timing, from, until, people, legacyPeriods, trackedPeriods, availability }) => {
      const allowed = CanManageSchedule({ requester, household });
      const exists = TaskScheduling._get({ task }).is({ group: household });
      const modifiable = AssignmentIsModifiable({ task, household });
      const input = { session, household, task, ...(field === "deadline" ? { deadline } : field === "interval" ? { interval } : {}) };
      const conversion = field === "deadline" ? [compute(assignmentDate, { value: deadline }, timing)]
        : field === "interval" ? [
          compute(assignmentInterval, { value: interval }, timing),
          compute(intervalCheckWindow, { interval: timing }, { from, until }),
          HouseholdManaging._eligiblePeople({ household }).is({ people }),
          TaskScheduling._availabilityPeriodsForGroup({ group: household, from, until }).is({ periods: legacyPeriods }),
          AvailabilityTracking._availabilityPeriodsForGroup({ group: household, from, until }).is({ periods: trackedPeriods }),
          compute(scheduleCoverage, { people, legacyPeriods, trackedPeriods, from, until }, availability),
        ] : [];
      const change = field === "deadline" ? TaskScheduling.updateDeadline({ task, deadline: timing })
        : field === "interval" ? TaskScheduling.updateInterval({ task, interval: timing, availability }) : TaskScheduling.remove({ task });
      return receive(input).then(Sessioning.use({ session }).responds({ subject: requester })).then(
        missingHousehold(household), denied(household, allowed),
        where(allowed, no(exists)).then(respond({ error: "NOT_FOUND" })).named("missingTask"),
        where(allowed, exists, no(modifiable)).then(respond({ error: "TASK_STATUS_CONFLICT" })).named("completedTask"),
        where(allowed, modifiable, ...conversion).then(change.responds({ task })).then(respond({ task })).named("changed"),
      );
    }, field ? { [field]: null } : {});
}

const RemoveTask = taskChange("tasks/remove", undefined);
const UpdateDeadline = taskChange("tasks/deadline", "deadline");
const UpdateInterval = taskChange("tasks/interval", "interval");

const windowFields = { from: date, until: date };
const windowReads = (from: symbol, until: symbol, fromDate: symbol, untilDate: symbol) => [
  compute(assignmentDate, { value: from }, fromDate),
  compute(assignmentDate, { value: until }, untilDate),
];

function automatic(path: string, weekly: boolean) {
  const fields = weekly ? windowFields : { ...windowFields, onlyUnassigned: (value: unknown) => typeof value === "boolean" };
  return route(path, fields, ({ session, requester, household, from, until, onlyUnassigned, fromDate, untilDate, people, items, choices, preferences, scheduled, unassigned, tasks, coverageUntil, legacyPeriods, trackedPeriods, availability }) => {
    const allowed = CanManageSchedule({ requester, household });
    return receive({ session, household, from, until, ...(!weekly && { onlyUnassigned }) })
      .then(Sessioning.use({ session }).responds({ subject: requester })).then(
        missingHousehold(household), denied(household, allowed),
        where(allowed, ...windowReads(from, until, fromDate, untilDate), is.ge(fromDate, untilDate))
          .then(respond({ error: "SCHEDULE_WINDOW_INVALID" })).named("invalidWindow"),
        where(allowed, ...windowReads(from, until, fromDate, untilDate), is.lt(fromDate, untilDate),
          HouseholdManaging._eligiblePeople({ household }).is({ people }),
          ChoreCataloguing._items({ group: household }).is({ items }),
          ChorePreferring._savedChoices({ group: household }).is({ choices }),
          compute(activeChorePreferences, { people, items, choices }, preferences),
          TaskScheduling._assignmentTasks({ group: household }).is({ tasks }),
          compute(automaticCoverageWindow, { from: fromDate, until: untilDate, tasks }, coverageUntil),
          TaskScheduling._availabilityPeriodsForGroup({ group: household, from: fromDate, until: coverageUntil }).is({ periods: legacyPeriods }),
          AvailabilityTracking._availabilityPeriodsForGroup({ group: household, from: fromDate, until: coverageUntil }).is({ periods: trackedPeriods }),
          compute(scheduleCoverage, { people, legacyPeriods, trackedPeriods, from: fromDate, until: coverageUntil }, availability))
          .then(TaskScheduling.autoSchedule({
            group: household, from: fromDate, until: untilDate, onlyUnassigned: weekly ? true : onlyUnassigned,
            people, preferences, availability,
          }).responds({ scheduled, unassigned })).then(respond({ scheduled, unassigned })).named("scheduled"),
      );
  });
}

const AutoSchedule = automatic("auto-schedule", false);
const WeeklyAutoSchedule = automatic("weekly", true);

const Reset = route("reset", windowFields, ({ session, requester, household, from, until, fromDate, untilDate, cleared }) => {
  const allowed = CanManageSchedule({ requester, household });
  return receive({ session, household, from, until }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household), denied(household, allowed),
    where(allowed, ...windowReads(from, until, fromDate, untilDate))
      .then(TaskScheduling.reset({ group: household, from: fromDate, until: untilDate }).responds({ cleared }))
      .then(respond({ cleared })).named("reset"),
  );
});

const SetSchedule = route("set", { entries },
  ({ session, requester, household, entries, fromDate, untilDate, people, tasks, legacyPeriods, trackedPeriods, eligible, updated }) => {
    const allowed = CanManageSchedule({ requester, household });
    return receive({ session, household, entries }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
      missingHousehold(household), denied(household, allowed),
      where(allowed, compute(assignmentPeople, { entries }, people), HouseholdManaging._allResidents({ household, people }).is({ all: false }))
        .then(respond({ error: "NOT_FOUND" })).named("missingAssignee"),
      where(allowed, compute(assignmentPeople, { entries }, people), HouseholdManaging._allResidents({ household, people }).is({ all: true }),
        TaskScheduling._assignmentTasks({ group: household }).is({ tasks }),
        compute(assignmentWindow, { entries, tasks }, { from: fromDate, until: untilDate }),
        TaskScheduling._availabilityPeriodsForGroup({ group: household, from: fromDate, until: untilDate }).is({ periods: legacyPeriods }),
        AvailabilityTracking._availabilityPeriodsForGroup({ group: household, from: fromDate, until: untilDate }).is({ periods: trackedPeriods }),
        compute(eligibleAssignmentRows, { entries, tasks, legacyPeriods, trackedPeriods, from: fromDate, until: untilDate }, eligible))
        .then(TaskScheduling.setSchedule({ group: household, entries, eligible }).responds({ entries: updated }))
        .then(respond({ entries: updated })).named("assigned"),
    );
  });

const GetSchedule = route("schedule", windowFields, ({ session, requester, household, from, until, fromDate, untilDate, asOf }) => {
  const allowed = CanReadSchedule({ requester, household });
  return receive({ session, household, from, until }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household), denied(household, allowed),
    where(allowed, ...windowReads(from, until, fromDate, untilDate), is.ge(fromDate, untilDate))
      .then(respond({ error: "SCHEDULE_WINDOW_INVALID" })).named("invalidWindow"),
    where(allowed, ...windowReads(from, until, fromDate, untilDate), is.lt(fromDate, untilDate), now(asOf))
      .then(respond({ tasks: HouseholdSchedule({ household, from: fromDate, until: untilDate, asOf }) })).named("schedule"),
  );
});

const GetMyTasks = route("mine", {
  ...windowFields, mode: (value) => value === "all" || value === "assigned" || value === "completed",
}, ({ session, requester, household, from, until, mode, fromDate, untilDate, asOf }) => {
  const allowed = CanReadSchedule({ requester, household });
  return receive({ session, household, from, until, mode }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household), denied(household, allowed),
    where(allowed, ...windowReads(from, until, fromDate, untilDate), is.ge(fromDate, untilDate))
      .then(respond({ error: "SCHEDULE_WINDOW_INVALID" })).named("invalidWindow"),
    where(allowed, ...windowReads(from, until, fromDate, untilDate), is.lt(fromDate, untilDate), now(asOf))
      .then(respond({ tasks: MyTasks({ household, from: fromDate, until: untilDate, person: requester, mode, asOf }) })).named("tasks"),
  );
}, { mode: "all" });

const GetTotal = route("total", { person: text }, ({ session, requester, household, person, workload }) => {
  const allowed = CanReadHouseholdDetails({ requester, household, person });
  return receive({ session, household, person }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household), denied(household, allowed), missingResident(allowed, household, person),
    where(allowed, residentExists(household, person), TaskScheduling._workload({ group: household, person }).is({ workload }))
      .then(respond({ workload })).named("total"),
  );
});

const GetAvailability = route("availability", { person: text }, ({ session, requester, household, person }) => {
  const allowed = CanReadHouseholdDetails({ requester, household, person });
  return receive({ session, household, person }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household), denied(household, allowed), missingResident(allowed, household, person),
    where(allowed, residentExists(household, person))
      .then(respond({ availability: PersonAvailability({ household, person }) })).named("availability"),
  );
});

const GetAvailabilityWindow = route("availability/window", { person: text, ...windowFields },
  ({ session, requester, household, person, from, until, fromDate, untilDate, availability, rules, legacyAvailability, legacyRules, trackedRules }) => {
    const allowed = CanReadHouseholdDetails({ requester, household, person });
    return receive({ session, household, person, from, until }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
      missingHousehold(household), denied(household, allowed), missingResident(allowed, household, person),
      where(allowed, residentExists(household, person), ...windowReads(from, until, fromDate, untilDate), is.ge(fromDate, untilDate))
        .then(respond({ error: "SCHEDULE_WINDOW_INVALID" })).named("invalidWindow"),
      where(allowed, residentExists(household, person), ...windowReads(from, until, fromDate, untilDate), is.lt(fromDate, untilDate),
        TaskScheduling._availabilityRead({ group: household, person, from: fromDate, until: untilDate }).is({ availability: legacyAvailability, rules: legacyRules }),
        AvailabilityTracking._windowRows({ group: household, person, from: fromDate, until: untilDate }).is({ rows: trackedRules }),
        compute(combineAvailabilityWindow, { legacyAvailability, legacyRules, trackedRules }, { availability, rules }))
        .then(respond({ availability, rules })).named("window"),
    );
  });

const GetEffectiveAvailability = route("availability/effective", { person: text, ...windowFields },
  ({ session, requester, household, person, from, until, fromDate, untilDate, intervals, legacyPeriods, trackedPeriods }) => {
    const allowed = CanReadHouseholdDetails({ requester, household, person });
    return receive({ session, household, person, from, until }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
      missingHousehold(household), denied(household, allowed), missingResident(allowed, household, person),
      where(allowed, residentExists(household, person), ...windowReads(from, until, fromDate, untilDate), is.ge(fromDate, untilDate))
        .then(respond({ error: "SCHEDULE_WINDOW_INVALID" })).named("invalidWindow"),
      where(allowed, residentExists(household, person), ...windowReads(from, until, fromDate, untilDate), is.lt(fromDate, untilDate),
        TaskScheduling._availabilityPeriods({ group: household, person, from: fromDate, until: untilDate }).is({ periods: legacyPeriods }),
        AvailabilityTracking._availabilityPeriods({ group: household, person, from: fromDate, until: untilDate }).is({ periods: trackedPeriods }),
        compute(effectiveAvailability, { legacyPeriods, trackedPeriods, from: fromDate, until: untilDate }, intervals))
        .then(respond({ intervals }))
        .named("effectiveAvailability"),
    );
  });

const GetHouseholdOverview = route("overview", {}, ({ session, requester, household }) => {
  const allowed = CanManageSchedule({ requester, household });
  return receive({ session, household }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household), denied(household, allowed),
    where(allowed).then(respond({ residents: HouseholdOverview({ household }) })).named("overview"),
  );
});

export const assignmentHttpErrors = {
  TASK_NOT_FOUND: "NOT_FOUND", AVAILABILITY_NOT_FOUND: "NOT_FOUND",
  AVAILABILITY_RULE_INVALID: "INVALID_REQUEST",
  TASK_INTERVAL_INVALID: "INVALID_REQUEST", TASK_WEIGHT_INVALID: "INVALID_REQUEST",
  SCHEDULE_WINDOW_INVALID: "INVALID_REQUEST", PREFERENCES_INVALID: "INVALID_REQUEST",
  SCHEDULE_ENTRIES_INVALID: "INVALID_REQUEST", TASK_STATUS_CONFLICT: "CONFLICT",
  PERSON_NOT_AVAILABLE: "CONFLICT", RESIDENT_STILL_PRESENT: "CONFLICT",
} as const;

export const composition = {
  CanManageSchedule, CanReadSchedule, CanEditAvailability, CanReadHouseholdDetails,
  ValidHouseholdChore, AssignmentIsModifiable,
  PersonAvailability, ResidentWorkload, HouseholdOverview, ChoreDetails, ScheduleTaskDetails, HouseholdSchedule, PersonalTaskMatches, MyTasks,
  ResidentRemoved, AvailabilityAdded, AvailabilityUpdated, AvailabilityRemoved, AvailabilityExceptionChanged,
  RetryResidentCleanup, AddAvailability, RemoveAvailability,
  AddAvailabilityRule, UpdateAvailabilityRule, RemoveAvailabilityRule, SetAvailabilityException,
  CreateTask, CreateTaskSeries, UpdateTaskSeries, RemoveTaskSeries, SkipTaskOccurrence, DeleteTaskSeriesOccurrences, RemoveTask,
  UpdateDeadline, UpdateInterval, AutoSchedule, WeeklyAutoSchedule, Reset, SetSchedule,
  GetSchedule, GetMyTasks, GetTotal, GetAvailability, GetAvailabilityWindow, GetEffectiveAvailability, GetHouseholdOverview,
};
