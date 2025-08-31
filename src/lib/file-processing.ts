import fs from "fs";
import path from "path";

/**
 * Prepare a file for OpenAI API by converting it to base64
 * This allows sending files directly to GPT-4 Vision/GPT-4o
 */
export function prepareFileForOpenAI(
  filePath: string,
  contentType: string
): {
  data: string;
  mimeType: string;
} {
  const buffer = fs.readFileSync(filePath);
  const base64Data = buffer.toString("base64");

  return {
    data: base64Data,
    mimeType: contentType,
  };
}

/**
 * Legacy text extraction function - kept for backwards compatibility
 * Consider using prepareFileForOpenAI instead for better results
 */
export async function extractTextFromFile(
  filePath: string,
  contentType: string
): Promise<string> {
  const buffer = fs.readFileSync(filePath);

  switch (contentType) {
    case "application/pdf":
      return extractTextFromPdf(buffer);

    case "text/plain":
    case "text/markdown":
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      return buffer.toString("utf-8");

    default:
      throw new Error(`Unsupported content type: ${contentType}`);
  }
}

async function extractTextFromPdf(buffer: Buffer): Promise<string> {
  try {
    // Use pdf2json which is more reliable
    const PDFParser = (await import("pdf2json")).default;

    return new Promise((resolve, reject) => {
      const pdfParser = new PDFParser();

      pdfParser.on("pdfParser_dataError", (errData: any) => {
        reject(new Error(`PDF parsing error: ${errData.parserError}`));
      });

      pdfParser.on("pdfParser_dataReady", (pdfData: any) => {
        try {
          let fullText = "";

          // Extract text from all pages
          if (pdfData.Pages) {
            for (const page of pdfData.Pages) {
              if (page.Texts) {
                for (const text of page.Texts) {
                  if (text.R) {
                    for (const run of text.R) {
                      if (run.T) {
                        // Decode URI component and add space
                        fullText += decodeURIComponent(run.T) + " ";
                      }
                    }
                  }
                }
                fullText += "\n"; // Add newline after each page
              }
            }
          }

          resolve(fullText.trim());
        } catch (parseError) {
          reject(new Error(`Failed to extract text: ${parseError}`));
        }
      });

      // Parse the PDF buffer
      pdfParser.parseBuffer(buffer);
    });
  } catch (error) {
    throw new Error(
      `Failed to extract text from PDF: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

export function ensureUserDataDir(): string {
  const userDataDir = path.join(process.cwd(), "user-data");
  if (!fs.existsSync(userDataDir)) {
    fs.mkdirSync(userDataDir, { recursive: true });
  }
  return userDataDir;
}

export function ensureResumesDir(): string {
  const resumesDir = path.join(ensureUserDataDir(), "resumes");
  if (!fs.existsSync(resumesDir)) {
    fs.mkdirSync(resumesDir, { recursive: true });
  }
  return resumesDir;
}
