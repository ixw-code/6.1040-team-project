# AvailabilityTracking

## Purpose

Let people define when a person is available or unavailable in a group. Expand weekly rules only for a bounded time window.

*Prevents*: a weekly availability rule loses its local time after a timezone change, or an unavailable exception is ignored.

## Principle

Alice is available every Wednesday from 2 PM to 5 PM. On one Wednesday, she is unavailable from 3 PM to 4 PM. Her effective availability for that date is 2–3 PM and 4–5 PM. The exception does not change other Wednesdays.

## Types

```types
external Group
  The group where availability applies.

external Person
  The person whose availability is recorded.

AvailabilityKind is AVAILABLE or UNAVAILABLE
  Whether a period adds to or blocks availability.

Recurrence is ONCE or WEEKLY
  Whether a rule applies once or repeats each week.

opaque LocalDate
  A calendar date in YYYY-MM-DD form, interpreted in the rule's timezone.

opaque LocalTime
  A wall-clock time in HH:mm form, interpreted in the rule's timezone.

opaque AvailabilityRuleSet
  A set of availability rules with occurrence exceptions.

opaque AvailabilityExceptionSet
  A set of date-specific removals and interval overrides.

opaque AvailabilityWindow
  A bounded set of expanded rule occurrences with their local dates and intervals.

opaque AvailabilityPeriodSet
  A set of availability kinds and intervals expanded for one bounded window.

opaque GroupAvailabilityPeriodSet
  Availability periods for all people in one bounded group window.

opaque Availability
  An availability occurrence identity.

opaque IntervalSet
  A set of half-open intervals.

opaque Interval
  A half-open interval with a start and end DateTime.
```

## State

```state
a set of AvailabilityRules with
  a group Group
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
  exceptions AvailabilityExceptionSet

Rule: each rule belongs to one person in one group
Rule: a WEEKLY rule has a finite throughDate on or after firstDate
Rule: an ONCE rule has no throughDate
Rule: every interval ends after it starts
Rule: weekly occurrences retain their local weekday and wall-clock time across timezone offset changes
Rule: effective availability is the union of AVAILABLE intervals minus the union of UNAVAILABLE intervals
Rule: an exception applies only to a valid occurrence date of its rule
```

## Actions

```actions
add(group: Group, person: Person, kind: AvailabilityKind, recurrence: Recurrence, firstDate: LocalDate, throughDate?: LocalDate, startTime: LocalTime, endTime: LocalTime, endDayOffset: Number, timeZone: String): returns (rule: AvailabilityRule)
  where rule fields are invalid, the recurrence range is not finite, or the local interval is invalid
  then
    refuses AVAILABILITY_RULE_INVALID "Availability rule fields are invalid."
  where fields are valid
  then
    create the rule with no occurrence exceptions
    returns rule

update(group: Group, person: Person, rule: AvailabilityRule, kind: AvailabilityKind, recurrence: Recurrence, firstDate: LocalDate, throughDate?: LocalDate, startTime: LocalTime, endTime: LocalTime, endDayOffset: Number, timeZone: String): returns (rule: AvailabilityRule)
  where the rule does not belong to the person and group
  then
    refuses AVAILABILITY_NOT_FOUND "There is no such availability rule."
  where rule fields are invalid
  then
    refuses AVAILABILITY_RULE_INVALID "Availability rule fields are invalid."
  where the rule belongs to the person and group and fields are valid
  then
    update the rule, preserving exceptions for weekly rules and clearing them for one-time rules
    returns rule

remove(group: Group, person: Person, rule: AvailabilityRule): returns (rule: AvailabilityRule)
  where the rule does not belong to the person and group
  then
    refuses AVAILABILITY_NOT_FOUND "There is no such availability rule."
  where the rule belongs to the person and group
  then
    remove the rule
    returns rule

setException(group: Group, person: Person, rule: AvailabilityRule, date: LocalDate, removed?: Flag, kind?: AvailabilityKind, startTime?: LocalTime, endTime?: LocalTime, endDayOffset?: Number): returns (rule: AvailabilityRule, date: LocalDate)
  where the rule does not contain the requested occurrence date, or exception fields are invalid
  then
    refuses AVAILABILITY_NOT_FOUND "There is no such availability occurrence."
  where the occurrence exists and exception fields are valid
  then
    replace the exception for date, or remove it when no override is supplied
    returns rule, date

removePerson(group: Group, person: Person): returns (person: Person, removed: Number)
  where a person has availability rules in the group
  then
    remove the person's rules and exceptions from the group
    returns person, removed
  where the person has no availability rules in the group
  then
    make no changes
    returns person, removed
```

## Queries

```queries
_rules(group: Group, person: Person) : many (rule: AvailabilityRule, person: Person, kind: AvailabilityKind, recurrence: Recurrence, firstDate: LocalDate, throughDate?: LocalDate, startTime: LocalTime, endTime: LocalTime, endDayOffset: Number, timeZone: String, exceptions: AvailabilityExceptionSet)
  Returns the person's rules in the group, ordered by firstDate then rule. Returns no rows when none match.

_windowRows(group: Group, person: Person, from: DateTime, until: DateTime) : one (rows: AvailabilityWindow)
  Returns the bounded expansion as one result for composition.

_window(group: Group, person: Person, from: DateTime, until: DateTime) : many (availability: Availability, person: Person, rule: AvailabilityRule, occurrenceDate: LocalDate, kind: AvailabilityKind, recurrence: Recurrence, firstDate: LocalDate, throughDate?: LocalDate, startTime: LocalTime, endTime: LocalTime, endDayOffset: Number, timeZone: String, exceptions: AvailabilityExceptionSet, interval: Interval)
  Expands occurrences that intersect the half-open window. A weekly occurrence with zero duration after a daylight-saving transition is skipped. Orders rows by interval start then rule. Returns no rows when no occurrence matches.

_availabilityPeriods(group: Group, person: Person, from: DateTime, until: DateTime) : one (periods: AvailabilityPeriodSet)
  Returns each expanded occurrence's kind and interval for composition with legacy availability. Returns an empty set when none match.

_availabilityPeriodsForGroup(group: Group, from: DateTime, until: DateTime) : one (periods: GroupAvailabilityPeriodSet)
  Returns each expanded occurrence's person, kind, and interval for the group in the bounded window. Returns an empty set when no occurrence matches.

_effectiveAvailability(group: Group, person: Person, from: DateTime, until: DateTime) : many (interval: Interval)
  Returns unioned AVAILABLE intervals minus all UNAVAILABLE intervals, clipped to the half-open window. Orders rows by start. Returns no rows when none match.

_isAvailable(group: Group, person: Person, interval: Interval) : one (available: Flag)
  Returns true only when effective availability completely covers interval. Returns false when no rules cover the interval.

_hasAvailability(group: Group) : one (available: Flag)
  Returns whether the group has at least one rule, or false when it has none.
```
