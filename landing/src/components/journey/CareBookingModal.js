"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Script from "next/script";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Video,
  X,
} from "lucide-react";
import { AlertBanner, EmptyState, LoadingSkeleton } from "./JourneyPrimitives";

const STEP_LABELS = [
  "Clinician",
  "Consultation",
  "Date & Slot",
  "Review",
  "Payment",
  "Confirmed",
];

function formatInrPaise(paise, currency = "INR") {
  const amount = Number(paise || 0) / 100;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `₹${amount}`;
  }
}

function formatReadableDate(dateIso) {
  if (!dateIso) return "—";
  const [y, m, d] = dateIso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(y, m - 1, d));
}

function formatUserLocalTime(isoString) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(isoString));
}

function getTodayLocalIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

function getCurrentMonthIso() {
  return getTodayLocalIso().slice(0, 7);
}

function shiftMonthIso(monthIso, delta) {
  const [y, m] = String(monthIso || getCurrentMonthIso()).split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function formatMonthHeading(monthIso) {
  const [y, m] = String(monthIso || getCurrentMonthIso()).split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}

function buildMonthGridCells(monthIso) {
  const [y, m] = String(monthIso || getCurrentMonthIso()).split("-").map(Number);
  const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = [];
  for (let i = 0; i < firstDow; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({
      day,
      dateIso: `${monthIso}-${String(day).padStart(2, "0")}`,
    });
  }
  return cells;
}

function groupSlotsByPeriod(slotList = []) {
  const groups = { Morning: [], Afternoon: [], Evening: [] };
  for (const s of slotList) {
    const hour = new Date(s.slotStartAt).getHours();
    if (hour < 12) groups.Morning.push(s);
    else if (hour < 17) groups.Afternoon.push(s);
    else groups.Evening.push(s);
  }
  return Object.entries(groups).filter(([, list]) => list.length > 0);
}

export default function CareBookingModal({ open, onClose, onBookingConfirmed }) {
  const [step, setStep] = useState(1);
  const [loadingDirectory, setLoadingDirectory] = useState(false);
  const [directoryUnavailable, setDirectoryUnavailable] = useState(false);
  const [directoryMessage, setDirectoryMessage] = useState("");
  const [categories, setCategories] = useState([]);
  const [clinicians, setClinicians] = useState([]);
  const [isActiveMember, setIsActiveMember] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [modeFilter, setModeFilter] = useState("");

  const [selectedClinician, setSelectedClinician] = useState(null);
  const [selectedService, setSelectedService] = useState(null);
  const [selectedMode, setSelectedMode] = useState("online");
  const [selectedClinicId, setSelectedClinicId] = useState("");

  const [monthCursor, setMonthCursor] = useState(getCurrentMonthIso);
  const [monthLoading, setMonthLoading] = useState(false);
  const [monthError, setMonthError] = useState("");
  const [monthDays, setMonthDays] = useState([]);
  const [monthHasConfiguredRules, setMonthHasConfiguredRules] = useState(true);
  const [monthTodayDate, setMonthTodayDate] = useState(getTodayLocalIso);
  const [selectedDate, setSelectedDate] = useState("");
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState("");
  const [slots, setSlots] = useState([]);
  const [clinicianTimezone, setClinicianTimezone] = useState("Asia/Kolkata");
  const [selectedSlot, setSelectedSlot] = useState(null);

  const [patientReason, setPatientReason] = useState("");
  const [patientQuestions, setPatientQuestions] = useState("");
  const [bookingError, setBookingError] = useState("");
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const loadDirectory = useCallback(async () => {
    setLoadingDirectory(true);
    setBookingError("");
    setDirectoryUnavailable(false);
    setDirectoryMessage("");
    try {
      const res = await fetch("/api/my-journey/care/clinicians");
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setBookingError("Your session has expired. Please sign in again to book.");
        return;
      }
      if (!res.ok || !data.success) {
        if (data.unavailable || res.status === 503) {
          setDirectoryUnavailable(true);
          setDirectoryMessage(
            data.message ||
              "Clinician booking directory is being prepared. Please check back shortly."
          );
          return;
        }
        setBookingError(data.message || "Unable to load clinicians.");
        return;
      }
      setCategories(data.categories || []);
      setClinicians(data.clinicians || []);
      setIsActiveMember(Boolean(data.isActiveMember));
    } catch {
      setBookingError("Network error while loading clinician directory.");
    } finally {
      setLoadingDirectory(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setStep(1);
      setConfirmedBooking(null);
      setBookingError("");
      setSelectedSlot(null);
      loadDirectory();
    });
    return () => {
      active = false;
    };
  }, [open, loadDirectory]);

  const filteredClinicians = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return clinicians.filter((c) => {
      if (categoryFilter && c.category?.slug !== categoryFilter) return false;
      if (modeFilter === "online" && !c.supports_online) return false;
      if (modeFilter === "in_person" && !c.supports_in_person) return false;
      if (!q) return true;
      const haystack = [
        c.display_name,
        c.designation,
        c.qualifications,
        c.category?.name || "",
        c.city || "",
        ...(Array.isArray(c.specialisations) ? c.specialisations : []),
        ...(Array.isArray(c.clinics) ? c.clinics.map((cl) => `${cl.name} ${cl.city || ""}`) : []),
        ...(Array.isArray(c.services) ? c.services.map((sv) => sv.name) : []),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [clinicians, categoryFilter, modeFilter, searchQuery]);

  const loadMonthlyAvailability = useCallback(
    async (clinician, service, mode, clinicId, monthIso) => {
      if (!clinician || !service || !monthIso) return;
      setMonthLoading(true);
      setMonthError("");
      setSelectedSlot(null);
      try {
        const params = new URLSearchParams({
          clinicianId: clinician.id,
          serviceId: service.serviceId,
          mode,
          month: monthIso,
        });
        if (mode === "in_person" && clinicId) {
          params.set("careClinicId", clinicId);
        }
        const res = await fetch(`/api/my-journey/care/availability?${params.toString()}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          setMonthError(data.message || "Unable to load monthly availability.");
          setMonthDays([]);
          setSelectedDate("");
          setSlots([]);
          return;
        }
        const availDates = data.availableDates || [];
        setMonthDays(data.days || []);
        setMonthHasConfiguredRules(data.hasConfiguredRules !== false);
        setMonthTodayDate(data.todayDate || getTodayLocalIso());
        setClinicianTimezone(data.timezone || clinician.scheduling_timezone || "Asia/Kolkata");
        setSelectedDate((prev) => {
          if (prev && availDates.includes(prev)) return prev;
          return availDates[0] || "";
        });
      } catch {
        setMonthError("Network error while checking monthly availability.");
        setMonthDays([]);
        setSelectedDate("");
        setSlots([]);
      } finally {
        setMonthLoading(false);
      }
    },
    []
  );

  const loadSlots = useCallback(
    async (clinician, service, mode, clinicId, dateIso) => {
      if (!clinician || !service || !dateIso) {
        setSlots([]);
        setSelectedSlot(null);
        return;
      }
      setSlotsLoading(true);
      setSlotsError("");
      setSlots([]);
      setSelectedSlot(null);
      try {
        const params = new URLSearchParams({
          clinicianId: clinician.id,
          serviceId: service.serviceId,
          mode,
          date: dateIso,
        });
        if (mode === "in_person" && clinicId) {
          params.set("careClinicId", clinicId);
        }
        const res = await fetch(`/api/my-journey/care/availability?${params.toString()}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          setSlotsError(data.message || "Unable to load available time slots.");
          return;
        }
        setSlots(data.slots || []);
        setClinicianTimezone(data.timezone || clinician.scheduling_timezone || "Asia/Kolkata");
      } catch {
        setSlotsError("Network error while checking availability.");
      } finally {
        setSlotsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!(open && step === 3 && selectedClinician && selectedService && monthCursor)) return;
    let active = true;
    queueMicrotask(() => {
      if (active) {
        loadMonthlyAvailability(
          selectedClinician,
          selectedService,
          selectedMode,
          selectedClinicId,
          monthCursor
        );
      }
    });
    return () => {
      active = false;
    };
  }, [
    open,
    step,
    selectedClinician,
    selectedService,
    selectedMode,
    selectedClinicId,
    monthCursor,
    loadMonthlyAvailability,
  ]);

  useEffect(() => {
    if (!(open && step === 3 && selectedClinician && selectedService && selectedDate)) {
      return;
    }
    let active = true;
    queueMicrotask(() => {
      if (active) {
        loadSlots(selectedClinician, selectedService, selectedMode, selectedClinicId, selectedDate);
      }
    });
    return () => {
      active = false;
    };
  }, [
    open,
    step,
    selectedClinician,
    selectedService,
    selectedMode,
    selectedClinicId,
    selectedDate,
    loadSlots,
  ]);

  if (!open) return null;

  const chooseClinician = (clinician) => {
    setSelectedClinician(clinician);
    const firstSvc = clinician.services?.[0] || null;
    setSelectedService(firstSvc);
    const defaultMode = firstSvc?.supportsOnline
      ? "online"
      : firstSvc?.supportsInPerson
        ? "in_person"
        : clinician.supports_online
          ? "online"
          : "in_person";
    setSelectedMode(defaultMode);
    const primaryClinic =
      clinician.clinics?.find((c) => c.isPrimary) || clinician.clinics?.[0] || null;
    setSelectedClinicId(primaryClinic?.id || "");
    setSelectedSlot(null);
    setBookingError("");
    setStep(2);
  };

  const handleProceedToPayment = async () => {
    if (submittingPayment || !selectedClinician || !selectedService || !selectedSlot) return;
    setBookingError("");
    setSubmittingPayment(true);
    setStep(5);

    try {
      const checkoutRes = await fetch("/api/my-journey/care/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clinicianId: selectedClinician.id,
          serviceId: selectedService.serviceId,
          careClinicId: selectedMode === "in_person" ? selectedClinicId : null,
          consultationMode: selectedMode,
          slotStartAt: selectedSlot.slotStartAt,
          slotEndAt: selectedSlot.slotEndAt,
          consumerTimezone:
            Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
          expectedPayablePaise: selectedService.payablePaise,
          expectedCurrency: selectedService.currency,
          patientReason: patientReason.trim(),
          patientQuestions: patientQuestions.trim(),
        }),
      });

      const checkoutData = await checkoutRes.json().catch(() => ({}));
      if (!checkoutRes.ok || !checkoutData.success || !checkoutData.checkout) {
        throw new Error(checkoutData.message || "Unable to reserve consultation slot.");
      }

      const { bookingId, bookingRef, razorpayOrderId, amountPaise, currency, publicKeyId } =
        checkoutData.checkout;

      if (typeof window === "undefined" || typeof window.Razorpay !== "function") {
        throw new Error(
          "Payment gateway script is still loading. Your slot is held briefly under My Bookings — you can continue payment there."
        );
      }

      const options = {
        key: publicKeyId,
        amount: amountPaise,
        currency,
        name: "SORA Fertility",
        description: `${selectedService.name} — ${selectedClinician.display_name}`,
        order_id: razorpayOrderId,
        theme: { color: "#B85D6F" },
        modal: {
          ondismiss: () => {
            setSubmittingPayment(false);
            setBookingError(
              `Checkout closed before payment completed (Ref ${bookingRef}). You can complete payment from My Bookings while your reservation hold is active.`
            );
            setStep(4);
            if (onBookingConfirmed) onBookingConfirmed();
          },
        },
        handler: async (rzpResponse) => {
          try {
            const verifyRes = await fetch("/api/my-journey/care/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                bookingId,
                razorpay_order_id: rzpResponse.razorpay_order_id,
                razorpay_payment_id: rzpResponse.razorpay_payment_id,
                razorpay_signature: rzpResponse.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json().catch(() => ({}));
            if (!verifyRes.ok || !verifyData.success) {
              throw new Error(
                verifyData.message || "Payment could not be verified by server."
              );
            }
            setConfirmedBooking({
              ...verifyData.booking,
              clinician: selectedClinician,
              service: selectedService,
              slot: selectedSlot,
              mode: selectedMode,
              clinic:
                selectedClinician.clinics?.find((c) => c.id === selectedClinicId) || null,
            });
            setStep(6);
            if (onBookingConfirmed) onBookingConfirmed();
          } catch (err) {
            setBookingError(err.message || "Unable to verify payment.");
            setStep(4);
          } finally {
            setSubmittingPayment(false);
          }
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (resp) => {
        setSubmittingPayment(false);
        setBookingError(
          resp?.error?.description ||
            "Payment did not succeed. Your booking is not confirmed."
        );
        setStep(4);
      });
      rzp.open();
    } catch (err) {
      setSubmittingPayment(false);
      setBookingError(err.message || "Unable to start consultation payment.");
      setStep(4);
    }
  };

  const selectedClinicObj =
    selectedClinician?.clinics?.find((c) => c.id === selectedClinicId) || null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="care-booking-modal-title"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(36, 20, 28, 0.56)",
        zIndex: 80,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        overflowY: "auto",
      }}
    >
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />

      <div
        style={{
          width: "100%",
          maxWidth: "820px",
          maxHeight: "92vh",
          overflowY: "auto",
          background: "#FAF7F2",
          border: "1px solid #E5DDD2",
          borderRadius: "18px",
          boxShadow: "0 20px 50px rgba(36, 20, 28, 0.22)",
          display: "grid",
        }}
      >
        {/* Top Modal Header */}
        <div
          style={{
            position: "sticky",
            top: 0,
            zIndex: 2,
            background: "#FFFFFF",
            borderBottom: "1px solid #E9E2D9",
            padding: "16px 22px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
          }}
        >
          <div>
            <h2
              id="care-booking-modal-title"
              style={{ margin: 0, fontSize: "1.18rem", fontWeight: 700, color: "#3C1628" }}
            >
              Book a Consultation
            </h2>
            <div style={{ fontSize: "0.8rem", color: "#7C6D73", marginTop: "2px" }}>
              Step {step} of {STEP_LABELS.length}: {STEP_LABELS[step - 1]}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking wizard"
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "999px",
              border: "1px solid #E5DDD2",
              background: "#FAF7F2",
              color: "#3C1628",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Step Progress Strip */}
        <div
          style={{
            display: "flex",
            gap: "6px",
            padding: "12px 22px",
            background: "#FFFFFF",
            borderBottom: "1px solid #EFE8DF",
            overflowX: "auto",
          }}
        >
          {STEP_LABELS.map((label, idx) => {
            const num = idx + 1;
            const active = step === num;
            const done = step > num;
            return (
              <span
                key={label}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "5px 10px",
                  borderRadius: "999px",
                  fontSize: "0.75rem",
                  fontWeight: active || done ? 600 : 500,
                  background: active ? "#B85D6F" : done ? "#EDF2EE" : "#FAF7F2",
                  color: active ? "#FFFFFF" : done ? "#436350" : "#7C6D73",
                  whiteSpace: "nowrap",
                }}
              >
                <span>{num}.</span>
                <span>{label}</span>
              </span>
            );
          })}
        </div>

        <div style={{ padding: "20px 22px", display: "grid", gap: "16px" }}>
          <AlertBanner type="error" message={bookingError} />

          {/* STEP 1: BROWSE CLINICIANS */}
          {step === 1 && (
            <>
              <div style={{ display: "grid", gap: "12px" }}>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  <div style={{ position: "relative", flex: "1 1 220px" }}>
                    <Search
                      size={15}
                      style={{
                        position: "absolute",
                        left: "12px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        color: "#7C6D73",
                      }}
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search specialist, nutritionist, or city..."
                      aria-label="Search clinicians"
                      style={{
                        width: "100%",
                        boxSizing: "border-box",
                        padding: "9px 12px 9px 34px",
                        borderRadius: "10px",
                        border: "1px solid #D6CCC0",
                        background: "#FFFFFF",
                        fontSize: "0.9rem",
                      }}
                    />
                  </div>

                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    {[
                      { id: "", label: "All Modes" },
                      { id: "online", label: "Online" },
                      { id: "in_person", label: "In-Person" },
                    ].map((m) => (
                      <button
                        key={m.id || "all"}
                        type="button"
                        onClick={() => setModeFilter(m.id)}
                        style={{
                          padding: "8px 12px",
                          borderRadius: "8px",
                          border: `1px solid ${modeFilter === m.id ? "#B85D6F" : "#D6CCC0"}`,
                          background: modeFilter === m.id ? "#F8ECEE" : "#FFFFFF",
                          color: modeFilter === m.id ? "#A24658" : "#3C1628",
                          fontSize: "0.82rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {categories.length > 0 && (
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => setCategoryFilter("")}
                      style={{
                        padding: "5px 11px",
                        borderRadius: "999px",
                        border: `1px solid ${categoryFilter === "" ? "#B85D6F" : "#E5DDD2"}`,
                        background: categoryFilter === "" ? "#B85D6F" : "#FFFFFF",
                        color: categoryFilter === "" ? "#FFFFFF" : "#5C5658",
                        fontSize: "0.78rem",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      All Specialities
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategoryFilter(cat.slug)}
                        style={{
                          padding: "5px 11px",
                          borderRadius: "999px",
                          border: `1px solid ${categoryFilter === cat.slug ? "#B85D6F" : "#E5DDD2"}`,
                          background: categoryFilter === cat.slug ? "#B85D6F" : "#FFFFFF",
                          color: categoryFilter === cat.slug ? "#FFFFFF" : "#5C5658",
                          fontSize: "0.78rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {loadingDirectory ? (
                <LoadingSkeleton rows={3} />
              ) : directoryUnavailable ? (
                <EmptyState
                  icon={Stethoscope}
                  title="Clinician Booking Directory Being Prepared"
                  description={directoryMessage}
                />
              ) : filteredClinicians.length === 0 ? (
                <EmptyState
                  icon={Stethoscope}
                  title="No verified clinicians available right now"
                  description="Try clearing your search filters, or add a personal appointment reminder under My Reminders."
                />
              ) : (
                <div style={{ display: "grid", gap: "12px" }}>
                  {filteredClinicians.map((c) => {
                    const lowestFee =
                      c.services?.length > 0
                        ? Math.min(...c.services.map((s) => s.payablePaise))
                        : isActiveMember
                          ? c.member_fee_paise
                          : c.standard_fee_paise;

                    return (
                      <div
                        key={c.id}
                        style={{
                          background: "#FFFFFF",
                          border: "1px solid #E9E2D9",
                          borderRadius: "14px",
                          padding: "16px 18px",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "14px",
                          flexWrap: "wrap",
                        }}
                      >
                        <div style={{ display: "flex", gap: "12px", alignItems: "flex-start", flex: "1 1 320px" }}>
                          {c.photo_url ? (
                            <Image
                              src={c.photo_url}
                              alt={c.display_name}
                              width={52}
                              height={52}
                              style={{
                                width: "52px",
                                height: "52px",
                                borderRadius: "999px",
                                objectFit: "cover",
                                border: "1px solid #E9E2D9",
                              }}
                            />
                          ) : (
                            <div
                              aria-hidden="true"
                              style={{
                                width: "52px",
                                height: "52px",
                                borderRadius: "999px",
                                background: "#F8ECEE",
                                color: "#B85D6F",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontWeight: 700,
                                flexShrink: 0,
                              }}
                            >
                              {c.display_name?.slice(0, 2).toUpperCase()}
                            </div>
                          )}

                          <div>
                            <div style={{ fontWeight: 700, fontSize: "1rem", color: "#3C1628" }}>
                              {c.display_name}
                            </div>
                            <div style={{ fontSize: "0.84rem", color: "#5C5658", marginTop: "2px" }}>
                              {c.category?.name || c.designation}
                              {c.qualifications ? ` • ${c.qualifications}` : ""}
                            </div>
                            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "6px", fontSize: "0.78rem", color: "#7C6D73" }}>
                              {c.years_experience > 0 && <span>{c.years_experience} yrs exp</span>}
                              {c.supports_online && <span>• Online</span>}
                              {c.supports_in_person && <span>• In-Person{c.city ? ` (${c.city})` : ""}</span>}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                          <div style={{ textAlign: "right" }}>
                            <div style={{ fontSize: "0.74rem", color: "#7C6D73" }}>
                              {isActiveMember ? "SORA+ Member Fee" : "Consultation Fee"}
                            </div>
                            <div style={{ fontWeight: 700, fontSize: "1rem", color: "#3C1628", fontVariantNumeric: "tabular-nums" }}>
                              {formatInrPaise(lowestFee, c.currency)}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!c.services || c.services.length === 0}
                            onClick={() => chooseClinician(c)}
                            style={{
                              padding: "9px 15px",
                              borderRadius: "10px",
                              border: "none",
                              background: "#B85D6F",
                              color: "#FFFFFF",
                              fontWeight: 600,
                              fontSize: "0.84rem",
                              cursor: c.services?.length ? "pointer" : "not-allowed",
                              opacity: c.services?.length ? 1 : 0.5,
                            }}
                          >
                            Select
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* STEP 2: CHOOSE CONSULTATION MODE & SERVICE */}
          {step === 2 && selectedClinician && (
            <div style={{ display: "grid", gap: "16px" }}>
              <div
                style={{
                  background: "#FFFFFF",
                  border: "1px solid #E9E2D9",
                  borderRadius: "12px",
                  padding: "14px 16px",
                }}
              >
                <div style={{ fontSize: "0.78rem", color: "#7C6D73", fontWeight: 600 }}>
                  Selected Specialist
                </div>
                <div style={{ fontSize: "1rem", fontWeight: 700, color: "#3C1628", marginTop: "2px" }}>
                  {selectedClinician.display_name} — {selectedClinician.category?.name || selectedClinician.designation}
                </div>
              </div>

              <div>
                <div style={{ fontSize: "0.86rem", fontWeight: 600, color: "#3C1628", marginBottom: "8px" }}>
                  1. Choose Consultation Mode
                </div>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  {selectedClinician.supports_online && (
                    <button
                      type="button"
                      onClick={() => setSelectedMode("online")}
                      style={{
                        flex: "1 1 180px",
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        padding: "12px 14px",
                        borderRadius: "10px",
                        border: `1.5px solid ${selectedMode === "online" ? "#B85D6F" : "#E5DDD2"}`,
                        background: selectedMode === "online" ? "#F8ECEE" : "#FFFFFF",
                        color: "#3C1628",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      <Video size={18} style={{ color: "#B85D6F" }} aria-hidden="true" />
                      Online Video Consultation
                    </button>
                  )}

                  {selectedClinician.supports_in_person && selectedClinician.clinics?.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedMode("in_person")}
                      style={{
                        flex: "1 1 180px",
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        padding: "12px 14px",
                        borderRadius: "10px",
                        border: `1.5px solid ${selectedMode === "in_person" ? "#B85D6F" : "#E5DDD2"}`,
                        background: selectedMode === "in_person" ? "#F8ECEE" : "#FFFFFF",
                        color: "#3C1628",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      <Building2 size={18} style={{ color: "#5E7C6B" }} aria-hidden="true" />
                      In-Person Clinic Visit
                    </button>
                  )}
                </div>
              </div>

              {selectedMode === "in_person" && selectedClinician.clinics?.length > 0 && (
                <div>
                  <label
                    htmlFor="care-clinic-select"
                    style={{ display: "block", fontSize: "0.86rem", fontWeight: 600, color: "#3C1628", marginBottom: "6px" }}
                  >
                    Clinic Location
                  </label>
                  <select
                    id="care-clinic-select"
                    value={selectedClinicId}
                    onChange={(e) => setSelectedClinicId(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: "10px",
                      border: "1px solid #D6CCC0",
                      background: "#FFFFFF",
                      fontSize: "0.9rem",
                    }}
                  >
                    {selectedClinician.clinics.map((cl) => (
                      <option key={cl.id} value={cl.id}>
                        {cl.name} — {cl.addressLine}, {cl.city}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <div style={{ fontSize: "0.86rem", fontWeight: 600, color: "#3C1628", marginBottom: "8px" }}>
                  2. Select Consultation Service
                </div>
                <div style={{ display: "grid", gap: "10px" }}>
                  {(selectedClinician.services || [])
                    .filter((s) =>
                      selectedMode === "online" ? s.supportsOnline : s.supportsInPerson
                    )
                    .map((svc) => {
                      const active = selectedService?.serviceId === svc.serviceId;
                      return (
                        <button
                          key={svc.serviceId}
                          type="button"
                          onClick={() => setSelectedService(svc)}
                          style={{
                            textAlign: "left",
                            padding: "14px 16px",
                            borderRadius: "12px",
                            border: `1.5px solid ${active ? "#B85D6F" : "#E9E2D9"}`,
                            background: active ? "#FFF9FA" : "#FFFFFF",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "12px",
                            cursor: "pointer",
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 700, color: "#3C1628", fontSize: "0.94rem" }}>
                              {svc.name}
                            </div>
                            <div style={{ fontSize: "0.82rem", color: "#5C5658", marginTop: "2px" }}>
                              {svc.durationMinutes} min • Cancellation notice: {svc.cancellationWindowHours}h
                            </div>
                          </div>
                          <div style={{ textAlign: "right" }}>
                            <div style={{ fontWeight: 700, color: "#3C1628", fontVariantNumeric: "tabular-nums" }}>
                              {formatInrPaise(svc.payablePaise, svc.currency)}
                            </div>
                            {svc.standardFeePaise > svc.payablePaise && (
                              <div style={{ fontSize: "0.75rem", color: "#5E7C6B", textDecoration: "line-through" }}>
                                {formatInrPaise(svc.standardFeePaise, svc.currency)}
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "9px 14px",
                    borderRadius: "9px",
                    border: "1px solid #D6CCC0",
                    background: "#FFFFFF",
                    color: "#3C1628",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <ArrowLeft size={15} aria-hidden="true" /> Back
                </button>
                <button
                  type="button"
                  disabled={!selectedService || (selectedMode === "in_person" && !selectedClinicId)}
                  onClick={() => setStep(3)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "9px 18px",
                    borderRadius: "9px",
                    border: "none",
                    background: "#B85D6F",
                    color: "#FFFFFF",
                    fontWeight: 600,
                    cursor: selectedService ? "pointer" : "not-allowed",
                  }}
                >
                  Choose Date &amp; Slot <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: CALENDAR DATE & GROUPED AVAILABLE SLOTS */}
          {step === 3 && selectedClinician && selectedService && (() => {
            const dayLookup = new Map(monthDays.map((d) => [d.date, d]));
            const calendarCells = buildMonthGridCells(monthCursor);
            const currentMonthIso = getCurrentMonthIso();
            const canGoPrevMonth = monthCursor > currentMonthIso;
            const groupedSlots = groupSlotsByPeriod(slots);

            return (
              <div style={{ display: "grid", gap: "16px" }}>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))",
                    gap: "16px",
                    alignItems: "start",
                  }}
                >
                  {/* Monthly Availability Calendar */}
                  <div
                    style={{
                      background: "#FFFFFF",
                      borderRadius: "14px",
                      border: "1px solid #E9E2D9",
                      padding: "14px",
                      display: "grid",
                      gap: "10px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                      }}
                    >
                      <button
                        type="button"
                        aria-label="Previous month"
                        disabled={!canGoPrevMonth || monthLoading}
                        onClick={() => setMonthCursor((m) => shiftMonthIso(m, -1))}
                        style={{
                          width: "32px",
                          height: "32px",
                          borderRadius: "8px",
                          border: "1px solid #E5DDD2",
                          background: "#FAF7F2",
                          color: canGoPrevMonth ? "#3C1628" : "#B5ABA0",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: canGoPrevMonth ? "pointer" : "not-allowed",
                        }}
                      >
                        <ChevronLeft size={16} aria-hidden="true" />
                      </button>

                      <div style={{ fontWeight: 700, fontSize: "0.95rem", color: "#3C1628" }}>
                        {formatMonthHeading(monthCursor)}
                      </div>

                      <button
                        type="button"
                        aria-label="Next month"
                        disabled={monthLoading}
                        onClick={() => setMonthCursor((m) => shiftMonthIso(m, 1))}
                        style={{
                          width: "32px",
                          height: "32px",
                          borderRadius: "8px",
                          border: "1px solid #E5DDD2",
                          background: "#FAF7F2",
                          color: "#3C1628",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                        }}
                      >
                        <ChevronRight size={16} aria-hidden="true" />
                      </button>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(7, 1fr)",
                        gap: "4px",
                        textAlign: "center",
                        fontSize: "0.72rem",
                        fontWeight: 600,
                        color: "#7C6D73",
                      }}
                    >
                      {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((wd) => (
                        <div key={wd} style={{ padding: "4px 0" }}>
                          {wd}
                        </div>
                      ))}
                    </div>

                    {monthLoading ? (
                      <LoadingSkeleton rows={4} />
                    ) : (
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(7, 1fr)",
                          gap: "4px",
                        }}
                      >
                        {calendarCells.map((cell, idx) => {
                          if (!cell) {
                            return <div key={`pad-${idx}`} />;
                          }
                          const info = dayLookup.get(cell.dateIso);
                          const isPast = info ? info.isPast : cell.dateIso < monthTodayDate;
                          const isAvailable = Boolean(info?.available && !isPast);
                          const isSelected = selectedDate === cell.dateIso;

                          return (
                            <button
                              key={cell.dateIso}
                              type="button"
                              disabled={!isAvailable}
                              aria-label={`${formatReadableDate(cell.dateIso)}${
                                isAvailable
                                  ? ` (${info.slotCount} slots available)`
                                  : isPast
                                    ? " (Past date)"
                                    : " (Unavailable)"
                              }`}
                              aria-pressed={isSelected}
                              onClick={() => {
                                setSelectedDate(cell.dateIso);
                                setSelectedSlot(null);
                              }}
                              style={{
                                height: "36px",
                                borderRadius: "9px",
                                border: isSelected
                                  ? "1.5px solid #B85D6F"
                                  : isAvailable
                                    ? "1px solid #E5B9C3"
                                    : "1px solid transparent",
                                background: isSelected
                                  ? "#B85D6F"
                                  : isAvailable
                                    ? "#F8ECEE"
                                    : "#FAF7F2",
                                color: isSelected
                                  ? "#FFFFFF"
                                  : isAvailable
                                    ? "#8C3347"
                                    : "#B5ABA0",
                                fontWeight: isSelected || isAvailable ? 700 : 500,
                                fontSize: "0.82rem",
                                cursor: isAvailable ? "pointer" : "not-allowed",
                                position: "relative",
                              }}
                            >
                              {cell.day}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Compact Legend */}
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "10px",
                        paddingTop: "6px",
                        borderTop: "1px solid #EFE8DF",
                        fontSize: "0.74rem",
                        color: "#5C5658",
                      }}
                    >
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                        <span style={{ width: 10, height: 10, borderRadius: 3, background: "#F8ECEE", border: "1px solid #E5B9C3" }} />
                        Available
                      </span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                        <span style={{ width: 10, height: 10, borderRadius: 3, background: "#B85D6F" }} />
                        Selected
                      </span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                        <span style={{ width: 10, height: 10, borderRadius: 3, background: "#FAF7F2", border: "1px solid #E5DDD2" }} />
                        Unavailable / Past
                      </span>
                    </div>
                  </div>

                  {/* Time Slot Selection */}
                  <div
                    style={{
                      background: "#FFFFFF",
                      borderRadius: "14px",
                      border: "1px solid #E9E2D9",
                      padding: "14px",
                      display: "grid",
                      gap: "12px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px", flexWrap: "wrap" }}>
                      <div>
                        <div style={{ fontSize: "0.76rem", fontWeight: 700, color: "#B85D6F", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                          Selected Date
                        </div>
                        <div style={{ fontSize: "1rem", fontWeight: 700, color: "#3C1628" }}>
                          {selectedDate ? formatReadableDate(selectedDate) : "No date selected"}
                        </div>
                      </div>
                      <div style={{ fontSize: "0.78rem", color: "#5C5658", textAlign: "right" }}>
                        Clinician timezone
                        <div style={{ fontWeight: 600, color: "#3C1628" }}>{clinicianTimezone}</div>
                      </div>
                    </div>

                    {monthError && (
                      <div style={{ display: "grid", gap: "8px" }}>
                        <AlertBanner type="error" message={monthError} />
                        <button
                          type="button"
                          onClick={() =>
                            loadMonthlyAvailability(
                              selectedClinician,
                              selectedService,
                              selectedMode,
                              selectedClinicId,
                              monthCursor
                            )
                          }
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "7px 12px",
                            borderRadius: "8px",
                            border: "1px solid #D6CCC0",
                            background: "#FAF7F2",
                            fontSize: "0.82rem",
                            fontWeight: 600,
                            cursor: "pointer",
                            width: "fit-content",
                          }}
                        >
                          <RefreshCw size={13} /> Retry Availability
                        </button>
                      </div>
                    )}

                    <AlertBanner type="error" message={slotsError} />

                    {!selectedDate && !monthLoading && !monthError ? (
                      !monthHasConfiguredRules ? (
                        <div
                          style={{
                            padding: "16px",
                            borderRadius: "12px",
                            background: "#FAF7F2",
                            border: "1px solid #E5DDD2",
                            display: "grid",
                            gap: "8px",
                          }}
                        >
                          <div style={{ fontWeight: 700, color: "#3C1628", fontSize: "0.94rem" }}>
                            Consultation schedule not configured yet
                          </div>
                          <p style={{ margin: 0, fontSize: "0.84rem", color: "#5C5658", lineHeight: 1.5 }}>
                            {selectedClinician.display_name} has not configured their consultation schedule
                            for {selectedMode === "in_person" ? "in-person" : "online"} appointments yet.
                            Please try switching consultation mode or check back once their availability is added.
                          </p>
                          <a
                            href="/clinic/clinicians"
                            style={{
                              fontSize: "0.82rem",
                              fontWeight: 600,
                              color: "#B85D6F",
                              textDecoration: "underline",
                              width: "fit-content",
                            }}
                          >
                            Clinician Availability Setup
                          </a>
                        </div>
                      ) : (
                        <EmptyState
                          icon={CalendarDays}
                          title={`No open dates in ${formatMonthHeading(monthCursor)}`}
                          description="Use the month arrows to check upcoming months for available consultation slots."
                        />
                      )
                    ) : slotsLoading || monthLoading ? (
                      <LoadingSkeleton rows={3} />
                    ) : slots.length === 0 ? (
                      <EmptyState
                        icon={CalendarDays}
                        title={`No open slots on ${formatReadableDate(selectedDate)}`}
                        description="Please select another highlighted date on the calendar."
                      />
                    ) : (
                      <div style={{ display: "grid", gap: "12px" }}>
                        {groupedSlots.map(([period, periodSlots]) => (
                          <div key={period} style={{ display: "grid", gap: "6px" }}>
                            <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "#5C5658" }}>
                              {period}
                            </div>
                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))",
                                gap: "8px",
                              }}
                            >
                              {periodSlots.map((s) => {
                                const active = selectedSlot?.slotStartAt === s.slotStartAt;
                                return (
                                  <button
                                    key={s.slotStartAt}
                                    type="button"
                                    onClick={() => setSelectedSlot(s)}
                                    style={{
                                      padding: "9px 10px",
                                      borderRadius: "9px",
                                      border: `1.5px solid ${active ? "#B85D6F" : "#E5DDD2"}`,
                                      background: active ? "#B85D6F" : "#FFFFFF",
                                      color: active ? "#FFFFFF" : "#3C1628",
                                      fontWeight: 600,
                                      fontSize: "0.84rem",
                                      cursor: "pointer",
                                      fontVariantNumeric: "tabular-nums",
                                    }}
                                  >
                                    <Clock size={12} style={{ marginRight: "5px", verticalAlign: "-1px" }} aria-hidden="true" />
                                    {formatUserLocalTime(s.slotStartAt)}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {selectedSlot && (
                      <div
                        style={{
                          padding: "9px 12px",
                          borderRadius: "9px",
                          background: "#EDF2EE",
                          color: "#2D4C3B",
                          fontSize: "0.82rem",
                          fontWeight: 600,
                        }}
                      >
                        Selected: {formatReadableDate(selectedDate)} at{" "}
                        {formatUserLocalTime(selectedSlot.slotStartAt)} ({clinicianTimezone})
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "9px 14px",
                      borderRadius: "9px",
                      border: "1px solid #D6CCC0",
                      background: "#FFFFFF",
                      color: "#3C1628",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    <ArrowLeft size={15} aria-hidden="true" /> Back
                  </button>
                  <button
                    type="button"
                    disabled={!selectedSlot}
                    onClick={() => setStep(4)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "9px 18px",
                      borderRadius: "9px",
                      border: "none",
                      background: "#B85D6F",
                      color: "#FFFFFF",
                      fontWeight: 600,
                      cursor: selectedSlot ? "pointer" : "not-allowed",
                      opacity: selectedSlot ? 1 : 0.5,
                    }}
                  >
                    Review Booking <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })()}

          {/* STEP 4: REVIEW BOOKING & PRICING */}
          {step === 4 && selectedClinician && selectedService && selectedSlot && (
            <div style={{ display: "grid", gap: "16px" }}>
              <div
                style={{
                  background: "#FFFFFF",
                  border: "1px solid #E9E2D9",
                  borderRadius: "14px",
                  padding: "16px 18px",
                  display: "grid",
                  gap: "10px",
                }}
              >
                <div style={{ fontWeight: 700, color: "#3C1628", fontSize: "1rem" }}>
                  Consultation Summary
                </div>
                <div style={{ fontSize: "0.88rem", color: "#5C5658", display: "grid", gap: "6px" }}>
                  <div>
                    <strong>Clinician:</strong> {selectedClinician.display_name} ({selectedClinician.category?.name || selectedClinician.designation})
                  </div>
                  <div>
                    <strong>Service:</strong> {selectedService.name} ({selectedService.durationMinutes} min)
                  </div>
                  <div>
                    <strong>Date &amp; Time:</strong> {formatReadableDate(selectedDate)} at{" "}
                    {formatUserLocalTime(selectedSlot.slotStartAt)}
                  </div>
                  <div>
                    <strong>Mode:</strong>{" "}
                    {selectedMode === "online"
                      ? "Online Video Consultation"
                      : `In-Person — ${selectedClinicObj?.name || "Clinic"}`}
                  </div>
                </div>

                <div
                  style={{
                    marginTop: "6px",
                    paddingTop: "10px",
                    borderTop: "1px solid #EFE8DF",
                    display: "grid",
                    gap: "4px",
                    fontSize: "0.88rem",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", color: "#5C5658" }}>
                    <span>Standard Consultation Fee</span>
                    <span>{formatInrPaise(selectedService.standardFeePaise, selectedService.currency)}</span>
                  </div>
                  {selectedService.standardFeePaise > selectedService.payablePaise && (
                    <div style={{ display: "flex", justifyContent: "space-between", color: "#5E7C6B", fontWeight: 600 }}>
                      <span>SORA+ Member Benefit</span>
                      <span>
                        −{formatInrPaise(selectedService.standardFeePaise - selectedService.payablePaise, selectedService.currency)}
                      </span>
                    </div>
                  )}
                  <div style={{ display: "flex", justifyContent: "space-between", color: "#3C1628", fontWeight: 700, fontSize: "1rem", marginTop: "4px" }}>
                    <span>Total Payable</span>
                    <span>{formatInrPaise(selectedService.payablePaise, selectedService.currency)}</span>
                  </div>
                </div>
              </div>

              <div style={{ display: "grid", gap: "10px" }}>
                <div>
                  <label
                    htmlFor="care-patient-reason"
                    style={{ display: "block", fontSize: "0.84rem", fontWeight: 600, color: "#3C1628", marginBottom: "6px" }}
                  >
                    Reason for Consultation (Optional)
                  </label>
                  <input
                    id="care-patient-reason"
                    type="text"
                    value={patientReason}
                    onChange={(e) => setPatientReason(e.target.value)}
                    placeholder="e.g. Initial fertility review, PCOS cycle guidance"
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      padding: "9px 12px",
                      borderRadius: "10px",
                      border: "1px solid #D6CCC0",
                      background: "#FFFFFF",
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="care-patient-questions"
                    style={{ display: "block", fontSize: "0.84rem", fontWeight: 600, color: "#3C1628", marginBottom: "6px" }}
                  >
                    Questions for the Clinician (Optional)
                  </label>
                  <textarea
                    id="care-patient-questions"
                    rows={2}
                    value={patientQuestions}
                    onChange={(e) => setPatientQuestions(e.target.value)}
                    placeholder="Anything you would like to cover during your visit..."
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      padding: "9px 12px",
                      borderRadius: "10px",
                      border: "1px solid #D6CCC0",
                      background: "#FFFFFF",
                    }}
                  />
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.8rem", color: "#5E7C6B" }}>
                  <ShieldCheck size={15} aria-hidden="true" />
                  Your cycle logs, documents, and assessment results remain private unless you explicitly choose to share them.
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "9px 14px",
                    borderRadius: "9px",
                    border: "1px solid #D6CCC0",
                    background: "#FFFFFF",
                    color: "#3C1628",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <ArrowLeft size={15} aria-hidden="true" /> Back
                </button>
                <button
                  type="button"
                  disabled={submittingPayment}
                  onClick={handleProceedToPayment}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "10px 20px",
                    borderRadius: "10px",
                    border: "none",
                    background: "#B85D6F",
                    color: "#FFFFFF",
                    fontWeight: 600,
                    cursor: submittingPayment ? "not-allowed" : "pointer",
                  }}
                >
                  <CreditCard size={15} aria-hidden="true" />
                  Proceed to Payment ({formatInrPaise(selectedService.payablePaise, selectedService.currency)})
                </button>
              </div>
            </div>
          )}

          {/* STEP 5: PAYMENT IN PROGRESS */}
          {step === 5 && (
            <div style={{ padding: "32px 16px", textAlign: "center", display: "grid", gap: "10px", justifyItems: "center" }}>
              <Sparkles size={28} style={{ color: "#B85D6F" }} aria-hidden="true" />
              <div style={{ fontSize: "1.05rem", fontWeight: 700, color: "#3C1628" }}>
                Completing Secure Razorpay Verification...
              </div>
              <p style={{ margin: 0, fontSize: "0.88rem", color: "#5C5658", maxWidth: "420px" }}>
                Your slot is reserved while we confirm payment with Razorpay and our server. Please do not close this window.
              </p>
            </div>
          )}

          {/* STEP 6: CONFIRMED */}
          {step === 6 && confirmedBooking && (
            <div
              style={{
                background: "#FFFFFF",
                border: "1px solid #CFE0D5",
                borderRadius: "14px",
                padding: "24px 20px",
                textAlign: "center",
                display: "grid",
                gap: "12px",
                justifyItems: "center",
              }}
            >
              <CheckCircle2 size={36} style={{ color: "#436350" }} aria-hidden="true" />
              <h3 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 700, color: "#3C1628" }}>
                Your Consultation is Confirmed
              </h3>
              <p style={{ margin: 0, fontSize: "0.88rem", color: "#5C5658" }}>
                Booking Reference: <strong>{confirmedBooking.bookingRef}</strong>
              </p>
              <div style={{ fontSize: "0.88rem", color: "#3C1628", display: "grid", gap: "4px" }}>
                <div>
                  {confirmedBooking.clinician?.display_name} • {confirmedBooking.service?.name}
                </div>
                <div>
                  {formatReadableDate(selectedDate)} at{" "}
                  {formatUserLocalTime(confirmedBooking.slot?.slotStartAt)}
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                style={{
                  marginTop: "6px",
                  padding: "10px 20px",
                  borderRadius: "10px",
                  border: "none",
                  background: "#3C1628",
                  color: "#FFFFFF",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                View My Bookings
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
