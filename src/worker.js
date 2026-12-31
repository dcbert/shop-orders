import { jobs } from "./jobs/index.js";

// Runs, one after the other, each job whose time has come. The start is stored, so a restart does not run a job early.
export async function runDueJobs(ctx, list = jobs) {
  for (const job of list) {
    const now = ctx.clock();
    const last = ctx.db.prepare("SELECT started_at FROM job_runs WHERE name = ?").get(job.name);
    if (last && now - new Date(last.started_at) < job.everyMinutes * 60_000) continue;
    ctx.db.prepare("INSERT OR REPLACE INTO job_runs (name, started_at) VALUES (?, ?)").run(job.name, now.toISOString());
    try {
      await job.run(ctx);
    } catch (error) {
      ctx.log(`job ${job.name} failed: ${error.stack}`);
    }
  }
}

// Looks for due jobs once a minute. The next look starts only when the jobs of this one have ended.
export function startWorker(ctx) {
  const look = async () => {
    await runDueJobs(ctx);
    setTimeout(look, 60_000).unref();
  };
  return look();
}
