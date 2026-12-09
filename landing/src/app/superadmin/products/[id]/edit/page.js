"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SuperadminShell from "@/components/SuperadminShell";
import SuperadminProductEditor from "@/components/SuperadminProductEditor";

function EditProductContent({ id, onLoadedTitle }) {
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id) return;
      try {
        const res = await fetch(`/api/superadmin/commerce/products/${id}`, {
          credentials: "include",
          cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (res.status === 401) {
          setSessionExpired(true);
          setError("Your Superadmin session has expired. Please sign in again to edit this product.");
        } else if (res.status === 403) {
          setError(data.message || "Access denied (403): insufficient permissions.");
        } else if (!res.ok || !data.success) {
          setError(data.message || "Unable to load product.");
        } else {
          setProduct(data.product);
          if (data.product?.title) onLoadedTitle?.(data.product.title);
        }
      } catch {
        if (active) setError("Network error while loading product.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, onLoadedTitle]);

  if (loading) {
    return (
      <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "40px", textAlign: "center" }}>
        Loading product editor...
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ background: "#FCE8E6", color: "#9E2A2B", padding: "16px", borderRadius: "10px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
        <span>{error}</span>
        {sessionExpired && (
          <Link
            href={`/superadmin/login?next=${encodeURIComponent(`/superadmin/products/${id}/edit`)}`}
            style={{ padding: "6px 12px", borderRadius: "8px", background: "#9E2A2B", color: "#fff", textDecoration: "none", fontWeight: 600, fontSize: "0.84rem" }}
          >
            Sign In Again
          </Link>
        )}
      </div>
    );
  }

  return <SuperadminProductEditor initialProduct={product} />;
}

export default function EditSuperadminProductPage() {
  const params = useParams();
  const id = params?.id;
  const [title, setTitle] = useState("");

  return (
    <SuperadminShell
      title={title ? `Edit: ${title}` : "Edit Digital Product"}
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
      <EditProductContent id={id} onLoadedTitle={setTitle} />
    </SuperadminShell>
  );
}
