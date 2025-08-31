import { prisma } from "@/lib/db";
import { createResumeSummaryFromFile } from "@/lib/openai";
import { decryptApiKey } from "@/lib/encryption";
import pino from "pino";

const logger = pino();

const WORKER_CONCURRENCY = parseInt(process.env.WORKER_CONCURRENCY || "3");
const MAX_ATTEMPTS = 5;
const INITIAL_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 60 * 1000; // 60 seconds

export class JobWorker {
  private isRunning = false;
  private workers: Promise<void>[] = [];

  async start() {
    if (this.isRunning) {
      logger.warn("Worker already running");
      return;
    }

    this.isRunning = true;
    logger.info(`Starting job worker with concurrency ${WORKER_CONCURRENCY}`);

    // Start worker processes
    for (let i = 0; i < WORKER_CONCURRENCY; i++) {
      this.workers.push(this.workerLoop(i));
    }

    // Wait for all workers to complete (shouldn't happen unless stopped)
    await Promise.all(this.workers);
  }

  async stop() {
    logger.info("Stopping job worker");
    this.isRunning = false;
    await Promise.all(this.workers);
  }

  private async workerLoop(workerId: number) {
    logger.info(`Worker ${workerId} started`);

    while (this.isRunning) {
      try {
        const job = await this.claimNextJob();

        if (!job) {
          // No jobs available, wait a bit
          await this.sleep(5000);
          continue;
        }

        logger.info(
          `Worker ${workerId} processing job ${job.id} (${job.type})`
        );
        await this.processJob(job);
      } catch (error) {
        logger.error({ error, workerId }, "Error in worker loop");
        await this.sleep(1000);
      }
    }

    logger.info(`Worker ${workerId} stopped`);
  }

  private async claimNextJob() {
    try {
      // Atomic job claiming using raw SQL
      const result = await prisma.$executeRaw`
        UPDATE Job 
        SET status = 'processing', updatedAt = datetime('now')
        WHERE id = (
          SELECT id FROM Job 
          WHERE status = 'queued' 
          AND nextRunAt <= datetime('now')
          ORDER BY nextRunAt ASC, createdAt ASC
          LIMIT 1
        )
      `;

      if (result === 0) {
        return null; // No jobs to process
      }

      // Find the job we just claimed
      const job = await prisma.job.findFirst({
        where: { status: "processing" },
        orderBy: { updatedAt: "desc" },
      });

      return job;
    } catch (error) {
      logger.error({ error }, "Error claiming job");
      return null;
    }
  }

  private async processJob(job: any) {
    try {
      switch (job.type) {
        case "REFRESH_RESUME_SUMMARY":
          await this.processResumeRefresh(job);
          break;
        case "GENERATE_EMAIL":
          await this.processEmailGeneration(job);
          break;
        case "GENERATE_CAMPAIGN_EMAIL":
          await this.processCampaignEmailGeneration(job);
          break;
        default:
          throw new Error(`Unknown job type: ${job.type}`);
      }

      // Mark job as completed
      await prisma.job.update({
        where: { id: job.id },
        data: { status: "done" },
      });

      logger.info(`Job ${job.id} completed successfully`);
    } catch (error) {
      logger.error({ error, jobId: job.id }, "Job processing failed");
      await this.handleJobError(job, error);
    }
  }

  private async processResumeRefresh(job: any) {
    const payload = JSON.parse(job.payload);
    const { resumeId, model, schemaVersion } = payload;

    // Get resume
    const resume = await prisma.resume.findUnique({
      where: { id: resumeId },
    });

    if (!resume) {
      throw new Error(`Resume ${resumeId} not found`);
    }

    // Get OpenAI API key
    const apiKey = await this.getOpenAIApiKey(job.userId);
    if (!apiKey) {
      throw new Error(
        "OpenAI API key not configured. Please add your API key in the credentials section."
      );
    }

    // Generate summary using file directly
    const summaryData = await createResumeSummaryFromFile(
      apiKey,
      resume.filePath,
      resume.contentType,
      model
    );

    // Calculate digest
    const digest = this.calculateSummaryDigest(
      resume.fileSha256,
      model,
      schemaVersion
    );

    // Check if summary with this digest already exists
    const existingSummary = await prisma.resumeSummary.findFirst({
      where: { resumeId, digest },
    });

    if (existingSummary) {
      logger.info(
        `Summary with digest ${digest} already exists for resume ${resumeId}`
      );
      return;
    }

    // Create new summary
    const ttlDays = parseInt(process.env.RESUME_SUMMARY_TTL_DAYS || "3");
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + ttlDays);

    await prisma.resumeSummary.create({
      data: {
        resumeId,
        model,
        digest,
        summaryJson: JSON.stringify(summaryData),
        expiresAt,
        schemaVersion,
      },
    });

