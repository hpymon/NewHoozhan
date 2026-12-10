// The tour completion is not an authentication credential: storing only a
// user/organization-scoped acknowledgement avoids repeating it on refresh.
type TourStorage = Pick<Storage, "getItem" | "setItem">;

function storageKey(userId: number, organizationId: number): string {
  return `hoozhan:welcome-tour:seen:v1:user:${userId}:organization:${organizationId}`;
}

function browserStorage(): TourStorage | null {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function hasSeenWelcomeTour(userId: number, organizationId: number, storage: TourStorage | null = browserStorage()): boolean {
  try {
    return storage?.getItem(storageKey(userId, organizationId)) === "1";
  } catch {
    return false;
  }
}

export function markWelcomeTourSeen(userId: number, organizationId: number, storage: TourStorage | null = browserStorage()): boolean {
  try {
    if (!storage) return false;
    storage.setItem(storageKey(userId, organizationId), "1");
    return true;
  } catch {
    return false;
  }
}
