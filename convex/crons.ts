import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// 09:00 UTC is 4–5 a.m. in New York, after the AI budget resets at midnight.
crons.cron("reset demo data", "0 9 * * *", internal.demo.reset, {});

export default crons;
