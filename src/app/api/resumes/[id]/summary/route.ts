import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { generateResumeRefreshIdempotencyKey } from "@/lib/utils";
import { createHash } from "crypto";

type Params = {
  id: string;
};

// GET /api/resumes/[id]/summary - Get current summary
export async function GET(
  request: NextRequest,
  { params }: { params: Params }
) {
  try {
    const resume = await prisma.resume.findUnique({
      where: { id: params.id },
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
    });

    if (!resume) {
      return NextResponse.json({ error: "Resume not found" }, { status: 404 });
    }

    if (resume.summaries.length === 0) {
      return NextResponse.json(
        {
          error: "No valid summary found",
          hint: "Use POST /api/resumes/:id/refresh to generate a summary",
        },
        { status: 404 }
      );
    }

    const summary = resume.summaries[0];
    return NextResponse.json({
      summary: {
        ...summary,
        summaryJson: JSON.parse(summary.summaryJson),
      },
    });
  } catch (error) {
    console.error("Error fetching resume summary:", error);
    return NextResponse.json(
      { error: "Failed to fetch resume summary" },
      { status: 500 }
    );
  }
}

// POST /api/resumes/[id]/refresh - Force re-summarize
export async function POST(
  request: NextRequest,
  { params }: { params: Params }
) {
  try {
    const resume = await prisma.resume.findUnique({
      where: { id: params.id },
    });

    if (!resume) {
      return NextResponse.json({ error: "Resume not found" }, { status: 404 });
    }

    // Create job to refresh summary
    const model = process.env.OPENAI_MODEL_SUMMARY || "gpt-4o-mini";
    const idempotencyKey = generateResumeRefreshIdempotencyKey(
      resume.id,
      resume.fileSha256,
      model,
      1 // schema version
    );

    // Check if job already exists
    const existingJob = await prisma.job.findUnique({
      where: { idemKey: idempotencyKey },
    });

    if (existingJob) {
      return NextResponse.json({
        message: "Refresh job already queued",
        jobId: existingJob.id,
      });
    }

    const job = await prisma.job.create({
      data: {
        type: "REFRESH_RESUME_SUMMARY",
        userId: resume.userId,
        resumeId: resume.id,
        idemKey: idempotencyKey,
        payload: JSON.stringify({
          resumeId: resume.id,
          model,
          schemaVersion: 1,
        }),
      },
    });

    return NextResponse.json({
      message: "Resume refresh queued",
      jobId: job.id,
    });
  } catch (error) {
    console.error("Error refreshing resume summary:", error);
    return NextResponse.json(
      { error: "Failed to queue resume refresh" },
      { status: 500 }
    );
  }
}

// PUT /api/resumes/[id]/summary - Update resume summary
export async function PUT(
  request: NextRequest,
  { params }: { params: Params }
) {
  try {
    const { summaryData } = await request.json();
    const resumeId = params.id;

    // Verify the resume exists
    const resume = await prisma.resume.findUnique({
      where: { id: resumeId },
    });

    if (!resume) {
      return NextResponse.json({ error: "Resume not found" }, { status: 404 });
    }

    // Create a digest for the new summary data
    const summaryJsonString = JSON.stringify(summaryData);
    const digest = createHash("sha256").update(summaryJsonString).digest("hex");

    // Find the current latest summary
    const currentSummary = await prisma.resumeSummary.findFirst({
      where: {
        resumeId,
        expiresAt: {
          gt: new Date(),
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    if (currentSummary) {
      // Update the existing summary
      await prisma.resumeSummary.update({
        where: {
          id: currentSummary.id,
        },
        data: {
          summaryJson: summaryJsonString,
          digest,
          model: "user-edited",
        },
      });
    } else {
      // Create a new summary if none exists
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 3); // Expire in 3 days

      await prisma.resumeSummary.create({
        data: {
          resumeId,
          model: "user-edited",
          digest,
          summaryJson: summaryJsonString,
          expiresAt,
          schemaVersion: 1,
        },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating resume summary:", error);
    return NextResponse.json(
      { error: "Failed to update summary" },
      { status: 500 }
    );
  }
}
