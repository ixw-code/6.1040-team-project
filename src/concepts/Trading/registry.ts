import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import spec from "@design/concepts/Trading.md" with { type: "text" };
import { OfferNotFound, OfferNotPending, TradeDuplicate, TradeInvalid, TradingConcept } from "./Trading.ts";

export const trading = registerConcept({
  class: TradingConcept,
  spec,
  refusals: {
    TRADE_INVALID: TradeInvalid,
    TRADE_DUPLICATE: TradeDuplicate,
    OFFER_NOT_FOUND: OfferNotFound,
    OFFER_NOT_PENDING: OfferNotPending,
  },
});