    logger.info(`Created summary for resume ${resumeId} with digest ${digest}`);
  }

  private async processEmailGeneration(job: any) {
    // TODO: Implement email generation
    logger.info("Email generation not yet implemented");
    throw new Error("Email generation not yet implemented");
  }

  private async getOpenAIApiKey(userId: string): Promise<string | null> {
    try {
      const credential = await prisma.apiCredential.findFirst({
        where: { userId, provider: "openai" },
      });

      if (!credential?.apiKeyCiphertext) {
        return null;
      }

      return decryptApiKey(credential.apiKeyCiphertext);
    } catch (error) {
      logger.error({ error, userId }, "Failed to get OpenAI API key");
      return null;
    }
  }

  private calculateSummaryDigest(
    fileSha256: string,
    model: string,
    schemaVersion: number
  ): string {
    const crypto = require("crypto");
    return crypto
      .createHash("sha256")
      .update(`${fileSha256}|${model}|${schemaVersion}`)
      .digest("hex");
  }

  private async processCampaignEmailGeneration(job: any) {
    const payload = JSON.parse(job.payload);
    const {
      campaignId,
      recipientId,
      contactId,
      templateId,
      resumeId,
      variables,
    } = payload;

    logger.info(
      `Processing campaign email generation for recipient ${recipientId}`
    );

    // Get the campaign recipient
    const recipient = await prisma.campaignRecipient.findUnique({
      where: { id: recipientId },
      include: {
        contact: true,
        campaign: {
          include: {
            template: true,
            resume: {
              include: {
                summaries: {
                  where: {
                    expiresAt: {
                      gt: new Date(),
                    },
                  },
                  orderBy: {
                    createdAt: "desc",
                  },
                  take: 1,
                },
              },
            },
          },
        },
      },
    });

    if (!recipient) {
      throw new Error(`Campaign recipient ${recipientId} not found`);
    }

    if (!recipient.campaign.template) {
      throw new Error(`Template not found for campaign ${campaignId}`);
    }

    // Update recipient status to processing
    await prisma.campaignRecipient.update({
      where: { id: recipientId },
      data: { status: "processing" },
    });

    try {
      // Get OpenAI API key
      const apiKey = await this.getOpenAIApiKey(job.userId);
      if (!apiKey) {
        throw new Error(
          "OpenAI API key not configured. Please add your API key in the credentials section."
        );
      }

      // Prepare template context
      const templateVariables = JSON.parse(variables || "{}");
      const resumeData = recipient.campaign.resume?.summaries[0]
        ? JSON.parse(recipient.campaign.resume.summaries[0].summaryJson)
        : null;

      const contactInfo = {
        firstName: recipient.contact.firstName,
        lastName: recipient.contact.lastName,
        email: recipient.contact.email,
        company: recipient.contact.company,
        title: recipient.contact.role, // Use 'role' from schema
      };

      // Generate email using template and OpenAI
      const { generateEmailFromTemplate } = await import("@/lib/openai");
      const emailResult = await generateEmailFromTemplate(
        apiKey,
        recipient.campaign.template.bodyHbs,
        resumeData,
        contactInfo
      );

      // Update recipient with generated email
      await prisma.campaignRecipient.update({
        where: { id: recipientId },
        data: {
          status: "drafted",
          subject: emailResult.subject,
          bodyHtml: emailResult.bodyHtml,
          bodyText: emailResult.bodyText,
        },
      });

      logger.info(`Successfully generated email for recipient ${recipientId}`);
    } catch (error) {
      // Update recipient status to failed
      await prisma.campaignRecipient.update({
        where: { id: recipientId },
        data: {
          status: "failed",
          lastError: error instanceof Error ? error.message : String(error),
        },
      });

      throw error; // Re-throw to be handled by job error handler
    }
  }

  private async handleJobError(job: any, error: any) {
    const attempts = job.attempts + 1;
    const errorMessage = error instanceof Error ? error.message : String(error);

    if (attempts >= MAX_ATTEMPTS) {
      // Max attempts reached, mark as error
      await prisma.job.update({
        where: { id: job.id },
        data: {
          status: "error",
          attempts,
          payload: JSON.stringify({
            ...JSON.parse(job.payload),
            lastError: errorMessage,
          }),
        },
      });
      logger.error(`Job ${job.id} failed after ${attempts} attempts`);
    } else {
      // Schedule retry with exponential backoff
      const backoffMs = Math.min(
        INITIAL_BACKOFF_MS * Math.pow(2, attempts - 1),
        MAX_BACKOFF_MS
      );
      const nextRunAt = new Date(Date.now() + backoffMs);

      await prisma.job.update({
        where: { id: job.id },
        data: {
          status: "queued",
          attempts,
          nextRunAt,
          payload: JSON.stringify({
            ...JSON.parse(job.payload),
            lastError: errorMessage,
          }),
        },
      });

      logger.warn(
        `Job ${job.id} failed, retrying in ${backoffMs}ms (attempt ${attempts}/${MAX_ATTEMPTS})`
      );
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
