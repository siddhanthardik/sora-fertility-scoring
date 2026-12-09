"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Clock,
  LogOut,
  Plus,
  Save,
  Trash2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

const WEEK_DAYS = [
  { dow: 1, label: "Monday" },
  { dow: 2, label: "Tuesday" },
  { dow: 3, label: "Wednesday" },
  { dow: 4, label: "Thursday" },
  { dow: 5, label: "Friday" },
  { dow: 6, label: "Saturday" },
  { dow: 0, label: "Sunday" },
];

function createDefaultDayState() {
  return WEEK_DAYS.map((d) => ({
    dow: d.dow,
    label: d.label,
    enabled: false,
    startTime: "09:00",
    endTime: "17:00",
    breakStart: "",
    breakEnd: "",
    slotDurationMinutes: 30,
    bufferMinutes: 0,
    consultationMode: "online",
    careClinicId: "",
  }));
}

function getCurrentMonthIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export default function ClinicianAvailabilityPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [clinician, setClinician] = useState(null);
  const [clinics, setClinics] = useState([]);
  const [services, setServices] = useState([]);
  const [existingRulesCount, setExistingRulesCount] = useState(0);
  const [upcomingConfirmedCount, setUpcomingConfirmedCount] = useState(0);

  const [daysState, setDaysState] = useState(createDefaultDayState);
  const [savingSchedule, setSavingSchedule] = useState(false);

  const [blockedSlots, setBlockedSlots] = useState([]);
  const [blockForm, setBlockForm] = useState({
    dateIso: "",
    startTime: "00:00",
    endTime: "23:59",
    reasonType: "leave",
    notes: "",
  });
  const [savingBlock, setSavingBlock] = useState(false);

  const [previewMonth, setPreviewMonth] = useState(getCurrentMonthIso);
  const [previewDate, setPreviewDate] = useState("");
  const [monthlyPreview, setMonthlyPreview] = useState(null);
  const [daySlotsPreview, setDaySlotsPreview] = useState(null);

  const loadWorkspace = useCallback(async (monthIso = previewMonth, dateIso = previewDate) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (monthIso) params.set("month", monthIso);
      if (dateIso) params.set("date", dateIso);

      const res = await fetch(`/api/clinician/availability?${params.toString()}`);
      if (res.status === 401 || res.status === 403) {
        setAuthRequired(true);
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setError(json.message || "Unable to load availability workspace.");
        return;
      }

      setAuthRequired(false);
      setClinician(json.clinician);
      setClinics(json.clinics || []);
      setServices(json.services || []);
      setBlockedSlots(json.blockedSlots || []);
      setUpcomingConfirmedCount(json.upcomingConfirmedCount || 0);
      setMonthlyPreview(json.monthlyPreview || null);
      setDaySlotsPreview(json.daySlotsPreview || null);

      const rules = json.rules || [];
      setExistingRulesCount(rules.length);
      const firstClinicId = json.clinics?.[0]?.id || "";
      const nextDays = createDefaultDayState().map((d) => {
        const match = rules.find((r) => r.day_of_week === d.dow);
        if (!match) {
          return { ...d, careClinicId: firstClinicId };
        }
        const firstBreak = Array.isArray(match.break_ranges) ? match.break_ranges[0] : null;
        return {
          ...d,
          enabled: true,
          startTime: String(match.start_time || "09:00").slice(0, 5),
          endTime: String(match.end_time || "17:00").slice(0, 5),
          breakStart: firstBreak?.start ? String(firstBreak.start).slice(0, 5) : "",
          breakEnd: firstBreak?.end ? String(firstBreak.end).slice(0, 5) : "",
          slotDurationMinutes: match.slot_duration_minutes || 30,
          bufferMinutes: match.buffer_minutes || 0,
          consultationMode: match.consultation_mode || "online",
          careClinicId: match.care_clinic_id || firstClinicId,
        };
      });
      setDaysState(nextDays);

      if (!dateIso && json.monthlyPreview?.availableDates?.length > 0) {
        setPreviewDate(json.monthlyPreview.availableDates[0]);
      }
    } catch {
      setError("Network error while loading clinician availability.");
    } finally {
      setLoading(false);
    }
  }, [previewMonth, previewDate]);

  useEffect(() => {
    queueMicrotask(() => {
      loadWorkspace(previewMonth, previewDate);
    });
  }, [loadWorkspace, previewMonth, previewDate]);

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");

    if (
      existingRulesCount > 0 &&
      typeof window !== "undefined" &&
      !window.confirm(
        "Replace your existing weekly schedule? Existing confirmed appointments must remain within your new hours."
      )
    ) {
      return;
    }

    const enabledRules = daysState
      .filter((d) => d.enabled)
      .map((d) => ({
        day_of_week: d.dow,
        start_time: d.startTime,
        end_time: d.endTime,
        consultation_mode: d.consultationMode,
        care_clinic_id: d.consultationMode === "online" ? null : d.careClinicId || null,
        slot_duration_minutes: Number(d.slotDurationMinutes),
        buffer_minutes: Number(d.bufferMinutes),
        break_ranges:
          d.breakStart && d.breakEnd ? [{ start: d.breakStart, end: d.breakEnd }] : [],
      }));

    setSavingSchedule(true);
    try {
      const res = await fetch("/api/clinician/availability", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rules: enabledRules }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setError(json.message || "Unable to save weekly schedule.");
        return;
      }
      setNotice("Weekly consultation schedule saved.");
      await loadWorkspace(previewMonth, previewDate);
    } catch {
      setError("Network error while saving weekly schedule.");
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleAddBlock = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setSavingBlock(true);
    try {
      const res = await fetch("/api/clinician/availability/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(blockForm),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setError(json.message || "Unable to block date.");
        return;
      }
      setNotice("Date block saved.");
      setBlockForm({
        dateIso: "",
        startTime: "00:00",
        endTime: "23:59",
        reasonType: "leave",
        notes: "",
      });
      await loadWorkspace(previewMonth, previewDate);
    } catch {
      setError("Network error while saving date block.");
    } finally {
      setSavingBlock(false);
    }
  };

  const handleRemoveBlock = async (blockId) => {
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/clinician/availability/blocks?id=${encodeURIComponent(blockId)}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setError(json.message || "Unable to remove blocked date.");
        return;
      }
      setNotice("Blocked date removed.");
      await loadWorkspace(previewMonth, previewDate);
    } catch {
      setError("Network error while removing blocked date.");
    }
  };

  const handleSignOut = async () => {
    await fetch("/api/clinician/login", { method: "DELETE" });
    router.push("/clinician/login");
  };

  if (authRequired) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#FAF7F2",
          display: "grid",
          placeItems: "center",
          padding: "24px",
          fontFamily: "'Inter', system-ui, sans-serif",
        }}
      >
        <div
          style={{
            background: "#FFFFFF",
            borderRadius: "16px",
            border: "1px solid #E6DDD3",
            padding: "28px",
            maxWidth: "420px",
            textAlign: "center",
          }}
        >
          <h1 style={{ margin: "0 0 8px 0", fontSize: "1.3rem", color: "#3C1628" }}>
            Clinician Sign In Required
          </h1>
          <p style={{ margin: "0 0 18px 0", fontSize: "0.9rem", color: "#5C5658" }}>
            Only verified, active clinicians can view and manage their own consultation availability.
          </p>
          <Link
            href="/clinician/login"
            style={{
              display: "inline-block",
              padding: "10px 18px",
              borderRadius: "10px",
              background: "#B85D6F",
              color: "#FFFFFF",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            Go to Clinician Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#FAF7F2", fontFamily: "'Inter', system-ui, sans-serif", color: "#242124" }}>
      <header
        style={{
          background: "#FFFFFF",
          borderBottom: "1px solid #E6DDD3",
          padding: "14px 24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <Image src="/sora-logo.png" alt="SORA" width={116} height={36} style={{ height: 30, width: "auto" }} />
          <div>
            <div style={{ fontWeight: 700, color: "#3C1628" }}>
              My Availability {clinician ? `— ${clinician.displayName}` : ""}
            </div>
            <div style={{ fontSize: "0.78rem", color: "#5C5658" }}>
              Timezone: <strong>{clinician?.schedulingTimezone || "Asia/Kolkata"}</strong> • Upcoming confirmed bookings:{" "}
              <strong>{upcomingConfirmedCount}</strong>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "8px 12px",
            borderRadius: "8px",
            border: "1px solid #E6DDD3",
            background: "#FAF7F2",
            color: "#913443",
            fontWeight: 600,
            fontSize: "0.84rem",
            cursor: "pointer",
          }}
        >
          <LogOut size={15} /> Sign Out
        </button>
      </header>

      <main style={{ maxWidth: "1120px", margin: "0 auto", padding: "24px", display: "grid", gap: "20px" }}>
        {error && (
          <div style={{ padding: "12px 14px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", display: "flex", alignItems: "center", gap: "8px", fontSize: "0.9rem" }}>
            <AlertCircle size={17} /> {error}
          </div>
        )}
        {notice && (
          <div style={{ padding: "12px 14px", borderRadius: "10px", background: "#EEF5F1", border: "1px solid #C7DDD0", color: "#2D4C3B", display: "flex", alignItems: "center", gap: "8px", fontSize: "0.9rem" }}>
            <CheckCircle2 size={17} /> {notice}
          </div>
        )}

        {loading ? (
          <div style={{ background: "#FFFFFF", padding: "24px", borderRadius: "14px", border: "1px solid #E6DDD3" }}>
            Loading your consultation schedule...
          </div>
        ) : (
          <>
            {/* Section A: Weekly Schedule */}
            <section
              style={{
                background: "#FFFFFF",
                borderRadius: "16px",
                border: "1px solid #E6DDD3",
                padding: "20px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "14px" }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: "1.15rem", color: "#3C1628" }}>Weekly Schedule</h2>
                  <p style={{ margin: "2px 0 0 0", fontSize: "0.84rem", color: "#5C5658" }}>
                    Configure your recurring consultation hours in {clinician?.schedulingTimezone || "Asia/Kolkata"}.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveSchedule} style={{ display: "grid", gap: "10px" }}>
                {daysState.map((day, idx) => (
                  <div
                    key={day.dow}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "140px repeat(auto-fit, minmax(115px, 1fr))",
                      gap: "10px",
                      alignItems: "center",
                      padding: "10px 12px",
                      borderRadius: "10px",
                      background: day.enabled ? "#FFF9FA" : "#FAF7F2",
                      border: `1px solid ${day.enabled ? "#E5B9C3" : "#E6DDD3"}`,
                    }}
                  >
                    <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontWeight: 600, fontSize: "0.88rem" }}>
                      <input
                        type="checkbox"
                        checked={day.enabled}
                        onChange={(e) => {
                          const next = [...daysState];
                          next[idx] = { ...day, enabled: e.target.checked };
                          setDaysState(next);
                        }}
                      />
                      {day.label}
                    </label>

                    {day.enabled ? (
                      <>
                        <label style={{ display: "grid", gap: "2px", fontSize: "0.74rem", color: "#5C5658" }}>
                          Start
                          <input
                            type="time"
                            value={day.startTime}
                            onChange={(e) => {
                              const next = [...daysState];
                              next[idx] = { ...day, startTime: e.target.value };
                              setDaysState(next);
                            }}
                            style={{ padding: "5px 7px", borderRadius: "6px", border: "1px solid #CFC3B6" }}
                          />
                        </label>
                        <label style={{ display: "grid", gap: "2px", fontSize: "0.74rem", color: "#5C5658" }}>
                          End
                          <input
                            type="time"
                            value={day.endTime}
                            onChange={(e) => {
                              const next = [...daysState];
                              next[idx] = { ...day, endTime: e.target.value };
                              setDaysState(next);
                            }}
                            style={{ padding: "5px 7px", borderRadius: "6px", border: "1px solid #CFC3B6" }}
                          />
                        </label>
                        <label style={{ display: "grid", gap: "2px", fontSize: "0.74rem", color: "#5C5658" }}>
                          Break (opt.)
                          <div style={{ display: "flex", gap: "4px" }}>
                            <input
                              type="time"
                              aria-label={`${day.label} break start`}
                              value={day.breakStart}
                              onChange={(e) => {
                                const next = [...daysState];
                                next[idx] = { ...day, breakStart: e.target.value };
                                setDaysState(next);
                              }}
                              style={{ padding: "5px 4px", borderRadius: "6px", border: "1px solid #CFC3B6", width: "100%" }}
                            />
                            <input
                              type="time"
                              aria-label={`${day.label} break end`}
                              value={day.breakEnd}
                              onChange={(e) => {
                                const next = [...daysState];
                                next[idx] = { ...day, breakEnd: e.target.value };
                                setDaysState(next);
                              }}
                              style={{ padding: "5px 4px", borderRadius: "6px", border: "1px solid #CFC3B6", width: "100%" }}
                            />
                          </div>
                        </label>
                        <label style={{ display: "grid", gap: "2px", fontSize: "0.74rem", color: "#5C5658" }}>
                          Slot / Buffer (m)
                          <div style={{ display: "flex", gap: "4px" }}>
                            <input
                              type="number"
                              min="10"
                              max="180"
                              value={day.slotDurationMinutes}
                              onChange={(e) => {
                                const next = [...daysState];
                                next[idx] = { ...day, slotDurationMinutes: Number(e.target.value) };
                                setDaysState(next);
                              }}
                              style={{ padding: "5px", borderRadius: "6px", border: "1px solid #CFC3B6", width: "55%" }}
                            />
                            <input
                              type="number"
                              min="0"
                              max="120"
                              value={day.bufferMinutes}
                              onChange={(e) => {
                                const next = [...daysState];
                                next[idx] = { ...day, bufferMinutes: Number(e.target.value) };
                                setDaysState(next);
                              }}
                              style={{ padding: "5px", borderRadius: "6px", border: "1px solid #CFC3B6", width: "45%" }}
                            />
                          </div>
                        </label>
                        <label style={{ display: "grid", gap: "2px", fontSize: "0.74rem", color: "#5C5658" }}>
                          Mode
                          <select
                            value={day.consultationMode}
                            onChange={(e) => {
                              const next = [...daysState];
                              next[idx] = { ...day, consultationMode: e.target.value };
                              setDaysState(next);
                            }}
                            style={{ padding: "5px", borderRadius: "6px", border: "1px solid #CFC3B6" }}
                          >
                            <option value="online">Online</option>
                            {clinics.length > 0 && <option value="in_person">In-Person</option>}
                            {clinics.length > 0 && <option value="both">Both</option>}
                          </select>
                        </label>
                        {day.consultationMode !== "online" && clinics.length > 0 && (
                          <label style={{ display: "grid", gap: "2px", fontSize: "0.74rem", color: "#5C5658" }}>
                            Clinic
                            <select
                              value={day.careClinicId}
                              onChange={(e) => {
                                const next = [...daysState];
                                next[idx] = { ...day, careClinicId: e.target.value };
                                setDaysState(next);
                              }}
                              style={{ padding: "5px", borderRadius: "6px", border: "1px solid #CFC3B6" }}
                            >
                              {clinics.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                      </>
                    ) : (
                      <span style={{ fontSize: "0.82rem", color: "#7D7678" }}>Unavailable</span>
                    )}
                  </div>
                ))}

                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "6px" }}>
                  <button
                    type="submit"
                    disabled={savingSchedule}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "10px 18px",
                      borderRadius: "10px",
                      border: "none",
                      background: "#B85D6F",
                      color: "#FFFFFF",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    <Save size={16} /> {savingSchedule ? "Saving..." : "Save Weekly Schedule"}
                  </button>
                </div>
              </form>
            </section>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "20px" }}>
              {/* Section B: Date-Specific Availability */}
              <section
                style={{
                  background: "#FFFFFF",
                  borderRadius: "16px",
                  border: "1px solid #E6DDD3",
                  padding: "20px",
                  display: "grid",
                  gap: "12px",
                  alignContent: "start",
                }}
              >
                <h2 style={{ margin: 0, fontSize: "1.1rem", color: "#3C1628" }}>Date-Specific Blocks &amp; Leave</h2>
                <form onSubmit={handleAddBlock} style={{ display: "grid", gap: "10px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                    <input
                      type="date"
                      required
                      value={blockForm.dateIso}
                      onChange={(e) => setBlockForm({ ...blockForm, dateIso: e.target.value })}
                      style={{ padding: "8px", borderRadius: "8px", border: "1px solid #CFC3B6" }}
                    />
                    <select
                      value={blockForm.reasonType}
                      onChange={(e) => setBlockForm({ ...blockForm, reasonType: e.target.value })}
                      style={{ padding: "8px", borderRadius: "8px", border: "1px solid #CFC3B6" }}
                    >
                      <option value="leave">Leave</option>
                      <option value="holiday">Holiday</option>
                      <option value="blocked">Blocked</option>
                    </select>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                    <input
                      type="time"
                      value={blockForm.startTime}
                      onChange={(e) => setBlockForm({ ...blockForm, startTime: e.target.value })}
                      style={{ padding: "8px", borderRadius: "8px", border: "1px solid #CFC3B6" }}
                    />
                    <input
                      type="time"
                      value={blockForm.endTime}
                      onChange={(e) => setBlockForm({ ...blockForm, endTime: e.target.value })}
                      style={{ padding: "8px", borderRadius: "8px", border: "1px solid #CFC3B6" }}
                    />
                  </div>
                  <input
                    type="text"
                    value={blockForm.notes}
                    onChange={(e) => setBlockForm({ ...blockForm, notes: e.target.value })}
                    placeholder="Private note (never shown to clinics or patients)"
                    style={{ padding: "8px", borderRadius: "8px", border: "1px solid #CFC3B6" }}
                  />
                  <button
                    type="submit"
                    disabled={savingBlock}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "6px",
                      padding: "9px 14px",
                      borderRadius: "8px",
                      border: "1px solid #B85D6F",
                      background: "#F8ECEE",
                      color: "#B85D6F",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    <Plus size={15} /> {savingBlock ? "Blocking..." : "Block Date / Time"}
                  </button>
                </form>

                {blockedSlots.length === 0 ? (
                  <p style={{ margin: 0, fontSize: "0.84rem", color: "#5C5658" }}>No blocked dates configured.</p>
                ) : (
                  <div style={{ display: "grid", gap: "6px" }}>
                    {blockedSlots.map((b) => (
                      <div
                        key={b.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "8px 10px",
                          borderRadius: "8px",
                          background: "#FAF7F2",
                          border: "1px solid #E6DDD3",
                          fontSize: "0.82rem",
                        }}
                      >
                        <div>
                          <strong style={{ textTransform: "capitalize" }}>{b.reason_type}</strong>:{" "}
                          {new Date(b.starts_at).toLocaleDateString()} ({new Date(b.starts_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} – {new Date(b.ends_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })})
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveBlock(b.id)}
                          aria-label="Remove blocked slot"
                          style={{ background: "transparent", border: "none", color: "#991B1B", cursor: "pointer" }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Section C: Live Availability Preview */}
              <section
                style={{
                  background: "#FFFFFF",
                  borderRadius: "16px",
                  border: "1px solid #E6DDD3",
                  padding: "20px",
                  display: "grid",
                  gap: "12px",
                  alignContent: "start",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h2 style={{ margin: 0, fontSize: "1.1rem", color: "#3C1628", display: "flex", alignItems: "center", gap: "6px" }}>
                    <Calendar size={17} /> Availability Preview
                  </h2>
                  <input
                    type="month"
                    value={previewMonth}
                    onChange={(e) => setPreviewMonth(e.target.value)}
                    style={{ padding: "5px 8px", borderRadius: "8px", border: "1px solid #CFC3B6", fontSize: "0.82rem" }}
                  />
                </div>

                {services.length === 0 ? (
                  <p style={{ margin: 0, fontSize: "0.85rem", color: "#5C5658" }}>
                    Once Superadmin assigns an active consultation service, upcoming bookable dates and slots will preview here.
                  </p>
                ) : !monthlyPreview?.availableDates?.length ? (
                  <p style={{ margin: 0, fontSize: "0.85rem", color: "#5C5658" }}>
                    No available consultation dates generated for {previewMonth}.
                  </p>
                ) : (
                  <>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                      {monthlyPreview.availableDates.slice(0, 14).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setPreviewDate(d)}
                          style={{
                            padding: "6px 10px",
                            borderRadius: "8px",
                            border: `1px solid ${previewDate === d ? "#B85D6F" : "#E5B9C3"}`,
                            background: previewDate === d ? "#B85D6F" : "#F8ECEE",
                            color: previewDate === d ? "#FFFFFF" : "#8C3347",
                            fontSize: "0.8rem",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                    {daySlotsPreview?.slots?.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                        {daySlotsPreview.slots.map((s) => (
                          <span
                            key={s.slotStartAt}
                            style={{
                              padding: "5px 9px",
                              borderRadius: "7px",
                              background: "#FAF7F2",
                              border: "1px solid #E6DDD3",
                              fontSize: "0.8rem",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                          >
                            <Clock size={12} /> {s.labelClinician}
                          </span>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
