"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import SuperadminShell from "@/components/SuperadminShell";
import SuperadminProductEditor from "@/components/SuperadminProductEditor";

export default function NewSuperadminProductPage() {
  return (
    <SuperadminShell
      title="Create Digital Product"
      subtitle="Set up a new consumer digital guide, toolkit, or educational programme."
      actions={
        <Link
          href="/superadmin/products"
          style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "8px 14px", borderRadius: "9px", border: "1px solid #D8C7BE", color: "#3C1628", textDecoration: "none", fontWeight: 600, fontSize: "0.88rem" }}
        >
          <ArrowLeft size={15} /> All Products
        </Link>
      }
    >
      <SuperadminProductEditor />
    </SuperadminShell>
  );
}
