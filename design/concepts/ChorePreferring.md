# ChorePreferring

## Purpose

Let a person record which reusable chores they prefer or want to avoid in a group.

*Prevents*: a preference for one chore applies to every chore in its category.

## Principle

Alice prefers to wash dishes and wants to avoid cleaning the oven. She records two choices for her household. Other chores default to neutral. If Alice clears a choice, that chore returns to neutral.

## Types

```types
external Group
  The group in which the preference applies.

external Person
  The person who expresses the preference.

external Item
  The reusable work item.

PreferenceLevel is PREFER or NEUTRAL or AVOID
  The person's preference for the item.

opaque ChoiceRows
  A list of rows, each with person: Person, item: Item, and preferenceLevel: PreferenceLevel.
```

## State

```state
a set of Preferences with
  a group Group
  a person Person
  an item Item
  a preferenceLevel PreferenceLevel
  unique group and person and item

Rule: state stores only PREFER and AVOID
Rule: a missing preference has level NEUTRAL
```

## Actions

```actions
set(group: Group, person: Person, item: Item, preferenceLevel: PreferenceLevel) : returns (item: Item)
  where preferenceLevel is invalid
  then
    refuses PREFERENCE_LEVEL_INVALID "Preference level must be PREFER, NEUTRAL, or AVOID."
  where preferenceLevel is NEUTRAL
  then
    remove the record for group, person, and item if it exists
    returns item
  where preferenceLevel is PREFER or AVOID
  then
    create or replace the level for group, person, and item
    returns item

clear(group: Group, person: Person, item: Item) : returns (item: Item)
  where the key or scope is supplied
  then
    remove the record for group, person, and item if it exists
    returns item

clearPerson(group: Group, person: Person) : returns (group: Group, person: Person)
  where the key or scope is supplied
  then
    remove all preferences for the person in the group
    returns group, person

clearItem(group: Group, item: Item) : returns (group: Group, item: Item)
  where the key or scope is supplied
  then
    remove all preferences for the item in the group
    returns group, item

clearGroup(group: Group) : returns (group: Group)
  where the key or scope is supplied
  then
    remove all preferences in the group
    returns group
```

## Queries

```queries
_get(group: Group, person: Person, item: Item) : one (preferenceLevel: PreferenceLevel)
  Returns the recorded level, or NEUTRAL if the key has no record.

_preferences(group: Group) : many (person: Person, item: Item, preferenceLevel: PreferenceLevel)
  Returns the recorded choices in the group, ordered by person and then item identifier. Returns no rows if the group has no records.

_savedChoices(group: Group) : one (choices: ChoiceRows)
  Returns the same choices as _preferences in a single record. The list is empty for a group with no records.
```
