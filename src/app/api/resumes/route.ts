import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ensureResumesDir, extractTextFromFile } from "@/lib/file-processing";
import {
  calculateFileSha256,
  generateResumeRefreshIdempotencyKey,
} from "@/lib/utils";
import fs from "fs";
import path from "path";

// GET /api/resumes - List all resumes for the user
export async function GET(request: NextRequest) {
  try {
    // For now, we'll use a hardcoded user ID - in a real app, this would come from authentication
    const userId = "user-1";

    const resumes = await prisma.resume.findMany({
      where: { userId },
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
      orderBy: {
        updatedAt: "desc",
      },
    });

    const resumesWithStatus = resumes.map((resume) => ({
      id: resume.id,
      name: resume.name,
      contentType: resume.contentType,
      createdAt: resume.createdAt,
      updatedAt: resume.updatedAt,
      fileSha256: resume.fileSha256,
      hasValidSummary: resume.summaries.length > 0,
      latestSummary: resume.summaries[0]
        ? {
            ...resume.summaries[0],
            summaryJson: JSON.parse(resume.summaries[0].summaryJson),
          }
        : null,
    }));

    return NextResponse.json({ resumes: resumesWithStatus });
  } catch (error) {
    console.error("Error fetching resumes:", error);
    return NextResponse.json(
      { error: "Failed to fetch resumes" },
      { status: 500 }
    );
  }
}

// POST /api/resumes - Upload a new resume
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;
    const name = formData.get("name") as string;

    if (!file || !name) {
      return NextResponse.json(
        { error: "File and name are required" },
        { status: 400 }
      );
    }

    // Validate file type
    const allowedTypes = [
      "application/pdf",
      "text/plain",
      "text/markdown",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];

    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: "Unsupported file type" },
        { status: 400 }
      );
    }

    // For now, we'll use a hardcoded user ID
    const userId = "user-1";

    // Ensure user exists
    await prisma.user.upsert({
      where: { id: userId },
      update: {},
      create: {
        id: userId,
        email: "user@example.com",
        displayName: "Test User",
      },
    });

    // Read file buffer and calculate hash
    const buffer = Buffer.from(await file.arrayBuffer());
    const fileSha256 = calculateFileSha256(buffer);

    // Create unique filename
    const resumesDir = ensureResumesDir();
    const fileExtension = path.extname(file.name);
    const filename = `${Date.now()}-${Math.random()
      .toString(36)
      .substring(2)}${fileExtension}`;
    const filePath = path.join(resumesDir, filename);

    // Save file to disk
    fs.writeFileSync(filePath, buffer);

    // Create resume record
    const resume = await prisma.resume.create({
      data: {
        userId,
        name,
        filePath,
        fileSha256,
        contentType: file.type,
      },
    });

    // Create job to generate summary
    const model = process.env.OPENAI_MODEL_SUMMARY || "gpt-4o-mini";
    const idempotencyKey = generateResumeRefreshIdempotencyKey(
      resume.id,
      fileSha256,
      model,
      1 // schema version
    );

    await prisma.job.create({
      data: {
        type: "REFRESH_RESUME_SUMMARY",
        userId,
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
      resume: {
        id: resume.id,
        name: resume.name,
        contentType: resume.contentType,
        createdAt: resume.createdAt,
        fileSha256: resume.fileSha256,
      },
    });
  } catch (error) {
    console.error("Error uploading resume:", error);
    return NextResponse.json(
      { error: "Failed to upload resume" },
      { status: 500 }
    );
  }
}
