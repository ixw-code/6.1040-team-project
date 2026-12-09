# Household Management

Household Management allows people to establish and manage households, including their residents, overseer, work categories, and resident preferences.

HouseholdManaging stores households, residencies, and categories. ChorePreferring stores each resident’s choices for reusable chores. ChoreCataloguing associates reusable chores with households and categories, while TaskScheduling associates tasks and resident availability with households.

## Creating households

A signed-in person can create a household and automatically become its overseer and first resident. The [CreateHousehold endpoint](reaction:HouseholdManagement.CreateHousehold) invokes `HouseholdManaging.create` with the household name and requesting person. Each endpoint resolves the requester through `Sessioning.use` using the existing session cookie. The session subject is a `Registering.User`, which is also the binding for `HouseholdManaging.Person`.

Requests are refused with `HOUSEHOLD_NAME_INVALID` for invalid names, or `UNAUTHENTICATED` if the requester is not signed in. The shared session action signals this as `NOT_SIGNED_IN`, which the HTTP policy exposes as `UNAUTHORIZED`.

```endpoints
HouseholdManagement.CreateHousehold at /households/create
```

## Managing residents

The overseer can add residents to their household. The [CanManageHousehold view](view:HouseholdManagement.CanManageHousehold) verifies their authorization. The [AddResident endpoint](reaction:HouseholdManagement.AddResident) looks up the exact username with `Registering._byUsername`, then passes the resulting user ID to `HouseholdManaging.addResident`. Missing chore preferences default to `NEUTRAL`.

Residents can leave voluntarily, while the overseer can remove other residents. The [CanRemoveResident view](view:HouseholdManagement.CanRemoveResident) checks that the requester is the resident being removed or the household overseer. The [RemoveResident endpoint](reaction:HouseholdManagement.RemoveResident) invokes `HouseholdManaging.removeResident`.

Successful removal returns the residency, household, and person. The [ClearFormerResidentPreferences reaction](reaction:HouseholdManagement.ClearFormerResidentPreferences) clears the former resident’s choices after it checks that the resident is absent. The [ResidentRemoved reaction](reaction:ChoreAssignments.ResidentRemoved) uses these results and invokes `TaskScheduling.removePerson` to clear the departing resident's availability and incomplete assignments. Completed task history is preserved. If scheduling cleanup faults, the request can return an internal error after removal has persisted. The overseer can retry through the [RetryResidentCleanup endpoint](reaction:ChoreAssignments.RetryResidentCleanup). The overseer must transfer oversight before leaving.

Requests are refused with `NOT_FOUND` for nonexistent households, unknown usernames, or nonexistent residents, `HOUSEHOLD_RESIDENT_CONFLICT` for duplicate residency, or `HOUSEHOLD_OVERSEER_CONFLICT` when removing the overseer. Unauthorized requests return `ACCESS_DENIED`; unauthenticated requests return `UNAUTHENTICATED`.

```endpoints
HouseholdManagement.AddResident at /households/residents/add
HouseholdManagement.RemoveResident at /households/residents/remove
```

## Managing household details and oversight

The overseer can rename their household or transfer oversight to another resident. The [CanManageHousehold view](view:HouseholdManagement.CanManageHousehold) verifies their permission.

The [RenameHousehold endpoint](reaction:HouseholdManagement.RenameHousehold) invokes `HouseholdManaging.rename`, while the [SetOverseer endpoint](reaction:HouseholdManagement.SetOverseer) invokes `HouseholdManaging.setOverseer`. Transferring oversight does not change household membership or existing task assignments.

Requests are refused with `NOT_FOUND` for nonexistent households or residents, or `HOUSEHOLD_NAME_INVALID` for invalid names. Unauthorized requests return `ACCESS_DENIED`; unauthenticated requests return `UNAUTHENTICATED`.

```endpoints
HouseholdManagement.RenameHousehold at /households/rename
HouseholdManagement.SetOverseer at /households/overseer
```

## Managing categories

The overseer can create, rename, or remove categories for organizing the household's chores. The [CanManageHousehold view](view:HouseholdManagement.CanManageHousehold) verifies their permission.

