import { MongoServerError, type Db } from "mongodb";

export class TradeInvalid extends Error {}
export class TradeDuplicate extends Error {}
export class OfferNotFound extends Error {}
export class OfferNotPending extends Error {}

type GroupRef = { group: string };
type PersonRef = { person: string };
type OfferRef = { offer: string };
type OfferStatus = "PENDING" | "ACCEPTED" | "DECLINED" | "WITHDRAWN";
type Terms = GroupRef & { proposer: string; recipient: string; offered: string; requested: string };
type OfferDetails = Terms & { status: OfferStatus; createdAt: Date; resolvedAt?: Date };
type OfferDocument = OfferDetails & { _id: string };

export class TradingConcept {
  private indexes: Promise<unknown> | undefined;

  constructor(private readonly getDb: () => Db) {}

  #offers() {
    return this.getDb().collection<OfferDocument>("trading_offers");
  }

  #ensureIndexes() {
    this.indexes ??= Promise.all([
      // Only one identical offer may be pending at a time, even under concurrent requests.
      this.#offers().createIndex(
        { group: 1, proposer: 1, recipient: 1, offered: 1, requested: 1 },
        { unique: true, partialFilterExpression: { status: "PENDING" }, name: "one_pending_offer" },
      ),
      this.#offers().createIndex({ group: 1, proposer: 1, createdAt: -1 }),
      this.#offers().createIndex({ group: 1, recipient: 1, createdAt: -1 }),
    ]).catch((error: unknown) => {
      this.indexes = undefined;
      throw error;
    });
    return this.indexes;
  }

  async propose({ group, proposer, recipient, offered, requested }: Terms): Promise<OfferRef> {
    if (proposer === recipient || offered === requested) {
      throw new TradeInvalid("A trade needs two different people and two different items.");
    }
    await this.#ensureIndexes();
    const offer = crypto.randomUUID();
    try {
      await this.#offers().insertOne({
        _id: offer, group, proposer, recipient, offered, requested, status: "PENDING", createdAt: new Date(),
      });
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) {
        throw new TradeDuplicate("This trade has already been offered.");
      }
      throw error;
    }
    return { offer };
  }

  async accept({ offer }: OfferRef): Promise<OfferRef> {
    return this.#resolve(offer, "ACCEPTED");
  }

  async decline({ offer }: OfferRef): Promise<OfferRef> {
    return this.#resolve(offer, "DECLINED");
  }

  async withdraw({ offer }: OfferRef): Promise<OfferRef> {
    return this.#resolve(offer, "WITHDRAWN");
  }

  // The status filter makes answering atomic: of two concurrent answers, only one finds the offer pending.
  async #resolve(offer: string, status: Exclude<OfferStatus, "PENDING">): Promise<OfferRef> {
    const updated = await this.#offers().updateOne(
      { _id: offer, status: "PENDING" },
      { $set: { status, resolvedAt: new Date() } },
    );
    if (updated.matchedCount === 1) return { offer };
    if (await this.#offers().countDocuments({ _id: offer }, { limit: 1 }) === 0) {
      throw new OfferNotFound("There is no such trade offer.");
    }
    throw new OfferNotPending("This trade offer has already been answered or withdrawn.");
  }

  async _get({ offer }: OfferRef): Promise<OfferDetails[]> {
    const found = await this.#offers().findOne({ _id: offer });
    if (!found) return [];
    const { _id, resolvedAt, ...details } = found;
    return [resolvedAt === undefined ? details : { ...details, resolvedAt }];
  }

  async _offers({ group, person }: GroupRef & PersonRef): Promise<OfferRef[]> {
    const rows = await this.#offers()
      .find({ group, $or: [{ proposer: person }, { recipient: person }] }, { projection: { _id: 1 } })
      .sort({ createdAt: -1, _id: 1 })
      .toArray();
    return rows.map(({ _id }) => ({ offer: _id }));
  }
}
