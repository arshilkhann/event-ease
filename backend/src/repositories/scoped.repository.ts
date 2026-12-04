import { FilterQuery, Model, Types, UpdateQuery } from 'mongoose';

/**
 * Multi-tenant isolation boundary (Architecture.pdf p.4):
 * Injects `orgId` into every filter and write for tenant-scoped collections.
 */
export class ScopedRepository<T extends { orgId: Types.ObjectId }> {
  private readonly orgObjectId: Types.ObjectId;

  constructor(private readonly model: Model<T>, orgId: string | Types.ObjectId) {
    this.orgObjectId = typeof orgId === 'string' ? new Types.ObjectId(orgId) : orgId;
  }

  private scopeFilter(filter: FilterQuery<T> = {}): FilterQuery<T> {
    return { ...filter, orgId: this.orgObjectId } as FilterQuery<T>;
  }

  find(filter: FilterQuery<T> = {}) {
    return this.model.find(this.scopeFilter(filter));
  }

  async findOne(filter: FilterQuery<T> = {}) {
    return this.model.findOne(this.scopeFilter(filter));
  }

  async findById(id: string | Types.ObjectId) {
    return this.model.findOne(this.scopeFilter({ _id: id } as FilterQuery<T>));
  }

  async countDocuments(filter: FilterQuery<T> = {}) {
    return this.model.countDocuments(this.scopeFilter(filter));
  }

  async create(doc: Omit<Partial<T>, 'orgId'>) {
    return this.model.create({ ...doc, orgId: this.orgObjectId } as T);
  }

  async findOneAndUpdate(
    filter: FilterQuery<T>,
    update: UpdateQuery<T>,
    options: { new?: boolean } = { new: true }
  ) {
    return this.model.findOneAndUpdate(this.scopeFilter(filter), update, options);
  }

  async updateMany(filter: FilterQuery<T>, update: UpdateQuery<T>) {
    return this.model.updateMany(this.scopeFilter(filter), update);
  }
}
