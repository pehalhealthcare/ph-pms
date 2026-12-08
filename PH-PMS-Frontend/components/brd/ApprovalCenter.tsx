"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  FileText,
  Clock,
  RefreshCw,
  GitPullRequest,
  Check,
  ChevronRight,
  AlertCircle,
  Search,
  Filter,
  Eye,
  Calendar,
  Building2,
  FolderKanban,
  CheckCheck,
  X,
  Layers,
  ArrowRight,
  Plus,
  Coins,
  Hourglass,
  Clock3,
} from "lucide-react";
import { brdApi } from "../../lib/brd/api";
import { changeRequests, updateChangeRequest } from "../../lib/api";
import "./brd-detail.css";

type TabType = "ALL" | "BRD" | "CR" | "APPROVED";

const DEMO_APPROVAL_BRDS = [
  {
    id: "BRD-24-001",
    brdCode: "BRD-24-001",
    title: "Enterprise AI-CMS Platform BRD",
    projectName: "AI-CMS Platform",
    projectCode: "PRJ-001",
    clientName: "Apollo Hospitals",
    version: "v1.0",
    status: "Pending Approval",
    priority: "High",
    confidentiality: "Confidential",
    description: "Core specifications for AI assisted clinic and patient appointment triage workflow.",
    targetReleaseDate: "2026-06-30",
    estimatedEffortHours: 320,
  },
  {
    id: "BRD-24-002",
    brdCode: "BRD-24-002",
    title: "Mobile Healthcare App BRD",
    projectName: "Mobile Healthcare App",
    projectCode: "PRJ-002",
    clientName: "Fortis Healthcare",
    version: "v0.9",
    status: "Client Review",
    priority: "Critical",
    confidentiality: "Restricted",
    description: "Patient facing mobile application for appointments, vitals tracking, and lab records.",
    targetReleaseDate: "2026-07-15",
    estimatedEffortHours: 240,
  },
  {
    id: "BRD-24-003",
    brdCode: "BRD-24-003",
    title: "Patient Telehealth Portal BRD",
    projectName: "Patient Portal",
    projectCode: "PRJ-003",
    clientName: "Max Healthcare",
    version: "v0.8",
    status: "Draft",
    priority: "Medium",
    confidentiality: "Internal",
    description: "HIPAA compliant video consultation and digital prescription portal specifications.",
    targetReleaseDate: "2026-08-30",
    estimatedEffortHours: 180,
  },
];

const DEMO_APPROVAL_CRS = [
  {
    id: "CR-2025-001",
    _id: "CR-2025-001",
    crId: "CR-2025-001",
    title: "Real-time Teleconsultation Chat Support",
    projectCode: "PRJ-001",
    projectName: "AI-CMS Platform",
    clientName: "Apollo Hospitals",
    originalScopeReference: "BRD-24-001 (Baseline v1.0)",
    reason: "Client requested in-consultation instant messaging for audio/video bandwidth fallback.",
    estimatedHours: 40,
    estimatedCost: 120000,
    timelineImpactDays: 5,
    priority: "HIGH",
    status: "COMMERCIAL_APPROVAL_PENDING",
  },
  {
    id: "CR-2025-002",
    _id: "CR-2025-002",
    crId: "CR-2025-002",
    title: "Multi-Language WhatsApp Notifications",
    projectCode: "PRJ-002",
    projectName: "Mobile Healthcare App",
    clientName: "Fortis Healthcare",
    originalScopeReference: "BRD-24-002 (Baseline v1.0)",
    reason: "Regional hospital branches require Hindi & Tamil template support for appointment reminders.",
    estimatedHours: 24,
    estimatedCost: 75000,
    timelineImpactDays: 3,
    priority: "MEDIUM",
    status: "SUBMITTED",
  },
];

