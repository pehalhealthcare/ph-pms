"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, FileText, RefreshCw, AlertCircle } from "lucide-react";
import { brdApi } from "../../lib/brd/api";
import type { BrdCreateInput } from "../../lib/brd/types";
import BrdForm from "./BrdForm";
import "./brd-detail.css";

export default function BrdEditForm({ brdId }: { brdId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [initialData, setInitialData] = useState<Partial<BrdCreateInput> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadBrd() {
      try {
        setLoading(true);
        const data = await brdApi.get(brdId);
        setInitialData({
          title: data.title || "",
          projectId: data.projectId || "",
          clientName: data.clientName || "",
          type: (data.type as any) || "Business Requirement Document",
          priority: data.priority || "Medium",
          confidentiality: (data.confidentiality as any) || "Internal",
          description: data.description || "",
          tags: data.tags || [],
          targetReleaseDate: data.targetReleaseDate || "",
          reviewDueDate: data.reviewDueDate || "",
        });
      } catch (err: any) {
        setError(err?.message || "Failed to load BRD details.");
      } finally {
        setLoading(false);
      }
    }
    void loadBrd();
  }, [brdId]);

  const handleSubmit = async (values: BrdCreateInput) => {
    try {
      setSubmitting(true);
      setError("");
      await brdApi.update(brdId, values as any);
      router.push(`/brd-requirements/brd-registry/${encodeURIComponent(brdId)}`);
    } catch (err: any) {
      setError(err?.message || "Failed to update BRD document.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: "60px 20px", textAlign: "center", color: "#64748b" }}>
        <RefreshCw size={26} className="animate-spin" style={{ margin: "0 auto 10px", color: "#3b82f6" }} />
        <div style={{ fontSize: "14px", fontWeight: 600 }}>Loading BRD document...</div>
      </div>
    );
  }

  return (
    <section className="brd-registry brd-dashboard">
      <div style={{ marginBottom: "16px" }}>
        <Link
          href={`/brd-requirements/brd-registry/${encodeURIComponent(brdId)}`}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            fontSize: "13px",
            color: "#64748b",
            textDecoration: "none",
            fontWeight: 500,
          }}
        >
          <ArrowLeft size={14} /> Back to BRD Details
        </Link>
      </div>

      <div className="brd-page-heading">
        <div className="brd-page-title">
          <span className="brd-page-title-icon">
            <FileText size={24} />
          </span>
          <div>
            <h1>Edit Business Requirement Document</h1>
            <p>Update baseline specifications, timelines, or scope details</p>
          </div>
        </div>
      </div>

      {error && (
        <div
          style={{
            marginBottom: "16px",
            padding: "12px 16px",
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#991b1b",
            borderRadius: "8px",
            fontSize: "13px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {initialData && (
        <div className="brd-card" style={{ padding: "24px" }}>
          <BrdForm
            initialValues={initialData}
            submitting={submitting}
            onSubmit={handleSubmit}
          />
        </div>
      )}
    </section>
  );
}
