"use client";

import { useId, useState } from "react";

export default function SubscribeForm({
  source = "blog",
  variant = "card",
  title = "Subscribe",
  description = "Get the latest insights and updates.",
  buttonLabel = "Subscribe",
  placeholder = "Email address",
}) {
  const inputId = useId();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setMessage("");
    setIsError(false);

    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed, source }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success !== false) {
        setMessage(data.message || "Subscribed successfully!");
        setEmail("");
      } else {
        setIsError(true);
        setMessage(data.message || "Failed to subscribe.");
      }
    } catch {
      setIsError(true);
      setMessage("An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (variant === "inline") {
    return (
      <div style={{ width: "100%" }}>
        <form
          onSubmit={handleSubscribe}
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "10px",
            alignItems: "stretch",
          }}
        >
          <label
            htmlFor={inputId}
            style={{
              position: "absolute",
              width: "1px",
              height: "1px",
              padding: 0,
              margin: "-1px",
              overflow: "hidden",
              clip: "rect(0, 0, 0, 0)",
              whiteSpace: "nowrap",
              border: 0,
            }}
          >
            Email address
          </label>
          <input
            id={inputId}
            type="email"
            placeholder={placeholder}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={loading}
            className="sora-input"
            style={{
              flex: "1 1 220px",
              minWidth: 0,
              height: "44px",
              padding: "0 14px",
              background: "#FFFFFF",
              borderColor: "#CFC3B6",
            }}
          />
          <button
            type="submit"
            disabled={loading}
            className="sora-btn sora-btn-primary"
            style={{
              height: "44px",
              padding: "0 22px",
              flex: "0 0 auto",
              whiteSpace: "nowrap",
            }}
          >
            {loading ? "Subscribing..." : buttonLabel}
          </button>
        </form>
        {message && (
          <p
            role="status"
            aria-live="polite"
            style={{
              color: isError ? "#913443" : "#395745",
              background: isError ? "#FAE8EA" : "#EDF2EE",
              border: `1px solid ${isError ? "#E8C9CF" : "#C5D5CA"}`,
              borderRadius: "8px",
              padding: "8px 12px",
              fontSize: "0.875rem",
              fontWeight: 500,
              margin: "12px 0 0 0",
            }}
          >
            {message}
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      style={{
        border: "1px solid #E6DDD3",
        borderRadius: "12px",
        padding: "24px",
        background: "#FFFFFF",
        boxShadow: "0 2px 10px rgba(36, 33, 36, 0.04)",
      }}
    >
      <h3
        style={{
          fontSize: "1.18rem",
          fontWeight: "600",
          color: "#242124",
          margin: "0 0 8px 0",
        }}
      >
        {title}
      </h3>
      <p
        style={{
          color: "#5C5658",
          fontSize: "0.93rem",
          lineHeight: 1.55,
          margin: "0 0 16px 0",
        }}
      >
        {description}
      </p>
      <form
        onSubmit={handleSubscribe}
        style={{ display: "flex", flexDirection: "column", gap: "12px" }}
      >
        <label
          htmlFor={inputId}
          style={{
            position: "absolute",
            width: "1px",
            height: "1px",
            padding: 0,
            margin: "-1px",
            overflow: "hidden",
            clip: "rect(0, 0, 0, 0)",
            whiteSpace: "nowrap",
            border: 0,
          }}
        >
          Email address
        </label>
        <input
          id={inputId}
          type="email"
          placeholder={placeholder}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="sora-input"
          required
          disabled={loading}
        />
        <button
          type="submit"
          disabled={loading}
          className="sora-btn sora-btn-primary"
          style={{ width: "100%" }}
        >
          {loading ? "Subscribing..." : buttonLabel}
        </button>
        {message && (
          <p
            role="status"
            aria-live="polite"
            style={{
              color: isError ? "#913443" : "#395745",
              fontSize: "0.85rem",
              fontWeight: 500,
              margin: "4px 0 0 0",
            }}
          >
            {message}
          </p>
        )}
      </form>
    </div>
  );
}
