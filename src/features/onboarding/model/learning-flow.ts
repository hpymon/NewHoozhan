// Trainee UI navigation and read-to-completion orchestration. Shared report and
// legacy demo models are intentionally unchanged; only confirmed API results count.
type StageProgress = { count: number; total: number };
type TaskResources = { id: string; resourceIds: readonly string[] };
type Progress = { read: readonly string[]; done: readonly string[] };

type ProgressService<T extends Progress> = {
  read: (id: string, read: boolean) => Promise<T>;
  completion: (id: string, completed: boolean) => Promise<T>;
  publish: (result: T) => void;
};

export function canFinishStage(stage: StageProgress): boolean {
  return stage.count === stage.total;
}

export function canVisitStage(stages: readonly StageProgress[], index: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < stages.length && stages.slice(0, index).every(canFinishStage);
}

function allResourcesRead(task: TaskResources, read: readonly string[]): boolean {
  return task.resourceIds.length > 0 && task.resourceIds.every(id => read.includes(id));
}

export async function saveResourceProgress<T extends Progress>(initial: T, tasks: readonly TaskResources[], resourceId: string, read: boolean, service: ProgressService<T>): Promise<T> {
  // Read is persisted first. The backend may already complete a task; do not
  // issue duplicate writes, or overwrite progress for unrelated tasks.
  let result = await service.read(resourceId, read);
  service.publish(result);
  for (const task of tasks) {
    if (!task.resourceIds.includes(resourceId)) continue;
    const fullyRead = allResourcesRead(task, result.read);
    const shouldReopen = !read && allResourcesRead(task, initial.read) && !fullyRead;
    const desired = fullyRead ? true : shouldReopen ? false : undefined;
    if (desired === undefined || result.done.includes(task.id) === desired) continue;
    result = await service.completion(task.id, desired);
    service.publish(result);
  }
  return result;
}
