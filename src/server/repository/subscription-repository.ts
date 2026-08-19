import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Subscription, SubscriptionStatus } from "@/server/domain/types";

const DATA_DIRECTORY = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIRECTORY, "subscriptions.json");

export interface SubscriptionRepository {
  /** Resolves to `null` when the store has never been written, which is how the service knows to seed. */
  findAll(): Promise<Subscription[] | null>;
  replaceAll(subscriptions: Subscription[]): Promise<void>;
  insert(subscription: Subscription): Promise<Subscription[]>;
  updateStatus(
    id: string,
    status: SubscriptionStatus,
  ): Promise<Subscription[] | null>;
}

/**
 * Every write is chained onto this promise so two concurrent requests cannot
 * read-modify-write over each other and lose a record.
 */
let writeLock: Promise<unknown> = Promise.resolve();

function withWriteLock<T>(task: () => Promise<T>): Promise<T> {
  const result = writeLock.then(task, task);
  writeLock = result.catch(() => undefined);

  return result;
}

function isMissingFileError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "ENOENT"
  );
}

async function readFromDisk(): Promise<Subscription[] | null> {
  try {
    const raw = await readFile(DATA_FILE, "utf8");
    const parsed: unknown = JSON.parse(raw);

    return Array.isArray(parsed) ? (parsed as Subscription[]) : [];
  } catch (error) {
    if (isMissingFileError(error)) {
      return null;
    }

    throw error;
  }
}

async function writeToDisk(subscriptions: Subscription[]): Promise<void> {
  await mkdir(DATA_DIRECTORY, { recursive: true });
  await writeFile(
    DATA_FILE,
    `${JSON.stringify(subscriptions, null, 2)}\n`,
    "utf8",
  );
}

export const subscriptionRepository: SubscriptionRepository = {
  findAll: readFromDisk,

  replaceAll(subscriptions) {
    return withWriteLock(async () => {
      await writeToDisk(subscriptions);
    });
  },

  insert(subscription) {
    return withWriteLock(async () => {
      const current = (await readFromDisk()) ?? [];
      const next = [...current, subscription];
      await writeToDisk(next);

      return next;
    });
  },

  updateStatus(id, status) {
    return withWriteLock(async () => {
      const current = (await readFromDisk()) ?? [];
      if (!current.some((subscription) => subscription.id === id)) {
        return null;
      }

      const next = current.map((subscription) =>
        subscription.id === id ? { ...subscription, status } : subscription,
      );
      await writeToDisk(next);

      return next;
    });
  },
};