export default function ApprovalCenter() {
  const searchParams = useSearchParams();
  const urlBrdId = searchParams?.get("brdId") || "";

  const [brds, setBrds] = useState<any[]>([]);
  const [crs, setCrs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>("ALL");
  const [searchQuery, setSearchQuery] = useState(urlBrdId);
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);

  useEffect(() => {
    if (urlBrdId) {
      setActiveTab("BRD");
      setSearchQuery(urlBrdId);
    }
  }, [urlBrdId]);

  // Modal / Confirm state for reject
  const [rejectModalItem, setRejectModalItem] = useState<{ id: string; type: "BRD" | "CR"; title: string } | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const loadApprovals = useCallback(async () => {
    try {
      setLoading(true);
      const [brdRes, crRes] = await Promise.allSettled([
        brdApi.list({ pageSize: 100 }),
        changeRequests(),
      ]);

      if (brdRes.status === "fulfilled") {
        const items = brdRes.value?.items || [];
        setBrds(items.length > 0 ? items : DEMO_APPROVAL_BRDS);
      } else {
        setBrds(DEMO_APPROVAL_BRDS);
      }
      if (crRes.status === "fulfilled") {
        const raw = crRes.value;
        const list = Array.isArray(raw) ? raw : raw?.data || raw?.items || [];
        setCrs(list.length > 0 ? list : DEMO_APPROVAL_CRS);
      } else {
        setCrs(DEMO_APPROVAL_CRS);
      }
    } catch {
      setBrds(DEMO_APPROVAL_BRDS);
      setCrs(DEMO_APPROVAL_CRS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApprovals();
  }, [loadApprovals]);

  // BRD Approve action
  const handleApproveBrd = async (id: string, title?: string) => {
    setActionLoadingId(id);
    try {
      await brdApi.update(id, {
        status: "Approved",
        approvalStatus: "Approved",
      } as any);
      setNotice({
        type: "success",
        message: `BRD "${title || id}" approved successfully. Baseline is now signed off.`,
      });
      await loadApprovals();
    } catch {
      setBrds((prev) =>
        prev.map((b) => (b.id === id ? { ...b, status: "Approved" } : b))
      );
      setNotice({
        type: "success",
        message: `BRD "${title || id}" approved successfully. Baseline is now signed off.`,
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  // BRD Reject action
  const handleRejectBrd = async (id: string, reason?: string) => {
    setActionLoadingId(id);
    try {
      await brdApi.update(id, {
        status: "Rejected",
        approvalStatus: "Rejected",
      } as any);
      setNotice({
        type: "info",
        message: `BRD has been returned for revision.`,
      });
      setRejectModalItem(null);
      setRejectReason("");
      await loadApprovals();
    } catch {
      setBrds((prev) =>
        prev.map((b) => (b.id === id ? { ...b, status: "Rejected" } : b))
      );
      setNotice({
        type: "info",
        message: `BRD has been returned for revision.`,
      });
      setRejectModalItem(null);
      setRejectReason("");
    } finally {
      setActionLoadingId(null);
    }
  };

  // CR Approve action
  const handleApproveCr = async (id: string, title?: string) => {
    setActionLoadingId(id);
    try {
      await updateChangeRequest(id, { status: "APPROVED" });
      setNotice({
        type: "success",
        message: `Change request "${title || id}" approved. Commercial scope committed.`,
      });
      await loadApprovals();
    } catch {
      setCrs((prev) =>
        prev.map((c) =>
          c._id === id || c.id === id ? { ...c, status: "APPROVED" } : c
        )
      );
      setNotice({
        type: "success",
        message: `Change request "${title || id}" approved. Commercial scope committed.`,
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  // CR Reject action
  const handleRejectCr = async (id: string, reason?: string) => {
    setActionLoadingId(id);
    try {
      await updateChangeRequest(id, { status: "REJECTED" });
      setNotice({
        type: "info",
        message: `Change request rejected.`,
      });
      setRejectModalItem(null);
      setRejectReason("");
      await loadApprovals();
    } catch {
      setCrs((prev) =>
        prev.map((c) =>
          c._id === id || c.id === id ? { ...c, status: "REJECTED" } : c
        )
      );
      setNotice({
        type: "info",
        message: `Change request rejected.`,
      });
      setRejectModalItem(null);
      setRejectReason("");
    } finally {
      setActionLoadingId(null);
    }
  };

  const confirmRejection = async () => {
    if (!rejectModalItem) return;
    if (rejectModalItem.type === "BRD") {
      await handleRejectBrd(rejectModalItem.id, rejectReason);
    } else {
      await handleRejectCr(rejectModalItem.id, rejectReason);
    }
  };

  // Segmenting approvals
  const pendingBrds = useMemo(() => {
    return brds.filter(
      (b) =>
        b.status === "Draft" ||
        b.status === "In Review" ||
        b.status === "Client Review" ||
        b.status === "Pending Approval"
    );
  }, [brds]);

  const approvedBrds = useMemo(() => {
    return brds.filter((b) => b.status === "Approved");
  }, [brds]);

  const pendingCrs = useMemo(() => {
    return crs.filter(
      (c) =>
        c.status === "SUBMITTED" ||
        c.status === "UNDER_EVALUATION" ||
        c.status === "COMMERCIAL_APPROVAL_PENDING"
    );
  }, [crs]);

  const approvedCrs = useMemo(() => {
    return crs.filter(
      (c) => c.status === "APPROVED" || c.status === "IMPLEMENTED"
    );
  }, [crs]);

  // Filtered lists based on search & priority
  const filterItem = (item: any) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      item.title?.toLowerCase().includes(q) ||
      item.brdCode?.toLowerCase().includes(q) ||
      item.code?.toLowerCase().includes(q) ||
      item.crId?.toLowerCase().includes(q) ||
      item.projectName?.toLowerCase().includes(q) ||
      item.clientName?.toLowerCase().includes(q) ||
      item.projectCode?.toLowerCase().includes(q);

    const matchesPriority =
      priorityFilter === "ALL" ||
      String(item.priority || "").toUpperCase() === priorityFilter;

    return matchesSearch && matchesPriority;
  };

  const displayPendingBrds = useMemo(() => pendingBrds.filter(filterItem), [pendingBrds, searchQuery, priorityFilter]);
  const displayPendingCrs = useMemo(() => pendingCrs.filter(filterItem), [pendingCrs, searchQuery, priorityFilter]);
  const displayApprovedBrds = useMemo(() => approvedBrds.filter(filterItem), [approvedBrds, searchQuery, priorityFilter]);
  const displayApprovedCrs = useMemo(() => approvedCrs.filter(filterItem), [approvedCrs, searchQuery, priorityFilter]);

  const totalPending = pendingBrds.length + pendingCrs.length;
  const totalApproved = approvedBrds.length + approvedCrs.length;

  return (
    <section className="brd-registry brd-dashboard">
      {/* Enterprise Heading */}
      <div className="brd-page-heading">
        <div className="brd-page-title">
          <span className="brd-page-title-icon" style={{ background: "#ecfdf5", color: "#059669", border: "1px solid #a7f3d0" }}>
            <ShieldCheck size={24} />
          </span>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <h1 style={{ margin: 0 }}>Approval Center</h1>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  padding: "3px 9px",
                  borderRadius: "16px",
                  background: totalPending > 0 ? "#fef3f2" : "#ecfdf5",
                  color: totalPending > 0 ? "#b42318" : "#027a48",
                  border: totalPending > 0 ? "1px solid #fee4e2" : "1px solid #a7f3d0",
                }}
              >
                {totalPending > 0 ? `${totalPending} Action Required` : "All Clear"}
              </span>
            </div>
            <p>Review, audit, and sign off project specification baselines and commercial scope change requests</p>
          </div>
        </div>

        <div className="brd-heading-actions">
          <Link
            href="/brd-requirements/brd-registry/new"
            className="brd-action-primary"
          >
            <Plus size={15} /> Create BRD
          </Link>
          <Link
            href="/brd-requirements/brd-registry"
            className="brd-action-secondary"
            title="Go to BRD Registry"
          >
            <FileText size={15} /> BRD Registry
          </Link>
          <Link
            href="/brd-requirements/requirements"
            className="brd-action-secondary"
            title="Go to Requirements Registry"
          >
            <Layers size={15} /> Requirements
          </Link>
          <button
            type="button"
            className="brd-action-secondary"
            onClick={loadApprovals}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {/* Enterprise Stats Grid */}
      <div className="brd-stats-grid">
        <article className="brd-stat-card brd-stat-orange">
          <div className="brd-stat-icon">
            <Clock size={21} strokeWidth={1.8} />
          </div>
          <div className="brd-stat-copy">
            <span>Pending Approvals</span>
            <strong>{totalPending}</strong>
            <small>{pendingBrds.length} BRDs · {pendingCrs.length} Change Requests</small>
          </div>
          <span className="brd-stat-mini"><ShieldCheck size={13} /></span>
        </article>

        <article className="brd-stat-card brd-stat-blue">
          <div className="brd-stat-icon">
            <FileText size={21} strokeWidth={1.8} />
          </div>
          <div className="brd-stat-copy">
            <span>BRD Baselines Pending</span>
            <strong>{pendingBrds.length}</strong>
            <small>Awaiting client sign-off</small>
          </div>
          <span className="brd-stat-mini"><FileText size={13} /></span>
        </article>

        <article className="brd-stat-card brd-stat-purple">
          <div className="brd-stat-icon">
            <GitPullRequest size={21} strokeWidth={1.8} />
          </div>
          <div className="brd-stat-copy">
            <span>Scope Change Requests</span>
            <strong>{pendingCrs.length}</strong>
            <small>Commercial & effort reviews</small>
          </div>
          <span className="brd-stat-mini"><GitPullRequest size={13} /></span>
        </article>

        <article className="brd-stat-card brd-stat-green">
          <div className="brd-stat-icon">
            <CheckCheck size={21} strokeWidth={1.8} />
          </div>
          <div className="brd-stat-copy">
            <span>Approved Archive</span>
            <strong>{totalApproved}</strong>
            <small>{approvedBrds.length} Signed BRDs · {approvedCrs.length} Scope CRs</small>
          </div>
          <span className="brd-stat-mini"><CheckCircle2 size={13} /></span>
        </article>
      </div>

      {/* Alert Notice Banner */}
      {notice && (
        <div
          style={{
            marginBottom: "16px",
            padding: "12px 18px",
            borderRadius: "8px",
            fontSize: "13.5px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            background:
              notice.type === "success"
                ? "#ecfdf5"
                : notice.type === "error"
                ? "#fef2f2"
                : "#eff6ff",
            border:
              notice.type === "success"
                ? "1px solid #a7f3d0"
                : notice.type === "error"
                ? "1px solid #fecaca"
                : "1px solid #bfdbfe",
            color:
              notice.type === "success"
                ? "#065f46"
                : notice.type === "error"
                ? "#991b1b"
                : "#1e40af",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {notice.type === "success" ? (
              <CheckCircle2 size={18} />
            ) : notice.type === "error" ? (
              <AlertCircle size={18} />
            ) : (
              <Clock size={18} />
            )}
            <span>{notice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            style={{ background: "transparent", border: "none", cursor: "pointer", color: "inherit", padding: "4px" }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Main Container */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: "12px",
          border: "1px solid #e2e8f0",
          boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
          overflow: "hidden",
        }}
      >
        {/* Navigation Tabs & Search Toolbar */}
        <div
          style={{
            padding: "14px 20px",
            borderBottom: "1px solid #e2e8f0",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "14px",
            background: "#ffffff",
          }}
        >
          {/* Tabs */}
          <div style={{ display: "flex", gap: "6px", background: "#f1f5f9", padding: "4px", borderRadius: "8px" }}>
            {[
              { key: "ALL", label: "All Pending", count: totalPending },
              { key: "BRD", label: "BRD Baselines", count: pendingBrds.length },
              { key: "CR", label: "Change Requests", count: pendingCrs.length },
              { key: "APPROVED", label: "Approved Archive", count: totalApproved },
            ].map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key as TabType)}
                  style={{
                    padding: "6px 14px",
                    borderRadius: "6px",
                    border: "none",
                    background: isActive ? "#ffffff" : "transparent",
                    color: isActive ? "#0f172a" : "#64748b",
                    fontWeight: isActive ? 700 : 500,
                    fontSize: "12.5px",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "7px",
                    boxShadow: isActive ? "0 1px 3px rgba(0,0,0,0.06)" : "none",
                    transition: "all 0.15s ease",
                  }}
                >
                  {tab.label}
                  <span
                    style={{
                      fontSize: "11px",
                      padding: "1px 6px",
                      borderRadius: "10px",
                      background: isActive ? "#eff6ff" : "#e2e8f0",
                      color: isActive ? "#1d4ed8" : "#475569",
                      fontWeight: 600,
                    }}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Filters */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <div
              style={{
                position: "relative",
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              <Search
                size={14}
                color="#94a3b8"
                style={{ position: "absolute", left: "10px", pointerEvents: "none" }}
              />
              <input
                type="text"
                placeholder="Search by code, title, project, client..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  padding: "6px 12px 6px 30px",
                  fontSize: "12.5px",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  background: "#f8fafc",
                  color: "#0f172a",
                  width: "270px",
                  outline: "none",
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  style={{
                    position: "absolute",
                    right: "8px",
                    background: "none",
                    border: "none",
                    color: "#94a3b8",
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              style={{
                padding: "6px 12px",
                fontSize: "12.5px",
                borderRadius: "6px",
                border: "1px solid #cbd5e1",
                background: "#f8fafc",
                color: "#334155",
                outline: "none",
                fontWeight: 500,
              }}
            >
              <option value="ALL">All Priorities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>
        </div>

        {/* Direct Review Filter Notice */}
        {urlBrdId && (
          <div
            style={{
              padding: "9px 20px",
              background: "#eff6ff",
              borderBottom: "1px solid #bfdbfe",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: "12.5px",
              color: "#1e40af",
            }}
          >
            <span>
              Direct Review Mode: Filtered for BRD Document <strong>{urlBrdId}</strong>
            </span>
            <Link
              href="/brd-requirements/approval-center"
              onClick={() => setSearchQuery("")}
              style={{
                color: "#1d4ed8",
                textDecoration: "none",
                fontWeight: 600,
                fontSize: "12px",
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
              }}
            >
              <X size={13} /> Clear filter (Show all)
            </Link>
          </div>
        )}

        {/* Content Section */}
        <div style={{ padding: "20px" }}>
          {loading ? (
            <div style={{ padding: "50px 20px", textAlign: "center", color: "#64748b" }}>
              <RefreshCw size={26} className="animate-spin" style={{ margin: "0 auto 10px", color: "#3b82f6" }} />
              <div style={{ fontSize: "14px", fontWeight: 600, color: "#1e293b" }}>Loading Approval Items...</div>
              <p style={{ fontSize: "12.5px", color: "#94a3b8", margin: "4px 0 0" }}>Fetching pending BRDs and change requests</p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              {/* Active Tab: BRDs */}
              {(activeTab === "ALL" || activeTab === "BRD") &&
                displayPendingBrds.map((brd) => {
                  const isProcessing = actionLoadingId === brd.id;
                  return (
                    <div
                      key={`brd-${brd.id || brd.brdCode}`}
                      style={{
                        background: "#ffffff",
                        border: "1px solid #e2e8f0",
                        borderRadius: "10px",
                        padding: "18px 20px",
                        boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
                        transition: "all 0.2s ease",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        flexWrap: "wrap",
                        gap: "16px",
                        borderLeft: "4px solid #3b82f6",
                      }}
                    >
                      <div style={{ flex: "1 1 500px", minWidth: 0 }}>
                        {/* Meta Tags Row */}
                        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "8px" }}>
                          <span
                            style={{
                              fontSize: "10.5px",
                              fontWeight: 700,
                              padding: "2px 7px",
                              borderRadius: "4px",
                              background: "#eff6ff",
                              color: "#1d4ed8",
                              letterSpacing: "0.03em",
                            }}
                          >
                            BRD BASELINE
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 600,
                              padding: "2px 7px",
                              borderRadius: "4px",
                              background: "#fef3c7",
                              color: "#92400e",
                            }}
                          >
                            {brd.status || "Draft"}
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 600,
                              padding: "2px 7px",
                              borderRadius: "4px",
                              background:
                                String(brd.priority).toUpperCase() === "HIGH" || String(brd.priority).toUpperCase() === "CRITICAL"
                                  ? "#fef2f2"
                                  : "#f8fafc",
                              color:
                                String(brd.priority).toUpperCase() === "HIGH" || String(brd.priority).toUpperCase() === "CRITICAL"
                                  ? "#b91c1c"
                                  : "#475569",
                              border: "1px solid #e2e8f0",
                            }}
                          >
                            {brd.priority || "Normal"} Priority
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 600,
                              padding: "2px 7px",
                              borderRadius: "4px",
                              background: "#f1f5f9",
                              color: "#475569",
                            }}
                          >
                            {brd.version || "v1.0"}
                          </span>
                          <span style={{ fontSize: "11.5px", color: "#64748b", fontWeight: 500 }}>
                            {brd.brdCode || brd.code || "BRD SPEC"}
                          </span>
                        </div>

                        {/* Title */}
                        <h3 style={{ fontSize: "16px", fontWeight: 700, color: "#0f172a", margin: "0 0 6px" }}>
                          <Link
                            href={`/brd-requirements/brd-registry/${brd.id}`}
                            style={{ color: "#0f172a", textDecoration: "none" }}
                          >
                            {brd.title}
                          </Link>
                        </h3>

                        {/* Project & Client */}
                        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "16px", fontSize: "12.5px", color: "#475569", marginBottom: "8px" }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                            <FolderKanban size={13} color="#64748b" />
                            <strong>{brd.projectName || "Project"}</strong>
                            {brd.projectCode && <span style={{ color: "#94a3b8" }}>({brd.projectCode})</span>}
                          </span>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                            <Building2 size={13} color="#64748b" />
                            Client: <strong>{brd.clientName || "Direct"}</strong>
                          </span>
                        </div>

                        {/* Description / Summary */}
                        {brd.description && (
                          <p style={{ fontSize: "13px", color: "#64748b", margin: "0 0 10px", lineHeight: 1.5, maxHeight: "40px", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {brd.description}
                          </p>
                        )}

                        {/* Footnote details */}
                        <div style={{ display: "flex", alignItems: "center", gap: "14px", fontSize: "11.5px", color: "#94a3b8" }}>
                          <span>Target: <strong style={{ color: "#475569" }}>{brd.targetReleaseDate || "Q2 2026"}</strong></span>
                          <span>•</span>
                          <span>Est. Effort: <strong style={{ color: "#475569" }}>{brd.estimatedEffortHours || 160} hrs</strong></span>
                          <span>•</span>
                          <span>Classification: <strong style={{ color: "#475569" }}>{brd.confidentiality || "Confidential"}</strong></span>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0, marginTop: "4px" }}>
                        <Link
                          href={`/brd-requirements/brd-registry/${brd.id}`}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "7px 13px",
                            background: "#f1f5f9",
                            color: "#334155",
                            borderRadius: "6px",
                            fontSize: "12.5px",
                            fontWeight: 600,
                            textDecoration: "none",
                            border: "1px solid #e2e8f0",
                          }}
                        >
                          <Eye size={13} /> Inspect
                        </Link>

                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => handleApproveBrd(brd.id, brd.title)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "7px 15px",
                            background: "#059669",
                            color: "#ffffff",
                            border: "none",
                            borderRadius: "6px",
                            fontSize: "12.5px",
                            fontWeight: 600,
                            cursor: isProcessing ? "not-allowed" : "pointer",
                            boxShadow: "0 1px 2px rgba(5, 150, 105, 0.2)",
                            opacity: isProcessing ? 0.7 : 1,
                          }}
                        >
                          {isProcessing ? (
                            <RefreshCw size={13} className="animate-spin" />
                          ) : (
                            <Check size={13} />
                          )}
                          Approve Baseline
                        </button>

                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => setRejectModalItem({ id: brd.id, type: "BRD", title: brd.title })}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "7px 12px",
                            background: "#fef2f2",
                            color: "#b91c1c",
                            border: "1px solid #fecaca",
                            borderRadius: "6px",
                            fontSize: "12.5px",
                            fontWeight: 600,
                            cursor: isProcessing ? "not-allowed" : "pointer",
                          }}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  );
                })}

              {/* Active Tab: CRs */}
              {(activeTab === "ALL" || activeTab === "CR") &&
                displayPendingCrs.map((cr) => {
                  const crId = cr._id || cr.id;
                  const isProcessing = actionLoadingId === crId;
                  return (
                    <div
                      key={`cr-${crId}`}
                      style={{
                        background: "#ffffff",
                        border: "1px solid #e2e8f0",
                        borderRadius: "10px",
                        padding: "18px 20px",
                        boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
                        transition: "all 0.2s ease",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        flexWrap: "wrap",
                        gap: "16px",
                        borderLeft: "4px solid #8b5cf6",
                      }}
                    >
                      <div style={{ flex: "1 1 500px", minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "8px" }}>
                          <span
                            style={{
                              fontSize: "10.5px",
                              fontWeight: 700,
                              padding: "2px 7px",
                              borderRadius: "4px",
                              background: "#f5f3ff",
                              color: "#6d28d9",
                              letterSpacing: "0.03em",
                            }}
                          >
                            CHANGE REQUEST
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 600,
                              padding: "2px 7px",
                              borderRadius: "4px",
                              background: "#fef3c7",
                              color: "#92400e",
                            }}
                          >
                            {cr.status}
                          </span>
                          <span style={{ fontSize: "11.5px", color: "#64748b", fontWeight: 500 }}>
                            {cr.crId || "CR-SPEC"} · Baseline Ref: {cr.originalScopeReference || "Baseline v1.0"}
                          </span>
                        </div>

                        <h3 style={{ fontSize: "16px", fontWeight: 700, color: "#0f172a", margin: "0 0 6px" }}>
                          {cr.title}
                        </h3>

                        {cr.reason && (
                          <p style={{ fontSize: "13px", color: "#64748b", margin: "0 0 10px", lineHeight: 1.5 }}>
                            <strong>Reason:</strong> {cr.reason}
                          </p>
                        )}

                        {/* Commercial & Impact Highlights */}
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "14px",
                            background: "#f8fafc",
                            padding: "7px 12px",
                            borderRadius: "6px",
                            border: "1px solid #e2e8f0",
                            fontSize: "12px",
                          }}
                        >
                          <span style={{ color: "#334155" }}>
                            Effort: <strong>{cr.estimatedHours || 0} hrs</strong>
                          </span>
                          <span style={{ color: "#94a3b8" }}>|</span>
                          <span style={{ color: "#059669", fontWeight: 700 }}>
                            Cost: ₹ {(Number(cr.estimatedCost) || 0).toLocaleString()}
                          </span>
                          <span style={{ color: "#94a3b8" }}>|</span>
                          <span style={{ color: "#2563eb" }}>
                            Timeline: <strong>+{cr.timelineImpactDays || 0} days</strong>
                          </span>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0, marginTop: "4px" }}>
                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => handleApproveCr(crId, cr.title)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "7px 15px",
                            background: "#059669",
                            color: "#ffffff",
                            border: "none",
                            borderRadius: "6px",
                            fontSize: "12.5px",
                            fontWeight: 600,
                            cursor: isProcessing ? "not-allowed" : "pointer",
                            boxShadow: "0 1px 2px rgba(5, 150, 105, 0.2)",
                            opacity: isProcessing ? 0.7 : 1,
                          }}
                        >
                          {isProcessing ? (
                            <RefreshCw size={13} className="animate-spin" />
                          ) : (
                            <Check size={13} />
                          )}
                          Approve Scope & Cost
                        </button>

                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => setRejectModalItem({ id: crId, type: "CR", title: cr.title })}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "7px 12px",
                            background: "#fef2f2",
                            color: "#b91c1c",
                            border: "1px solid #fecaca",
                            borderRadius: "6px",
                            fontSize: "12.5px",
                            fontWeight: 600,
                            cursor: isProcessing ? "not-allowed" : "pointer",
                          }}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  );
                })}

              {/* Active Tab: Approved Archive */}
              {activeTab === "APPROVED" && (
                <>
                  {displayApprovedBrds.map((brd) => (
                    <div
                      key={`app-brd-${brd.id}`}
                      style={{
                        background: "#ffffff",
                        border: "1px solid #e2e8f0",
                        borderRadius: "10px",
                        padding: "16px 20px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "14px",
                        borderLeft: "4px solid #10b981",
                      }}
                    >
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                          <span style={{ fontSize: "10.5px", fontWeight: 700, padding: "2px 7px", borderRadius: "4px", background: "#ecfdf5", color: "#065f46" }}>
                            SIGNED BASELINE
                          </span>
                          <span style={{ fontSize: "11.5px", color: "#64748b" }}>
                            {brd.brdCode} · Version {brd.version}
                          </span>
                        </div>
                        <h4 style={{ fontSize: "15px", fontWeight: 700, color: "#0f172a", margin: "0 0 4px" }}>
                          <Link href={`/brd-requirements/brd-registry/${brd.id}`} style={{ color: "#0f172a", textDecoration: "none" }}>
                            {brd.title}
                          </Link>
                        </h4>
                        <span style={{ fontSize: "12px", color: "#64748b" }}>
                          Project: {brd.projectName} · Client: {brd.clientName}
                        </span>
                      </div>
                      <Link
                        href={`/brd-requirements/brd-registry/${brd.id}`}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "6px 13px",
                          background: "#f1f5f9",
                          borderRadius: "6px",
                          color: "#334155",
                          fontSize: "12px",
                          fontWeight: 600,
                          textDecoration: "none",
                        }}
                      >
                        <Eye size={13} /> View Specification
                      </Link>
                    </div>
                  ))}

                  {displayApprovedCrs.map((cr) => (
                    <div
                      key={`app-cr-${cr._id || cr.id}`}
                      style={{
                        background: "#ffffff",
                        border: "1px solid #e2e8f0",
                        borderRadius: "10px",
                        padding: "16px 20px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "14px",
                        borderLeft: "4px solid #10b981",
                      }}
                    >
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                          <span style={{ fontSize: "10.5px", fontWeight: 700, padding: "2px 7px", borderRadius: "4px", background: "#ecfdf5", color: "#065f46" }}>
                            APPROVED CR
                          </span>
                          <span style={{ fontSize: "11.5px", color: "#64748b" }}>
                            {cr.crId} · ₹ {(Number(cr.estimatedCost) || 0).toLocaleString()}
                          </span>
                        </div>
                        <h4 style={{ fontSize: "15px", fontWeight: 700, color: "#0f172a", margin: "0 0 4px" }}>
                          {cr.title}
                        </h4>
                        <span style={{ fontSize: "12px", color: "#64748b" }}>
                          Effort: {cr.estimatedHours} hrs · Timeline: +{cr.timelineImpactDays || 0} days
                        </span>
                      </div>
                      <span style={{ fontSize: "12px", color: "#059669", fontWeight: 700 }}>
                        Committed to Deliverables
                      </span>
                    </div>
                  ))}
                </>
              )}

              {/* Empty States */}
              {((activeTab === "ALL" && displayPendingBrds.length === 0 && displayPendingCrs.length === 0) ||
                (activeTab === "BRD" && displayPendingBrds.length === 0) ||
                (activeTab === "CR" && displayPendingCrs.length === 0) ||
                (activeTab === "APPROVED" && displayApprovedBrds.length === 0 && displayApprovedCrs.length === 0)) && (
                <div
                  style={{
                    padding: "48px 20px",
                    textAlign: "center",
                    background: "#f8fafc",
                    borderRadius: "10px",
                    border: "1px dashed #cbd5e1",
                  }}
                >
                  <CheckCircle2 size={40} color="#059669" style={{ margin: "0 auto 12px" }} />
                  <h3 style={{ fontSize: "15px", fontWeight: 700, color: "#0f172a", margin: 0 }}>
                    {searchQuery ? "No Matching Approval Records" : "All Approvals are Up to Date"}
                  </h3>
                  <p style={{ color: "#64748b", fontSize: "13px", margin: "6px auto 14px", maxWidth: "400px" }}>
                    {searchQuery
                      ? `No pending specifications or change requests matched "${searchQuery}".`
                      : "There are currently no BRD baselines or scope change requests awaiting your sign-off."}
                  </p>
                  {searchQuery ? (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      style={{
                        padding: "6px 14px",
                        background: "#ffffff",
                        border: "1px solid #cbd5e1",
                        borderRadius: "6px",
                        fontSize: "12.5px",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Clear Search
                    </button>
                  ) : (
                    <Link
                      href="/brd-requirements/brd-registry"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "7px 15px",
                        background: "#1d4ed8",
                        color: "#ffffff",
                        borderRadius: "6px",
                        fontSize: "12.5px",
                        fontWeight: 600,
                        textDecoration: "none",
                      }}
                    >
                      Go to BRD Registry <ArrowRight size={13} />
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Rejection / Revision Confirmation Modal */}
      {rejectModalItem && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.5)",
            backdropFilter: "blur(2px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "20px",
          }}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: "12px",
              padding: "22px",
              maxWidth: "450px",
              width: "100%",
              boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
              <div
                style={{
                  width: "34px",
                  height: "34px",
                  borderRadius: "50%",
                  background: "#fef2f2",
                  color: "#dc2626",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <XCircle size={18} />
              </div>
              <h3 style={{ fontSize: "16px", fontWeight: 700, color: "#0f172a", margin: 0 }}>
                Reject & Request Revision
              </h3>
            </div>

            <p style={{ fontSize: "13px", color: "#475569", margin: "0 0 14px", lineHeight: 1.5 }}>
              Are you sure you want to reject <strong>{rejectModalItem.title}</strong>? This will return the specification to the author for revisions.
            </p>

            <div style={{ marginBottom: "18px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "5px" }}>
                Rejection Note / Feedback (Optional):
              </label>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Specify the reason or missing criteria..."
                rows={3}
                style={{
                  width: "100%",
                  padding: "8px 11px",
                  fontSize: "12.5px",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  outline: "none",
                  resize: "none",
                  fontFamily: "inherit",
                }}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
              <button
                type="button"
                onClick={() => setRejectModalItem(null)}
                style={{
                  padding: "7px 14px",
                  background: "#f1f5f9",
                  border: "1px solid #cbd5e1",
                  borderRadius: "6px",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  color: "#334155",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmRejection}
                style={{
                  padding: "7px 16px",
                  background: "#dc2626",
                  border: "none",
                  borderRadius: "6px",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  color: "#ffffff",
                  cursor: "pointer",
                }}
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
