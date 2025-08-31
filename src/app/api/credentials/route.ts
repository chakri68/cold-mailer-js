import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { encryptApiKey, decryptApiKey } from "@/lib/encryption";

// GET /api/credentials - List user's API credentials
export async function GET(request: NextRequest) {
  try {
    // For now, we'll use a hardcoded user ID
    const userId = "user-1";

    const credentials = await prisma.apiCredential.findMany({
      where: { userId },
      select: {
        id: true,
        provider: true,
        createdAt: true,
        // Don't return sensitive data
      },
    });

    return NextResponse.json({ credentials });
  } catch (error) {
    console.error("Error fetching credentials:", error);
    return NextResponse.json(
      { error: "Failed to fetch credentials" },
      { status: 500 }
    );
  }
}

// POST /api/credentials - Add or update API credential
export async function POST(request: NextRequest) {
  try {
    const { provider, apiKey } = await request.json();

    if (!provider || !apiKey) {
      return NextResponse.json(
        { error: "Provider and apiKey are required" },
        { status: 400 }
      );
    }

    const validProviders = ["openai", "gmail"];
    if (!validProviders.includes(provider)) {
      return NextResponse.json({ error: "Invalid provider" }, { status: 400 });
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

    // Encrypt the API key
    const encryptedKey = encryptApiKey(apiKey);

    // Upsert the credential
    const credential = await prisma.apiCredential.upsert({
      where: {
        userId_provider: { userId, provider },
      },
      update: {
        apiKeyCiphertext: Buffer.from(encryptedKey),
      },
      create: {
        userId,
        provider,
        apiKeyCiphertext: Buffer.from(encryptedKey),
      },
      select: {
        id: true,
        provider: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ credential });
  } catch (error) {
    console.error("Error saving credential:", error);
    return NextResponse.json(
      { error: "Failed to save credential" },
      { status: 500 }
    );
  }
}

// DELETE /api/credentials - Delete API credential
export async function DELETE(request: NextRequest) {
  try {
    const { provider } = await request.json();

    if (!provider) {
      return NextResponse.json(
        { error: "Provider is required" },
        { status: 400 }
      );
    }

    // For now, we'll use a hardcoded user ID
    const userId = "user-1";

    await prisma.apiCredential.delete({
      where: {
        userId_provider: { userId, provider },
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting credential:", error);
    return NextResponse.json(
      { error: "Failed to delete credential" },
      { status: 500 }
    );
  }
}