The [AddCategory endpoint](reaction:HouseholdManagement.AddCategory) invokes `HouseholdManaging.addCategory`. The [RenameCategory endpoint](reaction:HouseholdManagement.RenameCategory) invokes `HouseholdManaging.renameCategory`. Category names must be unique within the household.

The [RemoveCategory endpoint](reaction:HouseholdManagement.RemoveCategory) checks whether the category is referenced by existing chores in `ChoreCataloguing` or tasks in `TaskScheduling` before invoking `HouseholdManaging.removeCategory`.

Requests are refused with `NOT_FOUND` for nonexistent households or categories, `CATEGORY_NAME_INVALID` for invalid names, or `CATEGORY_NAME_CONFLICT` for duplicate names. Category removal is additionally refused with `CATEGORY_IN_USE` if dependent chores or tasks exist. Unauthorized requests return `ACCESS_DENIED`; unauthenticated requests return `UNAUTHENTICATED`.

```endpoints
HouseholdManagement.AddCategory at /households/categories/add
HouseholdManagement.RenameCategory at /households/categories/rename
HouseholdManagement.RemoveCategory at /households/categories/remove
```

## Setting preferences

Residents can choose `PREFER`, `NEUTRAL`, or `AVOID` for each reusable chore in their household. A missing choice means `NEUTRAL`. The concept stores only `PREFER` and `AVOID`.

The [CanEditPreference view](view:HouseholdManagement.CanEditPreference) verifies the requester is the resident whose choice changes. The [SetPreference endpoint](reaction:HouseholdManagement.SetPreference) checks chore ownership through `ChoreCataloguing._get`. It invokes `ChorePreferring.set` with the household, person, chore, and level. It returns the chore identity. Setting `NEUTRAL` clears the choice.

The [PreferenceTargetExists view](view:HouseholdManagement.PreferenceTargetExists) checks membership and chore ownership. The [ClearOrphanPreference reaction](reaction:HouseholdManagement.ClearOrphanPreference) checks the target after a write. It clears the choice if the resident or chore no longer belongs to the household.

Requests for a missing resident or an unknown or foreign chore return `NOT_FOUND`. An invalid level returns `PREFERENCE_LEVEL_INVALID`. Unauthorized requests return `ACCESS_DENIED`. Signed-out requests return `NOT_SIGNED_IN`.

```endpoints
HouseholdManagement.SetPreference at /households/preferences/set
```

## Removing chores

The [GetChores endpoint](reaction:HouseholdManagement.GetChores) lists reusable chore definitions for a household resident through the [HouseholdChores former](former:HouseholdManagement.HouseholdChores). The overseer uses the [CreateChore endpoint](reaction:HouseholdManagement.CreateChore) and [UpdateChore endpoint](reaction:HouseholdManagement.UpdateChore) to maintain definitions. Both check oversight and category ownership before invoking ChoreCataloguing. Updating a chore applies its details, difficulty, requirements, and references in order; a later refusal can leave earlier updates saved. A missing household, category, or chore returns `NOT_FOUND`; invalid names and difficulty are refused by ChoreCataloguing.

```endpoints
HouseholdManagement.GetChores at /households/chores
HouseholdManagement.CreateChore at /households/chores/create
HouseholdManagement.UpdateChore at /households/chores/update
```

The [RemoveChore endpoint](reaction:HouseholdManagement.RemoveChore) checks overseer access and chore ownership before it invokes `ChoreCataloguing.remove`. It then deactivates recurring task rules for that chore through `TaskScheduling`, so later generation cannot create tasks from a removed chore. A missing or foreign chore returns `NOT_FOUND`. The [ClearRemovedChorePreferences reaction](reaction:HouseholdManagement.ClearRemovedChorePreferences) clears choices for the removed chore. Existing tasks retain their snapshots.

```endpoints
HouseholdManagement.RemoveChore at /households/chores/remove
```

## Reading household information

Signed-in people can retrieve the households they belong to through the [MyHouseholds endpoint](reaction:HouseholdManagement.MyHouseholds), which uses the [PersonHouseholds former](former:HouseholdManagement.PersonHouseholds) to collect rows from `HouseholdManaging._householdsByPerson`.

