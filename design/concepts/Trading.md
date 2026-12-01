# Trading

## Purpose

Let one person offer to exchange an item they hold for another person's item, and let the other person accept or decline.

*Prevents*: an exchange agreed outside the app is lost, applied twice, or applied after one side changed their mind.

## Principle

Alice offers Bob her dishes item in exchange for his trash item. The offer is pending until Bob answers. Bob accepts it, so the offer is recorded as accepted and can no longer be accepted, declined, or withdrawn. Alice then offers Carl a trade and withdraws it before Carl answers; Carl can no longer accept it.

## Types

```types
external Group
  The group in which the trade takes place.

external Person
  A person who proposes or receives a trade.

external Item
  An item one person holds and could hand to the other.

OfferStatus is PENDING or ACCEPTED or DECLINED or WITHDRAWN
  The lifecycle of an offer.
```

## State

```state
a set of Offers with
  a group Group
  a proposer Person
  a recipient Person
  an offered Item
  a requested Item
  a status OfferStatus
  a createdAt DateTime
  an optional resolvedAt DateTime

Rule: an offer's proposer and recipient differ
Rule: an offer's offered and requested items differ
Rule: an offer has resolvedAt exactly when its status is not PENDING
Rule: at most one PENDING offer exists for the same group, proposer, recipient, offered item, and requested item
Rule: the composition checks that the proposer holds the offered item and the recipient holds the requested item
```

## Actions

```actions
propose(group: Group, proposer: Person, recipient: Person, offered: Item, requested: Item) : returns (offer: Offer)
  where proposer is recipient or offered is requested
  then
    refuses TRADE_INVALID "A trade needs two different people and two different items."
  where a PENDING offer already has the same group, proposer, recipient, offered, and requested
  then
    refuses TRADE_DUPLICATE "This trade has already been offered."
  where the trade is valid and not already pending
  then
    add a new PENDING offer with group, proposer, recipient, offered, requested, and createdAt set to now
    returns offer

accept(offer: Offer) : returns (offer: Offer)
  where offer is not in Offers
  then
    refuses OFFER_NOT_FOUND "There is no such trade offer."
  where offer's status is not PENDING
  then
    refuses OFFER_NOT_PENDING "This trade offer has already been answered or withdrawn."
  where offer's status is PENDING
  then
    set offer's status to ACCEPTED and resolvedAt to now
    returns offer

decline(offer: Offer) : returns (offer: Offer)
  where offer is not in Offers
  then
    refuses OFFER_NOT_FOUND "There is no such trade offer."
  where offer's status is not PENDING
  then
    refuses OFFER_NOT_PENDING "This trade offer has already been answered or withdrawn."
  where offer's status is PENDING
  then
    set offer's status to DECLINED and resolvedAt to now
    returns offer

withdraw(offer: Offer) : returns (offer: Offer)
  where offer is not in Offers
  then
    refuses OFFER_NOT_FOUND "There is no such trade offer."
  where offer's status is not PENDING
  then
    refuses OFFER_NOT_PENDING "This trade offer has already been answered or withdrawn."
  where offer's status is PENDING
  then
    set offer's status to WITHDRAWN and resolvedAt to now
    returns offer
```

## Queries

```queries
_get(offer: Offer) : optional (group: Group, proposer: Person, recipient: Person, offered: Item, requested: Item, status: OfferStatus, createdAt: DateTime, resolvedAt?: DateTime)
  Returns the offer's details, or no row for an unknown offer.

_offers(group: Group, person: Person) : many (offer: Offer)
  Returns the offers in group that person proposed or received, newest first by createdAt with ties broken by offer identity. Returns no rows when none match.
```
