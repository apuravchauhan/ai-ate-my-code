import { WorkTypeDataMap } from '../models/WorkTypeModels.js';

export interface IWorkerService {
  submitWork<T extends keyof WorkTypeDataMap>(workType: T, data: WorkTypeDataMap[T]): Promise<string>;
  cleanup(): Promise<void>;
}
