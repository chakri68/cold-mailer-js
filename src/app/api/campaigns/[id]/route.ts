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

// PATCH /api/campaigns/[id] - Update campaign status
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const { status } = body;

    if (!status) {
      return NextResponse.json(
        { error: "Status is required" },
        { status: 400 }
      );
    }

    // Validate status
    const validStatuses = ["draft", "running", "paused", "done"];
    if (!validStatuses.includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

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

    // Update campaign status
    const campaign = await prisma.campaign.update({
      where: { id: params.id },
      data: { status },
      include: {
        template: {
          select: { id: true, name: true },
        },
        resume: {
          select: { id: true, name: true },
        },
        recipients: {
          include: {
            contact: {
              select: {
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
      },
    });

    // If status is changed to "running", create jobs for email generation
    if (status === "running" && existingCampaign.status !== "running") {
      const queuedRecipients = campaign.recipients.filter(
        (recipient) => recipient.status === "queued"
      );

      // Create jobs for each queued recipient
      const jobs = await Promise.all(
        queuedRecipients.map((recipient) =>
          prisma.job.create({
            data: {
              type: "GENERATE_CAMPAIGN_EMAIL",
              userId: existingCampaign.userId,
              campaignId: campaign.id,
              payload: JSON.stringify({
                campaignId: campaign.id,
                recipientId: recipient.id,
                contactId: recipient.contactId,
                templateId: campaign.template?.id,
                resumeId: campaign.resume?.id,
                variables: existingCampaign.variables,
              }),
              status: "queued",
              idemKey: `campaign-${campaign.id}-recipient-${recipient.id}`,
            },
          })
        )
      );

      console.log(
        `Created ${jobs.length} email generation jobs for campaign ${campaign.id}`
      );
    }

    return NextResponse.json({ campaign });
  } catch (error) {
    console.error("Failed to update campaign status:", error);
    return NextResponse.json(
      { error: "Failed to update campaign status" },
      { status: 500 }
    );
  }
}
