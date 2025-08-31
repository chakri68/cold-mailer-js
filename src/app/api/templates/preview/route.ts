import { NextRequest, NextResponse } from "next/server";
import { compileTemplate } from "@/lib/templates";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { bodyHbs, context } = body;

    if (!bodyHbs) {
      return NextResponse.json(
        { error: "bodyHbs is required" },
        { status: 400 }
      );
    }

    const result = compileTemplate(bodyHbs, context || {});

    return NextResponse.json({
      rendered: result,
      context: context || {},
    });
  } catch (error: any) {
    console.error("Template preview error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to render template" },
      { status: 400 }
    );
  }
}
