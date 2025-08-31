import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const campaign = await prisma.campaign.findUnique({
      where: { id: params.id },
      include: {
        template: {
          select: { id: true, name: true },
        },
        resume: {
          select: { id: true, name: true },
        },
      },
    });

    if (!campaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    // Parse variables to extract contactIds
    let variables = {};
    try {
      variables = JSON.parse(campaign.variables);
    } catch {
      variables = {};
    }

    return NextResponse.json({
      ...campaign,
      variables,
    });
  } catch (error) {
    console.error("Failed to fetch campaign:", error);
    return NextResponse.json(
      { error: "Failed to fetch campaign" },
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
    const { name, templateId, resumeId, contactIds, settings } = body;

    // Check if campaign exists
    const existingCampaign = await prisma.campaign.findUnique({
      where: { id: params.id },
    });

    if (!existingCampaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    // Validate required fields
    if (
      !name ||
      !templateId ||
      !resumeId ||
      !contactIds ||
      !Array.isArray(contactIds)
    ) {
      return NextResponse.json(
        {
          error:
            "Name, templateId, resumeId, and contactIds array are required",
        },
        { status: 400 }
      );
    }

    if (contactIds.length === 0) {
      return NextResponse.json(
        { error: "At least one contact must be selected" },
        { status: 400 }
      );
    }

    // Validate template exists
    const template = await prisma.template.findUnique({
      where: { id: templateId },
    });

    if (!template) {
      return NextResponse.json(
        { error: "Template not found" },
        { status: 404 }
      );
    }

    // Validate resume exists
    const resume = await prisma.resume.findUnique({
      where: { id: resumeId },
    });

    if (!resume) {
      return NextResponse.json({ error: "Resume not found" }, { status: 404 });
    }

    // Validate contacts exist and are not blocklisted
    const contacts = await prisma.contact.findMany({
      where: {
        id: { in: contactIds },
        blocklist: false,
      },
    });

    if (contacts.length !== contactIds.length) {
      return NextResponse.json(
        { error: "Some contacts not found or are blocklisted" },
        { status: 400 }
      );
    }

    // Check for duplicate name (excluding current campaign)
    const duplicateCampaign = await prisma.campaign.findFirst({
      where: {
        name,
        id: { not: params.id },
      },
    });

    if (duplicateCampaign) {
      return NextResponse.json(
        { error: "Campaign with this name already exists" },
        { status: 409 }
      );
    }

    const updatedCampaign = await prisma.campaign.update({
      where: { id: params.id },
      data: {
        name,
        templateId,
        resumeId,
        variables: JSON.stringify({ contactIds, settings: settings || {} }),
      },
      include: {
        template: {
          select: { id: true, name: true },
        },
        resume: {
          select: { id: true, name: true },
        },
      },
    });

    return NextResponse.json(updatedCampaign);
  } catch (error) {
    console.error("Failed to update campaign:", error);
    return NextResponse.json(
      { error: "Failed to update campaign" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Check if campaign exists
    const existingCampaign = await prisma.campaign.findUnique({
      where: { id: params.id },
    });

    if (!existingCampaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    // Delete campaign recipients first
    await prisma.campaignRecipient.deleteMany({
      where: { campaignId: params.id },
    });

    // Delete the campaign
    await prisma.campaign.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete campaign:", error);
    return NextResponse.json(
      { error: "Failed to delete campaign" },
      { status: 500 }
    );
  }
}
