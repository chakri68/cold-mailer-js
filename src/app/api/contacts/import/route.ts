import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// POST /api/contacts/import - Import contacts from CSV
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json(
        { error: "CSV file is required" },
        { status: 400 }
      );
    }

    if (file.type !== "text/csv" && !file.name.endsWith(".csv")) {
      return NextResponse.json(
        { error: "File must be a CSV" },
        { status: 400 }
      );
    }

    const csvText = await file.text();
    const lines = csvText.split("\n").filter((line) => line.trim());

    if (lines.length === 0) {
      return NextResponse.json({ error: "CSV file is empty" }, { status: 400 });
    }

    // Parse CSV header
    const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
    const emailIndex = header.indexOf("email");

    if (emailIndex === -1) {
      return NextResponse.json(
        { error: 'CSV must contain an "email" column' },
        { status: 400 }
      );
    }

    const firstNameIndex =
      header.indexOf("firstname") ||
      header.indexOf("first_name") ||
      header.indexOf("first name");
    const lastNameIndex =
      header.indexOf("lastname") ||
      header.indexOf("last_name") ||
      header.indexOf("last name");
    const companyIndex = header.indexOf("company");
    const roleIndex =
      header.indexOf("role") ||
      header.indexOf("title") ||
      header.indexOf("position");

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

    const results = {
      imported: 0,
      skipped: 0,
      errors: [] as string[],
    };

    // Process each row
    for (let i = 1; i < lines.length; i++) {
      const row = lines[i]
        .split(",")
        .map((cell) => cell.trim().replace(/^"|"$/g, ""));
      const email = row[emailIndex]?.toLowerCase();

      if (!email || !email.includes("@")) {
        results.errors.push(`Row ${i + 1}: Invalid email`);
        continue;
      }

      try {
        // Check if contact already exists
        const existingContact = await prisma.contact.findUnique({
          where: { userId_email: { userId, email } },
        });

        if (existingContact) {
          results.skipped++;
          continue;
        }

        // Create contact
        await prisma.contact.create({
          data: {
            userId,
            email,
            firstName: firstNameIndex >= 0 ? row[firstNameIndex] || null : null,
            lastName: lastNameIndex >= 0 ? row[lastNameIndex] || null : null,
            company: companyIndex >= 0 ? row[companyIndex] || null : null,
            role: roleIndex >= 0 ? row[roleIndex] || null : null,
            custom: "{}",
          },
        });

        results.imported++;
      } catch (error) {
        results.errors.push(
          `Row ${i + 1}: ${
            error instanceof Error ? error.message : "Unknown error"
          }`
        );
      }
    }

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Error importing contacts:", error);
    return NextResponse.json(
      { error: "Failed to import contacts" },
      { status: 500 }
    );
  }
}
