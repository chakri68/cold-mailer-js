import { createHash } from "crypto";

export function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

export function generateResumeRefreshIdempotencyKey(
  resumeId: string,
  fileSha256: string,
  model: string,
  schemaVersion: number
): string {
  return sha256(`RSUM|${resumeId}|${fileSha256}|${model}|${schemaVersion}`);
}

export function generateEmailGenerationIdempotencyKey(
  userId: string,
  campaignId: string,
  contactId: string,
  templateId: string,
  templateHash: string,
  resumeDigest: string | null
): string {
  const resumePart = resumeDigest || "none";
  return sha256(
    `GEMAIL|${userId}|${campaignId}|${contactId}|${templateId}|${templateHash}|${resumePart}`
  );
}

export function generateTemplateHash(
  bodyHbs: string,
  helpers: string,
  outputSchema: string
): string {
  return sha256(`${bodyHbs}|${helpers}|${outputSchema}`);
}

export function calculateFileSha256(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}