Residents can view their household's details, residents, and categories. The [CanReadHousehold view](view:HouseholdManagement.CanReadHousehold) verifies household membership.

The [GetHousehold endpoint](reaction:HouseholdManagement.GetHousehold) uses the [HouseholdDetails former](former:HouseholdManagement.HouseholdDetails) to combine `HouseholdManaging._household`, `_residents`, and `_categories`.

The [GetResidents endpoint](reaction:HouseholdManagement.GetResidents) and [GetCategories endpoint](reaction:HouseholdManagement.GetCategories) use the [HouseholdResidents former](former:HouseholdManagement.HouseholdResidents) and [HouseholdCategories former](former:HouseholdManagement.HouseholdCategories) to retrieve their corresponding lists from HouseholdManaging.

Residents can retrieve their own chore preferences, while the overseer can retrieve any resident's preferences. The [CanReadPreferences view](view:HouseholdManagement.CanReadPreferences) verifies these permissions. The [GetPreferences endpoint](reaction:HouseholdManagement.GetPreferences) uses the [ResidentPreferences former](former:HouseholdManagement.ResidentPreferences) to collect saved choices for current chores from `ChorePreferring._preferences`. Each row contains the chore ID and level. Omitted chores default to `NEUTRAL`.

Requests are refused with `NOT_FOUND` when the household or requested resident does not exist, `ACCESS_DENIED` when the requester lacks permission to access the information, or `UNAUTHENTICATED` when the requester is not signed in.

```endpoints
HouseholdManagement.MyHouseholds at /households/mine
HouseholdManagement.GetHousehold at /households/get
HouseholdManagement.GetResidents at /households/residents
HouseholdManagement.GetCategories at /households/categories
HouseholdManagement.GetPreferences at /households/preferences
```

## Removing households

The overseer can permanently remove a household. The [CanManageHousehold view](view:HouseholdManagement.CanManageHousehold) verifies their permission.

The [RemoveHousehold endpoint](reaction:HouseholdManagement.RemoveHousehold) checks that no chores, tasks, or availability remain associated with the household, including availability recorded for people no longer resident before invoking `HouseholdManaging.remove`. Removing the household also removes its residencies and categories. The [ClearRemovedHouseholdPreferences reaction](reaction:HouseholdManagement.ClearRemovedHouseholdPreferences) clears any remaining choices.

Requests are refused with `NOT_FOUND` if the household does not exist. Removal is additionally refused with `HOUSEHOLD_IN_USE` if dependent chores, tasks, or availability remain. Unauthorized requests return `ACCESS_DENIED`; unauthenticated requests return `UNAUTHENTICATED`.

```endpoints
HouseholdManagement.RemoveHousehold at /households/remove
```

## Notes

### Assumptions

ChoreAssignments reads residents from HouseholdManaging and chore choices from ChorePreferring. Household membership and oversight control access.

Resident removal triggers scheduling cleanup through ChoreAssignments. The existing retry endpoint also retries preference cleanup. Cleanup actions are idempotent. Sync Engine does not roll back a removal if a later cleanup action fails. If chore or household cleanup faults after removal, an operator can rerun the corresponding concept cleanup action.

### Legacy category preferences

The old contract stored a level for every resident and category in the household document. A category choice does not identify the individual chores a resident meant. The new contracts neither read nor convert those values. Routine household and category edits preserve the embedded legacy values.

Before upgrading an environment with any legacy `PREFER` or `AVOID` values, export those values with their household, person, and category identities. Block the upgrade until the team approves how residents will confirm their choices for individual chores. Keep the export for review before removing legacy data. Automatically initialized `NEUTRAL` values need no chore records. The old preference request with a `category` field now fails validation.

Alpha supports household creation, membership management, oversight, categories, preferences, household information retrieval, and restricted deletion.

### Extensions

A future version may introduce a `Roling` concept or expand the `HouseholdManaging` concept for multiple administrators and more granular permissions.

A future invitation workflow could require residents to accept household membership instead of allowing the overseer to add them directly.

Household deletion may eventually support cascading deletion or archival of dependent chores, tasks, and historical records.