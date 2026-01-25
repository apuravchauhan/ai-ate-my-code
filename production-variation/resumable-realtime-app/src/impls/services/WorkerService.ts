import { Worker } from 'worker_threads';
import path from 'path';
import { Config } from '../common/Config.js';
import { Logger } from '../common/Logger.js';
import { ILoggable } from '../../interfaces/ILoggable.js';
import { IWorkerService } from '../../interfaces/IWorkerService.js';
import { WorkType, WorkTypeDataMap } from '../../models/WorkTypes.js';
import { ErrorCode } from '../../models/ErrorCodes.js';

interface PendingTask {
  resolve: (value: any) => void;
  reject: (error: Error) => void;
  timeout: NodeJS.Timeout;
}

export class WorkerService implements IWorkerService, ILoggable {
  private worker: Worker;
  private pendingTasks: Map<string, PendingTask> = new Map();
  private requestCounter = 0;
  private readonly TASK_TIMEOUT_MS = 30000;
  private workerErrorHandler?: (error: Error) => void;
  private workerExitHandler?: (code: number) => void;
  private messageHandler: (message: any) => void;

  constructor() {
    const rootPath = Config.getRootPath();
    const workerPath = rootPath.includes('/src')
      ? path.resolve(rootPath, '../dist/scripts/worker-startup-script.js')
      : path.resolve(rootPath, 'scripts/worker-startup-script.js');

    Logger.debug(this.getClassName(), 'Initializing worker', workerPath);

    this.worker = new Worker(workerPath);

    this.messageHandler = this.handleMsgFromWorker.bind(this);
    this.workerErrorHandler = this.handleErrorFromWorker.bind(this);
    this.workerExitHandler = this.handleExitFromWorker.bind(this);

    this.worker.on('message', this.messageHandler);
    this.worker.on('error', this.workerErrorHandler);
    this.worker.on('exit', this.workerExitHandler);

    Logger.debug(this.getClassName(), 'Worker initialized successfully');
  }

  getClassName(): string {
    return this.constructor.name;
  }

  async submitWork<T extends keyof WorkTypeDataMap>(workType: T, data: WorkTypeDataMap[T]): Promise<string> {
    const requestId = `${workType}-${++this.requestCounter}`;

    Logger.debug(this.getClassName(), 'Submitting work [type] [requestId]', workType, requestId);

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pendingTasks.delete(requestId);
        Logger.error(this.getClassName(), 'Work timed out [requestId]',
          new Error(ErrorCode.INTERNAL_WORKER_TIMEOUT), requestId);

        reject(new Error(ErrorCode.INTERNAL_WORKER_TIMEOUT));
      }, this.TASK_TIMEOUT_MS);

      this.pendingTasks.set(requestId, {
        resolve: (value: string) => {
          clearTimeout(timeout);
          resolve(value);
        },
        reject: (error: Error) => {
          clearTimeout(timeout);
          reject(error);
        },
        timeout
      });

      this.worker.postMessage({ type: workType, requestId, data });

    });
  }

  async loadConversation(sessionId: string): Promise<string> {
    const requestId = `${WorkType.LOAD_CONVERSATION}-${++this.requestCounter}`;

    Logger.debug(this.getClassName(), 'Loading conversation [sessionId] [requestId]', sessionId, requestId);

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pendingTasks.delete(requestId);
        Logger.error(this.getClassName(), 'Load conversation timed out [requestId]',
          new Error(ErrorCode.INTERNAL_WORKER_TIMEOUT), requestId);

        reject(new Error(ErrorCode.INTERNAL_WORKER_TIMEOUT));
      }, this.TASK_TIMEOUT_MS);

      this.pendingTasks.set(requestId, {
        resolve: (value: string) => {
          clearTimeout(timeout);
          resolve(value);
        },
        reject: (error: Error) => {
          clearTimeout(timeout);
          reject(error);
        },
        timeout
      });

      this.worker.postMessage({ type: WorkType.LOAD_CONVERSATION, requestId, data: { sessionId } });
    });
  }

  private handleMsgFromWorker(message: any): void {
    if (message.type === WorkType.CONVERSATION_RESPONSE) {
      const pending = this.pendingTasks.get(message.requestId);
      if (pending) {
        Logger.debug(this.getClassName(), 'Work completed [requestId]', message.requestId);

        if (message.error) {
          pending.reject(new Error(message.error));
        } else {
          pending.resolve(message.requestId);
        }

        this.pendingTasks.delete(message.requestId);
      }
    }

    if (message.type === WorkType.LOAD_CONVERSATION_RESPONSE) {
      const pending = this.pendingTasks.get(message.requestId);
      if (pending) {
        Logger.debug(this.getClassName(), 'Load conversation completed [requestId]', message.requestId);

        if (message.error) {
          pending.reject(new Error(message.error));
        } else {
          pending.resolve(message.result || '');
        }

        this.pendingTasks.delete(message.requestId);
      }
    }
  }

  private handleErrorFromWorker(error: Error): void {
    Logger.error(this.getClassName(), 'Worker error', error);
    console.error('FATAL: Worker thread error - triggering graceful shutdown');
    process.kill(process.pid, 'SIGTERM');
  }

  private handleExitFromWorker(code: number): void {
    if (code !== 0) {
      Logger.error(this.getClassName(), 'Worker stopped unexpectedly', new Error(ErrorCode.INTERNAL_WORKER_ERROR), code);
      console.error('FATAL: Worker thread died - triggering graceful shutdown');
      process.kill(process.pid, 'SIGTERM');
    }
    Logger.debug(this.getClassName(), 'Worker exited cleanly');
  }

  async cleanup(): Promise<void> {
    Logger.debug(this.getClassName(), 'Cleanup initiated [pending]', this.pendingTasks.size);

    this.worker.off('message', this.messageHandler);
    if (this.workerErrorHandler) {
      this.worker.off('error', this.workerErrorHandler);
      this.workerErrorHandler = undefined;
    }
    if (this.workerExitHandler) {
      this.worker.off('exit', this.workerExitHandler);
      this.workerExitHandler = undefined;
    }

    for (const pending of this.pendingTasks.values()) {
      clearTimeout(pending.timeout);
      pending.reject(new Error(ErrorCode.INTERNAL_WORKER_SHUTDOWN));
    }
    this.pendingTasks.clear();

    this.worker.postMessage({ type: WorkType.SHUTDOWN });

    Logger.debug(this.getClassName(), 'Waiting for worker to terminate...');
    await new Promise<void>((resolve) => {
      const forceTerminateTimeout = setTimeout(() => {
        this.worker.terminate();
        resolve();
      }, 5000);

      this.worker.once('exit', () => {
        clearTimeout(forceTerminateTimeout);
        resolve();
      });
    });

    Logger.debug(this.getClassName(), 'Cleanup complete');
  }
}
