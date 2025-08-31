import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import Handlebars from "handlebars";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const template = await prisma.template.findUnique({
      where: { id: params.id },
    });

    if (!template) {
      return NextResponse.json(
        { error: "Template not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(template);
  } catch (error) {
    console.error("Failed to fetch template:", error);
    return NextResponse.json(
      { error: "Failed to fetch template" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const { name, bodyHbs, outputSchema, helpers } = body;

    // Check if template exists
    const existingTemplate = await prisma.template.findUnique({
      where: { id: params.id },
    });

    if (!existingTemplate) {
      return NextResponse.json(
        { error: "Template not found" },
        { status: 404 }
      );
    }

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

    // Check for duplicate name (excluding current template)
    const duplicateTemplate = await prisma.template.findFirst({
      where: {
        name,
        id: { not: params.id },
      },
    });

    if (duplicateTemplate) {
      return NextResponse.json(
        { error: "Template with this name already exists" },
        { status: 409 }
      );
    }

    const updatedTemplate = await prisma.template.update({
      where: { id: params.id },
      data: {
        name,
        bodyHbs,
        outputSchema: outputSchema || null,
        helpers: helpers || null,
      },
    });

    return NextResponse.json(updatedTemplate);
  } catch (error) {
    console.error("Failed to update template:", error);
    return NextResponse.json(
      { error: "Failed to update template" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Check if template exists
    const existingTemplate = await prisma.template.findUnique({
      where: { id: params.id },
    });

    if (!existingTemplate) {
      return NextResponse.json(
        { error: "Template not found" },
        { status: 404 }
      );
    }

    // Check if template is used in any campaigns
    const campaignCount = await prisma.campaign.count({
      where: { templateId: params.id },
    });

    if (campaignCount > 0) {
      return NextResponse.json(
        { error: "Cannot delete template that is used in campaigns" },
        { status: 409 }
      );
    }

    await prisma.template.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete template:", error);
    return NextResponse.json(
      { error: "Failed to delete template" },
      { status: 500 }
    );
  }
}
