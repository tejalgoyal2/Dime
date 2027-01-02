import { NextRequest } from "next/server";
import { apiError } from "@/lib/api-error";
import { bearer, guardRequest, logMessage, readBody, userForToken } from "@/lib/ingest";

// The older Quick Add address, kept so existing shortcuts keep working. Same
// pipeline and personal tokens as /api/ingest.

export async function POST(request: NextRequest) {
  try {
    const blocked = await guardRequest(request);
    if (blocked) return blocked;

    const who = await userForToken(bearer(request));
    if (!who) return apiError("Missing or invalid token", "UNAUTHORIZED", 401);

    const body = await readBody(request);
    if (!body) return apiError("That message is too long", "VALIDATION_FAILED", 413);
    const tagged = body.success ? { ...body, data: { ...body.data, source: body.data.source === "api" ? ("shortcut" as const) : body.data.source } } : body;
    return await logMessage(who.userId, who.bucket, tagged, { reply: request.nextUrl.searchParams.get("reply") === "1" });
  } catch {
    return apiError("Something went wrong", "INTERNAL_ERROR", 500);
  }
}
