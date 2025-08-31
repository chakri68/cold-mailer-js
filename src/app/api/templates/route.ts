import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import Handlebars from "handlebars";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";

    const offset = (page - 1) * limit;

    // Build where clause for search
    const where = search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" as const } },
            { bodyHbs: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {};

    const [templates, total] = await Promise.all([
      prisma.template.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: offset,
      }),
      prisma.template.count({ where }),
    ]);

    return NextResponse.json({
      templates,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Failed to fetch templates:", error);
    return NextResponse.json(
      { error: "Failed to fetch templates" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, bodyHbs, outputSchema, helpers } = body;

    // Validate required fields
    if (!name || !bodyHbs) {
      return NextResponse.json(
        { error: "Name and bodyHbs are required" },
        { status: 400 }
      );
    }

    // Validate Handlebars template syntax
    try {
      Handlebars.compile(bodyHbs);
    } catch (templateError: any) {
      return NextResponse.json(
        { error: `Template syntax error: ${templateError.message}` },
        { status: 400 }
      );
    }

    // Validate outputSchema if provided
    if (outputSchema) {
      try {
        JSON.parse(outputSchema);
      } catch {
        return NextResponse.json(
          { error: "outputSchema must be valid JSON" },
          { status: 400 }
        );
      }
    }

    // Validate helpers if provided
    if (helpers) {
      try {
        JSON.parse(helpers);
      } catch {
        return NextResponse.json(
          { error: "helpers must be valid JSON" },
          { status: 400 }
        );
      }
    }

    // Check for duplicate name
    const existingTemplate = await prisma.template.findFirst({
      where: { name },
    });

    if (existingTemplate) {
      return NextResponse.json(
        { error: "Template with this name already exists" },
        { status: 409 }
      );
    }

    // For now, use a default userId. In a real app, this would come from auth
    const userId = "default-user";

    const template = await prisma.template.create({
      data: {
        userId,
        name,
        bodyHbs,
        outputSchema: outputSchema || null,
        helpers: helpers || null,
      },
    });

    return NextResponse.json(template, { status: 201 });
  } catch (error) {
    console.error("Failed to create template:", error);
    return NextResponse.json(
      { error: "Failed to create template" },
      { status: 500 }
    );
  }
}
