import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// GET /api/campaigns - List all campaigns for the user
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "0");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";

    // For now, we'll use a hardcoded user ID - in a real app, this would come from authentication
    const userId = "user-1";

    const where = {
      userId,
      ...(search && {
        OR: [{ name: { contains: search, mode: "insensitive" as const } }],
      }),
    };

    const [campaigns, total] = await Promise.all([
      prisma.campaign.findMany({
        where,
        include: {
          template: {
            select: {
              id: true,
              name: true,
            },
          },
          resume: {
            select: {
              id: true,
              name: true,
            },
          },
          recipients: {
            select: {
              id: true,
              status: true,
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
        orderBy: {
          createdAt: "desc",
        },
        skip: page * limit,
        take: limit,
      }),
      prisma.campaign.count({ where }),
    ]);

    // Add summary stats for each campaign
    const campaignsWithStats = campaigns.map((campaign) => {
      const recipientStats = campaign.recipients.reduce((acc, recipient) => {
        acc[recipient.status] = (acc[recipient.status] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      return {
        ...campaign,
        stats: {
          total: campaign.recipients.length,
          queued: recipientStats.queued || 0,
          processing: recipientStats.processing || 0,
          drafted: recipientStats.drafted || 0,
          failed: recipientStats.failed || 0,
          skipped: recipientStats.skipped || 0,
        },
      };
    });

    return NextResponse.json({
      campaigns: campaignsWithStats,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching campaigns:", error);
    return NextResponse.json(
      { error: "Failed to fetch campaigns" },
      { status: 500 }
    );
  }
}

// POST /api/campaigns - Create a new campaign
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, templateId, resumeId, contactIds, variables = {} } = body;

    // For now, we'll use a hardcoded user ID
    const userId = "user-1";

    // Validate required fields
    if (!name || !templateId || !contactIds || !Array.isArray(contactIds)) {
      return NextResponse.json(
        { error: "Missing required fields: name, templateId, contactIds" },
        { status: 400 }
      );
    }

    // Verify template exists and belongs to user
    const template = await prisma.template.findFirst({
      where: {
        id: templateId,
        userId,
      },
    });

    if (!template) {
      return NextResponse.json(
        { error: "Template not found" },
        { status: 404 }
      );
    }

    // Verify resume exists if provided
    if (resumeId) {
      const resume = await prisma.resume.findFirst({
        where: {
          id: resumeId,
          userId,
        },
      });

      if (!resume) {
        return NextResponse.json(
          { error: "Resume not found" },
          { status: 404 }
        );
      }
    }

    // Verify all contacts exist and belong to user
    const contacts = await prisma.contact.findMany({
      where: {
        id: {
          in: contactIds,
        },
        userId,
      },
    });

    if (contacts.length !== contactIds.length) {
      return NextResponse.json(
        { error: "Some contacts not found" },
        { status: 404 }
      );
    }

    // Create campaign
    const campaign = await prisma.campaign.create({
      data: {
        userId,
        name,
        templateId,
        resumeId,
        variables: JSON.stringify(variables),
        status: "draft",
      },
    });

    // Create campaign recipients
    await prisma.campaignRecipient.createMany({
      data: contactIds.map((contactId: string) => ({
        campaignId: campaign.id,
        contactId,
        status: "queued",
      })),
    });

    // Fetch the created campaign with relations
    const createdCampaign = await prisma.campaign.findUnique({
      where: { id: campaign.id },
      include: {
        template: {
          select: {
            id: true,
            name: true,
          },
        },
        resume: {
          select: {
            id: true,
            name: true,
          },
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

    return NextResponse.json({ campaign: createdCampaign }, { status: 201 });
  } catch (error) {
    console.error("Error creating campaign:", error);
    return NextResponse.json(
      { error: "Failed to create campaign" },
      { status: 500 }
    );
  }
}
