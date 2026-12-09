import { NextResponse } from "next/server";
import { requireConsumerContext } from "@/lib/journey/auth-context";
import { validateFertilityProfilePayload } from "@/lib/journey/validation";
import { formatLocalIsoDate } from "@/lib/journey/analytics";

export async function GET() {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const [profileRes, cyclesRes] = await Promise.all([
    ctx.client
      .from("consumer_profiles")
      .select("*")
      .eq("user_id", ctx.user.id)
      .maybeSingle(),
    ctx.client
      .from("cycle_records")
      .select("id, period_start, period_end, flow_intensity")
      .eq("user_id", ctx.user.id)
      .order("period_start", { ascending: false })
      .limit(5),
  ]);

  if (profileRes.error) {
    return NextResponse.json(
      { success: false, message: profileRes.error.message },
      { status: 400 }
    );
  }

  return ctx.applyCookies(
    NextResponse.json({
      success: true,
      email: ctx.user.email,
      profile: profileRes.data || null,
      latestCycle: cyclesRes.data?.[0] || null,
    })
  );
}

async function handleSaveOnboarding(request) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { success: false, message: "Invalid onboarding payload." },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();

  // Handle "I'll do this later" deferral cleanly without blocking account access
  if (body.deferred === true) {
    const { data, error } = await ctx.client
      .from("consumer_profiles")
      .upsert(
        [
          {
            user_id: ctx.user.id,
            email: ctx.user.email || null,
            fertility_onboarding_deferred_at: nowIso,
            updated_at: nowIso,
          },
        ],
        { onConflict: "user_id" }
      )
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }
    return ctx.applyCookies(
      NextResponse.json({ success: true, deferred: true, profile: data })
    );
  }

  const todayIso = formatLocalIsoDate(new Date());
  const validation = validateFertilityProfilePayload(body, todayIso);
  if (!validation.ok) {
    return NextResponse.json(
      { success: false, message: validation.message },
      { status: 400 }
    );
  }

  const completed = body.completed === true;
  const upsertRow = {
    user_id: ctx.user.id,
    email: ctx.user.email || null,
    ...validation.value,
    updated_at: nowIso,
  };

  if (completed) {
    upsertRow.fertility_onboarding_completed = true;
    upsertRow.fertility_onboarding_completed_at = nowIso;
    upsertRow.fertility_onboarding_deferred_at = null;
  }

  const { data: savedProfile, error: profileError } = await ctx.client
    .from("consumer_profiles")
    .upsert([upsertRow], { onConflict: "user_id" })
    .select()
    .single();

  if (profileError) {
    return NextResponse.json(
      { success: false, message: profileError.message },
      { status: 400 }
    );
  }

  // Carefully integrate last_period_start into cycle_records without creating duplicates or overwriting existing records
  let cycleRecordCreated = false;
  if (completed && validation.value.last_period_start) {
    const { data: existingCycle } = await ctx.client
      .from("cycle_records")
      .select("id")
      .eq("user_id", ctx.user.id)
      .eq("period_start", validation.value.last_period_start)
      .maybeSingle();

    if (!existingCycle) {
      const { error: cycleInsertErr } = await ctx.client
        .from("cycle_records")
        .insert([
          {
            user_id: ctx.user.id,
            period_start: validation.value.last_period_start,
            notes: "Initial period start recorded during Fertility Profile setup.",
          },
        ]);
      if (!cycleInsertErr) {
        cycleRecordCreated = true;
      }
    }
  }

  return ctx.applyCookies(
    NextResponse.json({
      success: true,
      completed,
      cycleRecordCreated,
      profile: savedProfile,
    })
  );
}

export async function POST(request) {
  return handleSaveOnboarding(request);
}

export async function PATCH(request) {
  return handleSaveOnboarding(request);
}
