import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, getRequestIp } from "@/lib/rate-limit";
import { apiError } from "@/lib/api-error";
import { backupIfDue } from "@/lib/backup";

// GitHub calls this once or twice a day (.github/workflows/supabase-keepalive.yml)
// so the free Supabase project doesn't pause. It needs no token: all it can do
// is note the time, at most once an hour, and take the weekly backup when due.

const HOUR = 60 * 60 * 1000;

export async function POST(request: NextRequest) {
  try {
    const { allowed, retryAfter } = await checkRateLimit(`ip:${getRequestIp(request.headers)}`, "api-ip");
    if (!allowed) return apiError("Too many requests. Slow down.", "RATE_LIMITED", 429, retryAfter);

    const admin = createAdminClient();
    if (!admin) return apiError("Not configured", "MISSING_CONFIG", 500);
    const latest = () => admin.from("keepalive").select("pinged_at").order("pinged_at", { ascending: false }).limit(1);

    let { data, error } = await latest();
    if (error) throw error;
    if (!data?.length || Date.now() - Date.parse(data[0].pinged_at) > HOUR) {
      const written = await admin.from("keepalive").insert({ source: "app" });
      if (written.error) throw written.error;
      await admin.from("keepalive").delete().lt("pinged_at", new Date(Date.now() - 30 * 24 * HOUR).toISOString());
      ({ data, error } = await latest());
      if (error) throw error;
    }

    // A failed backup is reported, not thrown: the ping itself already worked.
    const backup = await backupIfDue(admin).catch((e) => {
      console.error("backup failed:", e);
      return "failed";
    });
    return NextResponse.json({ ok: true, pinged_at: data?.[0]?.pinged_at, backup });
  } catch (e) {
    console.error(e);
    return apiError("The database didn't answer", "INTERNAL_ERROR", 500);
  }
}
