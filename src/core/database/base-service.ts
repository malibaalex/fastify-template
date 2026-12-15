import { prisma } from "@/core/database/db.js";
import { Page, Pagination } from "@/types/db.js";

abstract class BaseService<TData = unknown, TResult = unknown> {
  protected database = prisma;

  protected readonly PAGE_SIZE = 10;

  protected abstract transaction(data?: TData): Promise<TResult | null>;

  public async call(data?: TData): Promise<TResult | null> {
    return this.transaction(data);
  }

  protected cursor(data: Page): Pagination {
    const skip = (data.page - 1) * data.pageSize;
    const take = data.pageSize;

    return { take, skip };
  }
}

export default BaseService;
