import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// GET /api/contacts - List all contacts for the user
export async function GET(request: NextRequest) {
  try {
    // For now, we'll use a hardcoded user ID
    const userId = "user-1";

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const search = searchParams.get("search") || "";

    const skip = (page - 1) * limit;

    let whereClause: any = { userId };

    if (search) {
      whereClause = {
        ...whereClause,
        OR: [
          { email: { contains: search } },
          { firstName: { contains: search } },
          { lastName: { contains: search } },
          { company: { contains: search } },
          { role: { contains: search } },
        ],
      };
    }

    const [contacts, total] = await Promise.all([
      prisma.contact.findMany({
        where: whereClause,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.contact.count({ where: whereClause }),
    ]);

    const contactsWithParsedCustom = contacts.map((contact) => ({
      ...contact,
      custom: contact.custom ? JSON.parse(contact.custom) : {},
    }));

    return NextResponse.json({
      contacts: contactsWithParsedCustom,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching contacts:", error);
    return NextResponse.json(
      { error: "Failed to fetch contacts" },
      { status: 500 }
    );
  }
}

// POST /api/contacts - Create a new contact
export async function POST(request: NextRequest) {
  try {
    const { email, firstName, lastName, company, role, custom } =
      await request.json();

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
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

    // Check if contact already exists
    const existingContact = await prisma.contact.findUnique({
      where: { userId_email: { userId, email } },
    });

    if (existingContact) {
      return NextResponse.json(
        { error: "Contact with this email already exists" },
        { status: 409 }
      );
    }

    const contact = await prisma.contact.create({
      data: {
        userId,
        email,
        firstName: firstName || null,
        lastName: lastName || null,
        company: company || null,
        role: role || null,
        custom: custom ? JSON.stringify(custom) : "{}",
      },
    });

    return NextResponse.json({
      contact: {
        ...contact,
        custom: contact.custom ? JSON.parse(contact.custom) : {},
      },
    });
  } catch (error) {
    console.error("Error creating contact:", error);
    return NextResponse.json(
      { error: "Failed to create contact" },
      { status: 500 }
    );
  }
}
