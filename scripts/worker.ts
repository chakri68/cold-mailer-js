#!/usr/bin/env node

import { JobWorker } from "../src/lib/worker";
import pino from "pino";

const logger = pino();

async function main() {
  logger.info("Starting Cold Mailer job worker");

  const worker = new JobWorker();

  // Handle graceful shutdown
  process.on("SIGINT", async () => {
    logger.info("Received SIGINT, shutting down gracefully");
    await worker.stop();
    process.exit(0);
  });

  process.on("SIGTERM", async () => {
    logger.info("Received SIGTERM, shutting down gracefully");
    await worker.stop();
    process.exit(0);
  });

  try {
    await worker.start();
  } catch (error) {
    logger.error({ error }, "Worker failed to start");
    process.exit(1);
  }
}

main().catch((error) => {
  logger.error({ error }, "Unhandled error in worker");
  process.exit(1);
});
