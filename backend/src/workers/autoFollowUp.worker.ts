import { Queue, Worker } from 'bullmq';
import { redisConnection } from '../config/redis';
import { autoFollowUpService } from '../services/autoFollowUp.service';

const QUEUE_NAME = 'auto-follow-up';
const SCHEDULER_ID = 'auto-follow-up-sweep';
// How often to look for conversations that went quiet; a follow-up goes out at most
// this long after the 2-hour mark.
const SWEEP_INTERVAL_MS = 5 * 60 * 1000;

const autoFollowUpQueue = new Queue(QUEUE_NAME, { connection: redisConnection });

// One sweep at a time, even with several backend processes: BullMQ hands each
// scheduled run to a single worker.
export const autoFollowUpWorker = new Worker(
  QUEUE_NAME,
  async () => autoFollowUpService.runSweep(),
  { connection: redisConnection, concurrency: 1 },
);

autoFollowUpWorker.on('failed', (job, err) => {
  console.error(`[AutoFollowUpWorker] Sweep ${job?.id} failed:`, err);
});

autoFollowUpQueue
  .upsertJobScheduler(SCHEDULER_ID, { every: SWEEP_INTERVAL_MS }, { name: 'sweep', opts: { removeOnComplete: true, removeOnFail: 50 } })
  .catch((err: unknown) => console.error('[AutoFollowUpWorker] Failed to schedule sweep:', err));
