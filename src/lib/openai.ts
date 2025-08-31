import OpenAI from "openai";
import fs from "fs";
import {
  ResumeSummarySchema,
  EmailGenerationSchema,
  type ResumeSummary,
  type EmailGeneration,
} from "./schemas";

export async function createResumeSummaryFromFile(
  apiKey: string,
  filePath: string,
  mimeType: string,
  model: string = process.env.OPENAI_MODEL_SUMMARY || "gpt-4o-mini"
): Promise<ResumeSummary> {
  if (!apiKey) {
    throw new Error("OpenAI API key is required");
  }

  const openai = new OpenAI({ apiKey });

  const prompt = `
Please analyze this resume file and extract a concise, factual summary. Be precise and only include information that's explicitly present in the resume. Do not speculate or infer.

Return a JSON object with EXACTLY this structure:
{
  "headline": "A concise professional headline (max 120 chars)",
  "coreSkills": ["skill1", "skill2", "skill3"], // Array of strings, max 20 items
  "highlights": ["achievement1", "achievement2"], // Array of strings, max 10 items
  "recentCompanies": [
    {
      "name": "Company Name",
      "role": "Job Title",
      "from": "Start Date",
      "to": "End Date",
      "description": "Brief description of role and key achievements"
    }
  ], // Array of objects, max 10 items, OPTIONAL
  "proofPoints": [
    {
      "metric": "Description of metric",
      "value": "Quantified value"
    }
  ], // Array of objects with metric/value, max 20 items, OPTIONAL
  "links": [
    {
      "type": "GitHub/LinkedIn/Portfolio",
      "url": "https://example.com"
    }
  ] // Array of objects with type/url, max 10 items, OPTIONAL
}

Important:
- coreSkills: MUST be array of strings
- highlights: MUST be array of strings  
- recentCompanies: MUST be array of objects with name, role, from, to, and description fields
- proofPoints: MUST be array of objects with metric and value fields
- links: MUST be array of objects with type and url fields
- Only include fields where you have explicit information from the resume
- Return valid JSON only, no additional text
`.trim();

  try {
    const isImage = mimeType.startsWith("image/");

    if (isImage) {
      // For images, use vision API with base64
      const fileBuffer = fs.readFileSync(filePath);
      const base64Data = fileBuffer.toString("base64");

      const response = await openai.chat.completions.create({
        model,
        messages: [
          {
            role: "system",
            content:
              "You are a resume analysis assistant. Extract factual information from resumes and return structured JSON data. Be precise and only include explicitly stated information.",
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: prompt,
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:${mimeType};base64,${base64Data}`,
                },
              },
            ],
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.1,
        max_tokens: 2000,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      let parsed;
      try {
        parsed = JSON.parse(content);
      } catch (parseError) {
        throw new Error(`Failed to parse OpenAI response as JSON: ${content}`);
      }

      const validated = ResumeSummarySchema.parse(parsed);
      return validated;
    } else {
      // For documents (PDF, Word, etc.), fall back to text extraction
      // The Files API is complex and may not work well for simple resume analysis
      // Let's use the legacy text extraction method for now
      const { extractTextFromFile } = await import("./file-processing");
      const resumeText = await extractTextFromFile(filePath, mimeType);

      if (!resumeText || resumeText.trim().length === 0) {
        throw new Error("Could not extract text from resume file");
      }

      const response = await openai.chat.completions.create({
        model,
        messages: [
          {
            role: "system",
            content:
              "You are a resume analysis assistant. Extract factual information from resumes and return structured JSON data. Be precise and only include explicitly stated information.",
          },
          {
            role: "user",
            content: `${prompt}\n\nResume text:\n${resumeText}`,
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.1,
        max_tokens: 2000,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      let parsed;
      try {
        parsed = JSON.parse(content);
      } catch (parseError) {
        throw new Error(`Failed to parse OpenAI response as JSON: ${content}`);
      }

      const validated = ResumeSummarySchema.parse(parsed);
      return validated;
    }
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`OpenAI API error: ${error.message}`);
    }
    throw new Error(`OpenAI API error: ${String(error)}`);
  }
}

/**
 * Legacy text-based resume summary function - kept for backwards compatibility
 * Consider using createResumeSummaryFromFile instead for better results
 */
export async function createResumeSummary(
  apiKey: string,
  resumeText: string,
  model: string = process.env.OPENAI_MODEL_SUMMARY || "gpt-4o-mini"
): Promise<ResumeSummary> {
  if (!apiKey) {
    throw new Error("OpenAI API key is required");
  }

  const openai = new OpenAI({ apiKey });

  const prompt = `
Please analyze this resume and extract a concise, factual summary. Be precise and only include information that's explicitly present in the resume. Do not speculate or infer.

Resume text:
${resumeText}

Return a JSON object with EXACTLY this structure:
{
  "headline": "A concise professional headline (max 120 chars)",
  "coreSkills": ["skill1", "skill2", "skill3"], // Array of strings, max 20 items
  "highlights": ["achievement1", "achievement2"], // Array of strings, max 10 items
  "recentCompanies": [
    {
      "name": "Company Name",
      "role": "Job Title",
      "from": "Start Date",
      "to": "End Date",
      "description": "Brief description of role and key achievements"
    }
  ], // Array of objects, max 10 items, OPTIONAL
  "proofPoints": [
    {
      "metric": "Description of metric",
      "value": "Quantified value"
    }
  ], // Array of objects with metric/value, max 20 items, OPTIONAL
  "links": [
    {
      "type": "GitHub/LinkedIn/Portfolio",
      "url": "https://example.com"
    }
  ] // Array of objects with type/url, max 10 items, OPTIONAL
}

Important:
- coreSkills: MUST be array of strings
- highlights: MUST be array of strings  
- recentCompanies: MUST be array of objects with name, role, from, to, and description fields
- proofPoints: MUST be array of objects with metric and value fields
- links: MUST be array of objects with type and url fields
- Only include fields where you have explicit information from the resume
- Return valid JSON only, no additional text
`.trim();

  try {
    const response = await openai.chat.completions.create({
      model,
      messages: [
        {
          role: "system",
          content:
            "You are a resume analysis assistant. Extract factual information from resumes and return structured JSON data. Be precise and only include explicitly stated information.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      response_format: { type: "json_object" },
      temperature: 0.1,
      max_tokens: 2000,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("No response from OpenAI");
    }

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch (parseError) {
      throw new Error(`Failed to parse OpenAI response as JSON: ${content}`);
    }

    const validated = ResumeSummarySchema.parse(parsed);
    return validated;
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`OpenAI API error: ${error.message}`);
    }
    throw new Error(`OpenAI API error: ${String(error)}`);
  }
}

export async function generateEmailFromTemplate(
  apiKey: string,
  templateHbs: string,
  resumeSummary: ResumeSummary,
  contactInfo: any,
  model: string = process.env.OPENAI_MODEL_EMAIL || "gpt-4o-mini"
): Promise<EmailGeneration> {
  if (!apiKey) {
    throw new Error("OpenAI API key is required");
  }

  const openai = new OpenAI({ apiKey });

  const prompt = `
You are an AI assistant that generates personalized cold emails based on resume data and contact information.

Given:
- Handlebars template: ${templateHbs}
- Resume summary: ${JSON.stringify(resumeSummary, null, 2)}
- Contact info: ${JSON.stringify(contactInfo, null, 2)}

Please generate a personalized email by:
1. Filling in the template with relevant information from the resume and contact
2. Making it sound natural and professional
3. Ensuring all placeholders are resolved

Return the result as JSON with EXACTLY this structure:
{
  "subject": "Email subject line",
  "bodyHtml": "Complete email body in HTML format",
  "bodyText": "Complete email body in plain text format"
}

Requirements:
- subject: Must be a compelling, personalized subject line
- bodyHtml: Must be properly formatted HTML email content
- bodyText: Must be the same content as bodyHtml but in plain text format
- Make it concise, professional, and highly personalized
`.trim();

  try {
    const response = await openai.chat.completions.create({
      model,
      messages: [
        {
          role: "system",
          content:
            "You are an expert email writer. Generate personalized, professional cold emails based on templates and data provided.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      response_format: { type: "json_object" },
      temperature: 0.3,
      max_tokens: 1500,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("No response from OpenAI");
    }

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch (parseError) {
      throw new Error(`Failed to parse OpenAI response as JSON: ${content}`);
    }

    const validated = EmailGenerationSchema.parse(parsed);
    return validated;
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`OpenAI API error: ${error.message}`);
    }
    throw new Error(`OpenAI API error: ${String(error)}`);
  }
}
