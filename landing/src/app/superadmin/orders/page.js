"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import SuperadminShell from "@/components/SuperadminShell";
import { formatPriceMinorUnits } from "@/lib/commerce/format";
import {
  NO_PAYMENT_ATTEMPT_EXPLANATION,
  UNAVAILABLE_FAILURE_REASON,
  buildOrderDiagnosticsSummary,
  formatPaymentFailureReason,
} from "@/lib/commerce/diagnostics";

const ORDER_BADGES = {
  paid: { bg: "#E7F4EC", color: "#1B6E3D" },
  pending: { bg: "#FEF9C3", color: "#854D0E" },
  failed: { bg: "#FCE8E6", color: "#9E2A2B" },
  refunded: { bg: "#EDE9FE", color: "#5B21B6" },
  cancelled: { bg: "#F3EFEA", color: "#5C4D52" },
};

export default function SuperadminOrdersPage() {
  const [metrics, setMetrics] = useState(null);
  const [recoveryMetrics, setRecoveryMetrics] = useState(null);
  const [funnelMetrics, setFunnelMetrics] = useState(null);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [status, setStatus] = useState("all");
  const [email, setEmail] = useState("");
  const [productId, setProductId] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [reconcileMsg, setReconcileMsg] = useState("");
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryMsg, setRecoveryMsg] = useState("");

  async function loadAll(targetPage = page) {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({
        status,
        email,
        productId,
        from: fromDate,
        to: toDate,
        page: String(targetPage),
        limit: "25",
      });
      const [ordersRes, analyticsRes, productsRes] = await Promise.all([
        fetch(`/api/superadmin/commerce/orders?${qs.toString()}`),
        fetch("/api/superadmin/commerce/analytics"),
        fetch("/api/superadmin/commerce/products?limit=100"),
      ]);
      const ordersData = await ordersRes.json().catch(() => ({}));
      const analyticsData = await analyticsRes.json().catch(() => ({}));
      const productsData = await productsRes.json().catch(() => ({}));

      if (!ordersRes.ok || !ordersData.success) {
        setError(ordersData.message || "Failed to load orders.");
      } else {
        setOrders(ordersData.orders || []);
        setPagination(ordersData.pagination || { page: 1, totalPages: 1, total: 0 });
      }
      if (analyticsRes.ok && analyticsData.success) {
        setMetrics(analyticsData.metrics);
        setRecoveryMetrics(analyticsData.recoveryAnalytics || null);
        setFunnelMetrics(analyticsData.funnelMetrics || null);
      }
      if (productsRes.ok && productsData.success) setProducts(productsData.products || []);
    } catch {
      setError("Network error while loading orders & sales.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) loadAll(1);
    });
    return () => {
      cancelled = true;
    };
  }, [status, productId]);

  const exportUrl = `/api/superadmin/commerce/orders/export?${new URLSearchParams({
    status,
    email,
    productId,
    from: fromDate,
    to: toDate,
  }).toString()}`;

  async function openOrderDetail(orderId) {
    setDetailLoading(true);
    setReconcileMsg("");
    setRecoveryMsg("");
    setSelectedOrder(null);
    const res = await fetch(`/api/superadmin/commerce/orders/${orderId}`);
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setSelectedOrder(data);
    }
    setDetailLoading(false);
  }

  async function handleSendRecoveryEmail(orderId) {
    setRecoveryBusy(true);
    setRecoveryMsg("");
    try {
      const res = await fetch(`/api/superadmin/commerce/orders/${orderId}/recover`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setRecoveryMsg(data.message || "Unable to send recovery email.");
        return;
      }
      setRecoveryMsg(`Recovery email sent (Message ID: ${data.messageId || "recorded"}).`);
      await openOrderDetail(orderId);
      loadAll();
    } catch {
      setRecoveryMsg("Network error while sending recovery email.");
    } finally {
      setRecoveryBusy(false);
    }
  }

  async function handleReconcileOrder(orderId) {
    setReconcileMsg("");
    const res = await fetch(`/api/superadmin/commerce/orders/${orderId}/reconcile`, {
      method: "POST",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      setReconcileMsg(data.message || "Unable to reconcile order.");
      return;
    }
    setReconcileMsg(
      data.reconciled
        ? `Order reconciled: status is now ${data.orderStatus}.`
        : `Order checked: status remains ${data.orderStatus}.`
    );
    await openOrderDetail(orderId);
    loadAll();
  }

  return (
    <SuperadminShell
      title="Orders & Sales"
      subtitle="Monitor digital product orders, payment verification, webhooks, and revenue."
      actions={
        <a
          href={exportUrl}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "7px",
            padding: "10px 16px",
            borderRadius: "10px",
            border: "1px solid #D8C7BE",
            background: "#fff",
            color: "#3C1628",
            textDecoration: "none",
            fontWeight: 600,
            fontSize: "0.88rem",
          }}
        >
          <Download size={15} /> Export Orders CSV
        </a>
      }
    >
      {metrics && (
        <section style={{ marginBottom: "22px", display: "grid", gap: "14px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: "12px" }}>
            {[
              { label: "Total Orders", value: String(metrics.totalOrders ?? metrics.totalPaidOrders) },
              { label: "Paid Orders", value: String(metrics.totalPaidOrders) },
              { label: "Pending Orders", value: String(metrics.pendingCount ?? 0) },
              { label: "Failed / Refunded", value: `${metrics.failedCount ?? 0} / ${metrics.refundedCount ?? 0}` },
              { label: "Gross Digital Sales", value: formatPriceMinorUnits(metrics.grossSalesPaise, "INR") },
              { label: "Refunded Amount", value: formatPriceMinorUnits(metrics.refundedAmountPaise, "INR") },
              { label: "Net Digital Sales", value: formatPriceMinorUnits(metrics.netSalesPaise, "INR") },
              { label: "Pending Payments", value: formatPriceMinorUnits(metrics.pendingAmountPaise, "INR") },
              { label: "Average Order Value", value: formatPriceMinorUnits(metrics.averageOrderValuePaise, "INR") },
              { label: "Purchasing Customers", value: String(metrics.uniqueCustomersCount) },
            ].map((kpi) => (
              <div key={kpi.label} style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "12px", padding: "14px 16px" }}>
                <div style={{ fontSize: "0.78rem", color: "#6E5D63", marginBottom: "4px" }}>{kpi.label}</div>
                <div style={{ fontSize: "1.2rem", fontWeight: 700, color: "#3C1628" }}>{kpi.value}</div>
              </div>
            ))}
          </div>

          {metrics.topProducts?.length > 0 && (
            <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "12px", padding: "16px" }}>
              <h2 style={{ margin: "0 0 10px", fontSize: "0.98rem", color: "#3C1628" }}>Top-Selling Digital Products</h2>
              <div style={{ display: "grid", gap: "8px" }}>
                {metrics.topProducts.slice(0, 5).map((tp) => (
                  <div key={tp.productId} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.88rem", borderBottom: "1px solid #F4EDE7", paddingBottom: "6px" }}>
                    <span><strong>{tp.title}</strong> ({tp.unitsSold} sold)</span>
                    <span style={{ fontWeight: 600, color: "#3C1628" }}>{formatPriceMinorUnits(tp.revenuePaise, "INR")}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          loadAll(1);
        }}
        style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "14px 16px", marginBottom: "18px", display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}
      >
        <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ padding: "8px 10px", borderRadius: "8px", border: "1px solid #D8C7BE" }}>
          <option value="all">All Order Statuses</option>
          <option value="pending">Pending</option>
          <option value="paid">Paid</option>
          <option value="failed">Failed</option>
          <option value="refunded">Refunded</option>
        </select>

        <select value={productId} onChange={(e) => setProductId(e.target.value)} style={{ padding: "8px 10px", borderRadius: "8px", border: "1px solid #D8C7BE" }}>
          <option value="all">All Products</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>{p.title}</option>
          ))}
        </select>

        <input type="text" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Customer email..." style={{ padding: "8px 10px", borderRadius: "8px", border: "1px solid #D8C7BE", minWidth: "200px" }} />
        <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} style={{ padding: "8px 10px", borderRadius: "8px", border: "1px solid #D8C7BE" }} />
        <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} style={{ padding: "8px 10px", borderRadius: "8px", border: "1px solid #D8C7BE" }} />

        <button type="submit" style={{ padding: "8px 14px", borderRadius: "8px", border: "none", background: "#3C1628", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
          Apply Filters
        </button>
      </form>

      {recoveryMetrics && (
        <section style={{ marginBottom: "22px", background: "#fff", border: "1px solid #EAE0D8", borderRadius: "14px", padding: "14px 16px" }}>
          <div style={{ fontSize: "0.78rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#7C6D73", marginBottom: "10px" }}>
            Payment Recovery Analytics
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px" }}>
            {[
              { label: "Eligible Unpaid", value: String(recoveryMetrics.eligibleUnpaidOrders ?? 0) },
              { label: "Emails Sent", value: String(recoveryMetrics.recoveryEmailsSent ?? 0) },
              { label: "Delivered", value: String(recoveryMetrics.emailsDelivered ?? 0) },
              { label: "Bounced / Failed", value: String(recoveryMetrics.emailsBouncedOrFailed ?? 0) },
              { label: "Recovered Orders", value: String(recoveryMetrics.recoveredOrdersCount ?? 0) },
              { label: "Conversion Rate", value: `${recoveryMetrics.recoveryConversionRate ?? 0}%` },
              { label: "Recovered Revenue", value: formatPriceMinorUnits(recoveryMetrics.recoveredRevenuePaise ?? 0, "INR") },
            ].map((card) => (
              <div key={card.label} style={{ background: "#FAF6F2", borderRadius: "10px", padding: "10px 12px" }}>
                <div style={{ fontSize: "0.72rem", color: "#7C6D73", fontWeight: 600 }}>{card.label}</div>
                <div style={{ fontSize: "1.05rem", fontWeight: 700, color: "#3C1628", marginTop: "2px" }}>{card.value}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {funnelMetrics && (
        <section style={{ marginBottom: "22px", background: "#fff", border: "1px solid #EAE0D8", borderRadius: "14px", padding: "14px 16px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "8px", alignItems: "center", marginBottom: "10px" }}>
            <div style={{ fontSize: "0.78rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#7C6D73" }}>
              Checkout Conversion Funnel
            </div>
            <div style={{ fontSize: "0.76rem", color: "#6E5D63" }}>
              GTM/GA4: <strong>{funnelMetrics.integrations?.gtmConfigured ? "Configured" : "Not configured"}</strong>
              {" • "}Meta Pixel: <strong>{funnelMetrics.integrations?.metaPixelConfigured ? "Configured" : "Not configured"}</strong>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px", marginBottom: "10px" }}>
            {[
              { label: "Product Visits", value: String(funnelMetrics.counts?.product_page_viewed ?? 0) },
              { label: "Checkout Starts", value: `${funnelMetrics.counts?.checkout_started ?? 0} (${funnelMetrics.conversionRates?.visitToCheckoutPct ?? 0}%)` },
              { label: "RZP Orders Created", value: `${funnelMetrics.counts?.razorpay_order_created ?? 0} (${funnelMetrics.conversionRates?.checkoutToOrderPct ?? 0}%)` },
              { label: "Payment Attempts", value: `${funnelMetrics.counts?.payment_attempted ?? 0} (${funnelMetrics.conversionRates?.orderToAttemptPct ?? 0}%)` },
              { label: "Failed Payments", value: String(funnelMetrics.counts?.payment_failed ?? 0) },
              { label: "Verified Purchases", value: `${funnelMetrics.counts?.purchase_completed ?? 0} (${funnelMetrics.conversionRates?.checkoutToPurchasePct ?? 0}% of checkouts)` },
            ].map((item) => (
              <div key={item.label} style={{ background: "#FAF6F2", borderRadius: "10px", padding: "10px 12px" }}>
                <div style={{ fontSize: "0.75rem", color: "#6E5D63" }}>{item.label}</div>
                <div style={{ fontSize: "1.02rem", fontWeight: 700, color: "#3C1628" }}>{item.value}</div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: "0.8rem", color: "#5C4D52", display: "flex", flexWrap: "wrap", gap: "16px" }}>
            <span>
              <strong>In-App Browsers (IG/FB):</strong> {funnelMetrics.inAppPerformance?.inApp?.checkout_started ?? 0} checkouts,{" "}
              {funnelMetrics.inAppPerformance?.inApp?.payment_failed ?? 0} failed,{" "}
              {funnelMetrics.inAppPerformance?.inApp?.purchase_completed ?? 0} purchased ({funnelMetrics.inAppPerformance?.inApp?.completionRatePct ?? 0}%)
            </span>
            <span>
              <strong>Standard Browsers:</strong> {funnelMetrics.inAppPerformance?.standardBrowser?.checkout_started ?? 0} checkouts,{" "}
              {funnelMetrics.inAppPerformance?.standardBrowser?.payment_failed ?? 0} failed,{" "}
              {funnelMetrics.inAppPerformance?.standardBrowser?.purchase_completed ?? 0} purchased ({funnelMetrics.inAppPerformance?.standardBrowser?.completionRatePct ?? 0}%)
            </span>
          </div>
        </section>
      )}

      {error && (
        <div style={{ background: "#FCE8E6", color: "#9E2A2B", padding: "12px 16px", borderRadius: "10px", marginBottom: "16px" }}>{error}</div>
      )}

      {loading ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "36px", textAlign: "center", color: "#6E5D63" }}>
          Loading digital commerce orders...
        </div>
      ) : orders.length === 0 ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "40px", textAlign: "center", color: "#6E5D63" }}>
          No digital product orders match the current filters.
        </div>
      ) : (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
            <thead>
              <tr style={{ background: "#FAF6F2", borderBottom: "1px solid #E5D7CE", textAlign: "left", color: "#5C4D52" }}>
                <th style={{ padding: "12px 14px" }}>Order #</th>
                <th style={{ padding: "12px 14px" }}>Customer</th>
                <th style={{ padding: "12px 14px" }}>Product</th>
                <th style={{ padding: "12px 14px" }}>Amount</th>
                <th style={{ padding: "12px 14px" }}>Order</th>
                <th style={{ padding: "12px 14px" }}>Payment</th>
                <th style={{ padding: "12px 14px" }}>Gateway</th>
                <th style={{ padding: "12px 14px" }}>Access</th>
                <th style={{ padding: "12px 14px" }}>Razorpay Payment ID</th>
                <th style={{ padding: "12px 14px" }}>Created</th>
                <th style={{ padding: "12px 14px" }}>Details</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const badge = ORDER_BADGES[o.orderStatus] || ORDER_BADGES.pending;
                return (
                  <tr key={o.id} style={{ borderBottom: "1px solid #F1EAE4" }}>
                    <td style={{ padding: "12px 14px", fontWeight: 600, color: "#3C1628" }}>{o.orderRef}</td>
                    <td style={{ padding: "12px 14px" }}>
                      <div>{o.customerEmail}</div>
                      {o.customerName && <div style={{ fontSize: "0.76rem", color: "#7C6D73" }}>{o.customerName}</div>}
                    </td>
                    <td style={{ padding: "12px 14px" }}>
                      {o.products?.map((p) => p.title).join(", ") || "-"}
                    </td>
                    <td style={{ padding: "12px 14px", fontWeight: 600 }}>
                      {formatPriceMinorUnits(o.amountPaise, o.currency)}
                    </td>
                    <td style={{ padding: "12px 14px" }}>
                      <span style={{ padding: "3px 8px", borderRadius: "999px", fontSize: "0.75rem", fontWeight: 600, background: badge.bg, color: badge.color }}>
                        {o.orderStatus}
                      </span>
                    </td>
                    <td style={{ padding: "12px 14px" }}>{o.paymentStatus}</td>
                    <td style={{ padding: "12px 14px", textTransform: "capitalize" }}>{o.provider || "razorpay"}</td>
                    <td style={{ padding: "12px 14px", textTransform: "capitalize" }}>{o.entitlementStatus || "none"}</td>
                    <td style={{ padding: "12px 14px", fontFamily: "monospace", fontSize: "0.78rem" }}>
                      {o.razorpayPaymentId || "-"}
                    </td>
                    <td style={{ padding: "12px 14px", color: "#6E5D63", fontSize: "0.8rem" }}>
                      {new Date(o.createdAt).toLocaleString("en-IN")}
                    </td>
                    <td style={{ padding: "12px 14px" }}>
                      <button
                        type="button"
                        onClick={() => openOrderDetail(o.id)}
                        style={{ padding: "5px 10px", borderRadius: "7px", border: "1px solid #D8C7BE", background: "#FAF6F2", color: "#3C1628", fontWeight: 600, cursor: "pointer" }}
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {pagination.totalPages > 1 && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", borderTop: "1px solid #EAE0D8" }}>
              <span style={{ fontSize: "0.84rem", color: "#6E5D63" }}>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} orders)
              </span>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => {
                    const prev = pagination.page - 1;
                    setPage(prev);
                    loadAll(prev);
                  }}
                  style={{ padding: "6px 12px", borderRadius: "7px", border: "1px solid #D8C7BE", background: "#fff", cursor: "pointer" }}
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => {
                    const next = pagination.page + 1;
                    setPage(next);
                    loadAll(next);
                  }}
                  style={{ padding: "6px 12px", borderRadius: "7px", border: "1px solid #D8C7BE", background: "#fff", cursor: "pointer" }}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {(detailLoading || selectedOrder) && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(32,16,24,0.45)", display: "flex", justifyContent: "flex-end", zIndex: 50 }}>
          <div style={{ width: "min(560px, 100%)", background: "#fff", height: "100%", overflowY: "auto", padding: "24px", boxSizing: "border-box" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
              <h2 style={{ margin: 0, color: "#3C1628" }}>Order Details</h2>
              <button type="button" onClick={() => setSelectedOrder(null)} style={{ padding: "6px 12px", borderRadius: "8px", border: "1px solid #D8C7BE", background: "#fff", cursor: "pointer" }}>
                Close
              </button>
            </div>
            {detailLoading ? (
              <p>Loading order details...</p>
            ) : (
              (() => {
                const diag =
                  selectedOrder.diagnostics ||
                  buildOrderDiagnosticsSummary({
                    order: selectedOrder.order,
                    payments: selectedOrder.payments || [],
                    webhookEvents: selectedOrder.webhookEvents || [],
                    recovery: selectedOrder.recovery || null,
                  });
                const classStyle =
                  diag.classification === "successful"
                    ? { bg: "#E7F4EC", color: "#1B6E3D" }
                    : diag.classification === "failed_payment"
                    ? { bg: "#FCE8E6", color: "#9E2A2B" }
                    : diag.classification === "abandoned_checkout"
                    ? { bg: "#FEF3C7", color: "#92400E" }
                    : { bg: "#F3EFEA", color: "#5C4D52" };

                return (
              <div style={{ display: "grid", gap: "16px", fontSize: "0.88rem" }}>
                <div style={{ background: "#FAF6F2", padding: "14px", borderRadius: "10px", display: "grid", gap: "5px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                    <span style={{ padding: "3px 10px", borderRadius: "999px", fontSize: "0.78rem", fontWeight: 700, background: classStyle.bg, color: classStyle.color }}>
                      {diag.classificationLabel}
                    </span>
                    <span style={{ fontSize: "0.78rem", color: "#6E5D63" }}>
                      Attempts: <strong>{diag.attemptCount}</strong>
                    </span>
                  </div>
                  <div><strong>Internal Order ID:</strong> <code>{selectedOrder.order.id}</code></div>
                  <div><strong>Order Ref:</strong> {selectedOrder.order.order_ref}</div>
                  <div><strong>Customer:</strong> {selectedOrder.order.customer_name || "Not provided"} ({selectedOrder.order.customer_email})</div>
                  <div><strong>Customer Phone:</strong> {diag.customerPhone || "Not provided (pre-phone checkout)"}</div>
                  <div><strong>Amount:</strong> {formatPriceMinorUnits(selectedOrder.order.total_paise, selectedOrder.order.currency)}</div>
                  <div><strong>Payment Status:</strong> {diag.paymentStatus}</div>
                  <div><strong>Payment Method:</strong> {diag.paymentMethod || "Unavailable (no payment attempt recorded)"}</div>
                  <div><strong>Razorpay Order:</strong> {selectedOrder.order.razorpay_order_id || "Not created"}</div>
                  <div><strong>Razorpay Payment ID:</strong> {diag.razorpayPaymentId || "None recorded"}</div>
                  <div><strong>Last Reconciled:</strong> {diag.lastReconciledAt ? new Date(diag.lastReconciledAt).toLocaleString("en-IN") : "Not reconciled yet"}</div>
                  {(selectedOrder.order.status === "pending" || selectedOrder.order.status === "failed") && (
                    <button
                      type="button"
                      onClick={() => handleReconcileOrder(selectedOrder.order.id)}
                      style={{ marginTop: "8px", justifySelf: "start", padding: "7px 12px", borderRadius: "8px", border: "1px solid #3C1628", background: "#fff", color: "#3C1628", fontWeight: 600, cursor: "pointer" }}
                    >
                      Reconcile with Razorpay
                    </button>
                  )}
                  {reconcileMsg && (
                    <div style={{ marginTop: "6px", fontSize: "0.82rem", color: "#3C1628", fontWeight: 600 }}>
                      {reconcileMsg}
                    </div>
                  )}
                </div>

                <div style={{ background: "#FFF9F7", padding: "14px", borderRadius: "10px", border: "1px solid #F0DFD8", display: "grid", gap: "5px" }}>
                  <h3 style={{ margin: "0 0 4px", fontSize: "0.95rem", color: "#3C1628" }}>Payment Failure Diagnostics</h3>
                  <div><strong>Latest Failure Reason:</strong> {diag.latestFailureReason}</div>
                  {diag.failureReasonExplanation && (
                    <div style={{ fontSize: "0.8rem", color: "#6E5D63" }}>{diag.failureReasonExplanation}</div>
                  )}
                  <div><strong>Error Code:</strong> <code>{diag.errorCode || "None provided by Razorpay"}</code></div>
                  <div><strong>Error Source:</strong> {diag.errorSource || "None provided by Razorpay"}</div>
                  <div><strong>Error Step:</strong> {diag.errorStep || "None provided by Razorpay"}</div>
                </div>

                <div>
                  <h3 style={{ margin: "0 0 8px", fontSize: "0.95rem", color: "#3C1628" }}>Items</h3>
                  {selectedOrder.items.map((item) => (
                    <div key={item.id} style={{ padding: "8px 0", borderBottom: "1px solid #EFE7DF" }}>
                      {item.product_title} × {item.quantity} — {formatPriceMinorUnits(item.unit_price_paise, item.currency)}
                    </div>
                  ))}
                </div>

                <details open={(selectedOrder.payments || []).length > 0}>
                  <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: "0.95rem", color: "#3C1628", marginBottom: "8px" }}>
                    Payment Attempts ({selectedOrder.payments.length})
                  </summary>
                  {selectedOrder.payments.length === 0 ? (
                    <p style={{ color: "#7C6D73", margin: "6px 0 0" }}>
                      {NO_PAYMENT_ATTEMPT_EXPLANATION}
                    </p>
                  ) : (
                    [...selectedOrder.payments]
                      .sort((a, b) => (a.attempt_number || 1) - (b.attempt_number || 1))
                      .map((p, idx) => (
                      <div key={p.id} style={{ padding: "10px", background: "#FAF6F2", borderRadius: "8px", marginBottom: "8px", border: "1px solid #EFE7DF", display: "grid", gap: "4px", fontSize: "0.82rem" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                          <strong>Attempt #{p.attempt_number || idx + 1} • {p.razorpay_payment_id}</strong>
                          <span style={{ fontWeight: 700 }}>{p.status}</span>
                        </div>
                        <div><strong>Date & Time:</strong> {new Date(p.attempt_timestamp || p.failed_at || p.created_at).toLocaleString("en-IN")}</div>
                        <div><strong>Payment Method:</strong> {p.payment_method || p.raw_summary?.method || UNAVAILABLE_FAILURE_REASON}</div>
                        <div><strong>Event Source:</strong> {p.event_source || p.verified_via || "unknown"}</div>
                        {p.bank_reference_id && (
                          <div><strong>Bank / RRN Reference:</strong> <code>{p.bank_reference_id}</code></div>
                        )}
                        {p.status === "failed" && (
                          <>
                            <div><strong>Error Code:</strong> <code>{p.error_code || p.raw_summary?.error_code || UNAVAILABLE_FAILURE_REASON}</code></div>
                            <div><strong>Error Description:</strong> {formatPaymentFailureReason(p)}</div>
                            <div><strong>Error Source:</strong> {p.error_source || p.raw_summary?.error_source || UNAVAILABLE_FAILURE_REASON}</div>
                            <div><strong>Error Step:</strong> {p.error_step || p.raw_summary?.error_step || UNAVAILABLE_FAILURE_REASON}</div>
                            <div><strong>Error Reason:</strong> {p.error_reason || p.raw_summary?.error_reason || UNAVAILABLE_FAILURE_REASON}</div>
                          </>
                        )}
                        <details style={{ marginTop: "4px" }}>
                          <summary style={{ cursor: "pointer", fontSize: "0.76rem", color: "#6E5D63" }}>
                            Technical Diagnostic Details
                          </summary>
                          <pre style={{ margin: "6px 0 0", padding: "8px", background: "#fff", borderRadius: "6px", fontSize: "0.72rem", overflowX: "auto", border: "1px solid #EAE0D8" }}>
                            {JSON.stringify(p.raw_summary || {}, null, 2)}
                          </pre>
                        </details>
                      </div>
                    ))
                  )}
                </details>

                <div>
                  <h3 style={{ margin: "0 0 8px", fontSize: "0.95rem", color: "#3C1628" }}>Webhook Events ({selectedOrder.webhookEvents.length})</h3>
                  {selectedOrder.webhookEvents.length === 0 ? <p style={{ color: "#7C6D73" }}>No webhook events recorded yet for this Razorpay order.</p> : selectedOrder.webhookEvents.map((w) => (
                    <div key={w.id} style={{ padding: "6px 0", borderBottom: "1px solid #EFE7DF" }}>
                      {w.event_type} — {w.processing_status} ({new Date(w.processed_at).toLocaleString("en-IN")})
                    </div>
                  ))}
                </div>

                <div>
                  <h3 style={{ margin: "0 0 8px", fontSize: "0.95rem", color: "#3C1628" }}>Entitlements & Access Tokens</h3>
                  {selectedOrder.entitlements.map((e) => (
                    <div key={e.id} style={{ padding: "6px 0" }}>Entitlement: <strong>{e.status}</strong> ({e.access_type})</div>
                  ))}
                  {selectedOrder.accessTokens.map((t) => (
                    <div key={t.id} style={{ fontSize: "0.8rem", color: "#6E5D63" }}>
                      Guest token created {new Date(t.created_at).toLocaleDateString("en-IN")} • Last accessed: {t.last_accessed_at ? new Date(t.last_accessed_at).toLocaleString("en-IN") : "Never"} {t.revoked_at ? "• Revoked" : ""}
                    </div>
                  ))}
                </div>

                <div style={{ background: "#FAF6F2", padding: "14px", borderRadius: "10px", border: "1px solid #EAE0D8" }}>
                  <h3 style={{ margin: "0 0 8px", fontSize: "0.95rem", color: "#3C1628" }}>Payment Recovery</h3>
                  {(() => {
                    const ord = selectedOrder.order;
                    const rec = selectedOrder.recovery;
                    const isPaid = ord.status === "paid";
                    const isEligible = !isPaid && ord.status !== "refunded" && ord.status !== "cancelled";
                    return (
                      <div style={{ display: "grid", gap: "5px", fontSize: "0.84rem" }}>
                        <div><strong>Payment Status:</strong> {ord.status}</div>
                        <div><strong>Failure Reason:</strong> {diag.latestFailureReason}</div>
                        <div><strong>Recovery Eligibility:</strong> {isPaid ? "Completed (Paid)" : rec?.email_sent_at ? "Already Sent" : isEligible ? "Eligible" : "Not Eligible"}</div>
                        <div><strong>Recovery Email Status:</strong> {rec?.recovery_status || "Not initiated"}</div>
                        <div><strong>Email Sent At:</strong> {rec?.email_sent_at ? new Date(rec.email_sent_at).toLocaleString("en-IN") : "Not sent"}</div>
                        <div><strong>Resend Message ID:</strong> <code>{rec?.resend_message_id || "None"}</code></div>
                        <div><strong>Recovery Link Expiry:</strong> {rec?.token_expires_at ? new Date(rec.token_expires_at).toLocaleString("en-IN") : "Not generated"}</div>
                        <div><strong>Recovery Attempts / Retries:</strong> {rec?.retry_count ?? 0}</div>
                        <div><strong>Completed After Recovery:</strong> {rec?.recovered_at ? `Yes (${new Date(rec.recovered_at).toLocaleString("en-IN")})` : isPaid && rec?.email_sent_at ? "Yes" : "No"}</div>
                        {rec?.last_error && (
                          <div style={{ color: "#9E2A2B" }}><strong>Last Error:</strong> {rec.last_error}</div>
                        )}
                        {isEligible && !rec?.email_sent_at && (
                          <div style={{ marginTop: "8px" }}>
                            <button
                              type="button"
                              disabled={recoveryBusy}
                              onClick={() => handleSendRecoveryEmail(ord.id)}
                              style={{ padding: "8px 14px", borderRadius: "8px", border: "none", background: "#B85D6F", color: "#fff", fontWeight: 600, cursor: recoveryBusy ? "wait" : "pointer" }}
                            >
                              {recoveryBusy ? "Sending..." : "Send Recovery Email"}
                            </button>
                          </div>
                        )}
                        {recoveryMsg && (
                          <div style={{ marginTop: "6px", fontWeight: 600, color: "#3C1628" }}>
                            {recoveryMsg}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
                );
              })()
            )}
          </div>
        </div>
      )}
    </SuperadminShell>
  );
}
