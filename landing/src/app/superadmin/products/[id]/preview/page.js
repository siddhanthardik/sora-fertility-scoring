import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireSuperadmin } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { formatPriceMinorUnits, PRODUCT_TYPE_LABELS } from "@/lib/commerce/format";
import { resolveUiStatus } from "@/lib/commerce/admin";

export const dynamic = "force-dynamic";

export default async function SuperadminProductPreviewPage({ params }) {
  try {
    await requireSuperadmin();
  } catch {
    redirect("/superadmin/login");
  }

  const { id } = await params;
  if (!supabaseAdmin) notFound();

  const { data: product } = await supabaseAdmin
    .from("consumer_products")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!product) notFound();

  const meta = product.metadata && typeof product.metadata === "object" ? product.metadata : {};
  const uiStatus = resolveUiStatus(product);
  const receiveList = Array.isArray(product.what_you_receive) ? product.what_you_receive : [];
  const benefitsList = Array.isArray(meta.benefits) ? meta.benefits : [];

  return (
    <div style={{ minHeight: "100vh", background: "#FAF6F2", padding: "28px 20px", fontFamily: "system-ui, -apple-system, sans-serif", color: "#2C1D23" }}>
      <div style={{ maxWidth: "1040px", margin: "0 auto" }}>
        <div style={{ background: "#3C1628", color: "#FAF6F2", padding: "12px 18px", borderRadius: "12px", marginBottom: "22px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <span>
            <strong>Superadmin Preview</strong> — Status: <code>{uiStatus.toUpperCase()}</code>{" "}
            {uiStatus !== "published" && "(Not visible or purchasable on public storefront)"}
          </span>
          <Link href={`/superadmin/products/${product.id}/edit`} style={{ color: "#F5E4D7", textDecoration: "none", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "6px" }}>
            <ArrowLeft size={15} /> Return to Editor
          </Link>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.2fr)", gap: "28px", background: "#fff", border: "1px solid #E5D7CE", borderRadius: "18px", padding: "28px" }}>
          <div>
            <Image
              src={product.cover_image_url || "/hero-fertility.jpg"}
              alt={product.title}
              width={560}
              height={400}
              style={{ width: "100%", height: "auto", borderRadius: "14px", objectFit: "cover" }}
            />
          </div>
          <div>
            <div style={{ display: "flex", gap: "8px", marginBottom: "10px", fontSize: "0.8rem" }}>
              <span style={{ background: "#F5E4D7", color: "#3C1628", padding: "4px 10px", borderRadius: "999px", fontWeight: 600 }}>{product.category}</span>
              <span style={{ background: "#FAF6F2", border: "1px solid #DFD2C8", padding: "4px 10px", borderRadius: "999px" }}>
                {PRODUCT_TYPE_LABELS[product.product_type] || "Digital Guide"}
              </span>
            </div>
            <h1 style={{ margin: "0 0 6px", color: "#3C1628", fontSize: "1.8rem" }}>{product.title}</h1>
            {meta.subtitle && <p style={{ margin: "0 0 12px", color: "#6E5D63", fontSize: "1rem" }}>{meta.subtitle}</p>}
            <div style={{ display: "flex", alignItems: "baseline", gap: "10px", marginBottom: "16px" }}>
              <span style={{ fontSize: "1.5rem", fontWeight: 700, color: "#3C1628" }}>
                {formatPriceMinorUnits(product.price_paise, product.currency)}
              </span>
              {Number.isInteger(meta.compare_at_paise) && meta.compare_at_paise > product.price_paise && (
                <span style={{ textDecoration: "line-through", color: "#8B7D82" }}>
                  {formatPriceMinorUnits(meta.compare_at_paise, product.currency)}
                </span>
              )}
            </div>
            <p style={{ lineHeight: 1.6, color: "#3F3035", whiteSpace: "pre-line" }}>{product.description}</p>

            {receiveList.length > 0 && (
              <>
                <h2 style={{ fontSize: "1rem", color: "#3C1628", marginTop: "18px" }}>What you will receive</h2>
                <ul>{receiveList.map((item, idx) => <li key={idx}>{item}</li>)}</ul>
              </>
            )}

            {benefitsList.length > 0 && (
              <>
                <h2 style={{ fontSize: "1rem", color: "#3C1628", marginTop: "18px" }}>Key benefits</h2>
                <ul>{benefitsList.map((item, idx) => <li key={idx}>{item}</li>)}</ul>
              </>
            )}

            {meta.preview_content && (
              <div style={{ marginTop: "18px", padding: "14px", background: "#FAF6F2", borderRadius: "10px", border: "1px solid #EAE0D8" }}>
                <strong style={{ display: "block", marginBottom: "6px", color: "#3C1628" }}>Inside Preview</strong>
                <p style={{ margin: 0, whiteSpace: "pre-line", fontSize: "0.9rem" }}>{meta.preview_content}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
