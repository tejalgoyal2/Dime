import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api-error";
import { readActivity } from "@/lib/activity";

// What auto-log received lately, for the signed-in person only.
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return apiError("Unauthorized", "UNAUTHORIZED", 401);
  try {
    return NextResponse.json(await readActivity(user.id), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiError("Couldn't load the activity list", "INTERNAL_ERROR", 500);
  }
}
