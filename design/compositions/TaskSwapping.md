# TaskSwapping

Residents trade assigned tasks one for one. A resident offers one of their open tasks to whoever holds a task they want; that person accepts or declines, and the proposer can withdraw the offer while it is pending. `Trading` records each offer and its answer. `TaskScheduling` owns the assignments, so an accepted swap exchanges the two assignees in a single `setSchedule` batch. The overseer is not involved: the swap shows up in the household schedule as two manual assignments.

Every swap endpoint requires a signed-in resident of the household, checked by the [CanSwapIn view](view:TaskSwapping.CanSwapIn). A missing household returns `NOT_FOUND`; a non-resident gets `ACCESS_DENIED`.

## Offering a swap

The [ProposeSwap endpoint](reaction:TaskSwapping.ProposeSwap) takes the task the requester offers and the task they want. The [HoldsOpenTask view](view:TaskSwapping.HoldsOpenTask) confirms that the offered task is incomplete and assigned to the requester, and the [OpenTaskHolder view](view:TaskSwapping.OpenTaskHolder) finds who holds the wanted task, which makes that person the recipient. Either check failing returns `SWAP_TASK_INVALID`.

Availability is checked up front with `TaskScheduling._isAvailable`, because `setSchedule` would refuse the exchange later anyway: the requester must be available for the wanted task and the recipient for the offered task, or the request returns `PERSON_NOT_AVAILABLE`. `Trading.propose` refuses a trade with yourself or of a task for itself (`TRADE_INVALID`) and an identical offer that is already pending (`TRADE_DUPLICATE`).

```endpoints
TaskSwapping.ProposeSwap at /swaps/propose
```

## Answering a swap

Only the recipient can accept or decline; only the proposer can withdraw. Anyone else gets `NOT_FOUND`, so other residents cannot learn which offers exist.

The [AcceptSwap endpoint](reaction:TaskSwapping.AcceptSwap) reads the offer's terms through the [PendingOffer view](view:TaskSwapping.PendingOffer); an offer that was already answered or withdrawn returns `OFFER_NOT_PENDING`. Before changing anything it re-checks that both tasks are still open and still held by the same people, returning `SWAP_OUT_OF_DATE` otherwise, and that both people are still available, returning `PERSON_NOT_AVAILABLE` otherwise. Other pending offers involving the same tasks are not cancelled; once either task changes hands, accepting them returns `SWAP_OUT_OF_DATE`, and the recipient can decline them.

When every check passes, the [swapEntries computation](computation:swapEntries) builds the two entries, `TaskScheduling.setSchedule` exchanges the assignees, and `Trading.accept` settles the offer. Because all checks run first, neither step is expected to refuse. Two simultaneous accepts of the same offer are not fully guarded: the frontend disables the button while a request is in flight.

The [DeclineSwap endpoint](reaction:TaskSwapping.DeclineSwap) and [WithdrawSwap endpoint](reaction:TaskSwapping.WithdrawSwap) settle a pending offer without touching the schedule. `Trading` refuses an offer that is no longer pending with `OFFER_NOT_PENDING`.

```endpoints
TaskSwapping.AcceptSwap at /swaps/accept
TaskSwapping.DeclineSwap at /swaps/decline
TaskSwapping.WithdrawSwap at /swaps/withdraw
```

```computations
intervalBounds(interval: Interval) : Interval
  Exposes the start and end of the task interval.
availabilityCovers(start: DateTime, end: DateTime, legacyPeriods: AvailabilityPeriods, trackedPeriods: AvailabilityPeriods) : AvailabilityResult
  Checks for full coverage when both sources are combined.
swapEntries(offered: String, requested: String, proposer: String, recipient: String) : ScheduleEntries
  Returns two schedule entries: the offered task assigned to the recipient and the requested task assigned to the proposer.
```

## Reading swaps

The [ListSwaps endpoint](reaction:TaskSwapping.ListSwaps) returns every offer the requester proposed or received in the household, newest first, using the [MySwaps former](former:TaskSwapping.MySwaps). Each row is formed by the [SwapDetails former](former:TaskSwapping.SwapDetails): the offer's people, status, and timestamps, plus a card for each task from the [SwapTask former](former:TaskSwapping.SwapTask) with its chore name, timing, and current status. A task that was removed since the offer was made appears as blank.

```endpoints
TaskSwapping.ListSwaps at /swaps/mine
```
