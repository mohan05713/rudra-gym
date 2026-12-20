import { app } from './app.js';
import { assertProductionSecrets, env } from './config/env.js';
import { startScheduledJobs } from './services/scheduler.js';

assertProductionSecrets();

app.listen(env.port, () => {
  console.log(`Rudra Gym backend running on http://localhost:${env.port}`);
  if (env.enableCronJobs) {
    startScheduledJobs();
    console.log('Scheduled expiry reminder cron job active (daily 09:00).');
  }
});
