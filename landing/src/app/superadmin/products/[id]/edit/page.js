"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperadminShell from "@/components/SuperadminShell";
import SuperadminProductEditor from "@/components/SuperadminProductEditor";

export default function EditSuperadminProductPage() {
  const params = useParams();
  const id = params?.id;
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id) return;
      const res = await fetch(`/api/superadmin/commerce/products/${id}`);
      const data = await res.json().catch(() => ({}));
      if (!active) return;
      if (!res.ok || !data.success) {
        setError(data.message || "Unable to load product.");
      } else {
        setProduct(data.product);
      }
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <SuperadminShell
      title={product ? `Edit: ${product.title}` : "Edit Digital Product"}
      subtitle="Update pricing, metadata, cover image, downloadable file, and publication status."
      actions={
        <Link
          href="/superadmin/products"
          style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "8px 14px", borderRadius: "9px", border: "1px solid #D8C7BE", color: "#3C1628", textDecoration: "none", fontWeight: 600, fontSize: "0.88rem" }}
        >
          <ArrowLeft size={15} /> All Products
        </Link>
      }
    >
      {loading ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "40px", textAlign: "center" }}>
          Loading product editor...
        </div>
      ) : error ? (
        <div style={{ background: "#FCE8E6", color: "#9E2A2B", padding: "16px", borderRadius: "10px" }}>
          {error}
        </div>
      ) : (
        <SuperadminProductEditor initialProduct={product} />
      )}
    </SuperadminShell>
  );
}
