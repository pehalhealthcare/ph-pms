"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BriefcaseBusiness,
  Plus,
  Search,
  Users,
  ShieldCheck,
  ChevronRight,
  TrendingUp,
  Download,
  Building2,
  CheckCircle2,
} from "lucide-react";
import "./departments.css";

type Designation = {
  id: string;
  code: string;
  title: string;
  department: string;
  level: string;
  band: string;
  reportsTo: string;
  headcount: number;
  status: "Active" | "Archived";
};

const DESIGNATIONS: Designation[] = [
  { id: "1", code: "DSG-001", title: "Managing Director", department: "Executive", level: "L10", band: "Executive Tier", reportsTo: "Board of Directors", headcount: 1, status: "Active" },
  { id: "2", code: "DSG-002", title: "Chief Technology Officer (CxO)", department: "Technology", level: "L9", band: "Executive Tier", reportsTo: "Managing Director", headcount: 1, status: "Active" },
  { id: "3", code: "DSG-003", title: "Director - Delivery & Operations", department: "Operations", level: "L8", band: "Directorate", reportsTo: "Managing Director", headcount: 2, status: "Active" },
  { id: "4", code: "DSG-004", title: "Vice President - Technology", department: "Technology", level: "L7", band: "VP Tier", reportsTo: "Chief Technology Officer (CxO)", headcount: 2, status: "Active" },
  { id: "5", code: "DSG-005", title: "General Manager - Product", department: "Product", level: "L6", band: "Management", reportsTo: "Vice President - Technology", headcount: 3, status: "Active" },
  { id: "6", code: "DSG-006", title: "Project Manager (PM)", department: "Application Development", level: "L5", band: "Management", reportsTo: "General Manager", headcount: 6, status: "Active" },
  { id: "7", code: "DSG-007", title: "Technical Lead / Solution Architect", department: "Application Development", level: "L5", band: "Lead Tier", reportsTo: "Project Manager", headcount: 8, status: "Active" },
  { id: "8", code: "DSG-008", title: "Team Lead - Backend / Frontend", department: "Technology", level: "L4", band: "Lead Tier", reportsTo: "Technical Lead", headcount: 12, status: "Active" },
  { id: "9", code: "DSG-009", title: "Senior Software Engineer", department: "Technology", level: "L3", band: "Senior Professional", reportsTo: "Team Lead", headcount: 28, status: "Active" },
  { id: "10", code: "DSG-010", title: "Business Analyst (BA)", department: "Product", level: "L3", band: "Professional", reportsTo: "Project Manager", headcount: 8, status: "Active" },
  { id: "11", code: "DSG-011", title: "Senior QA Automation Engineer", department: "Technology", level: "L3", band: "Senior Professional", reportsTo: "QA Lead", headcount: 10, status: "Active" },
  { id: "12", code: "DSG-012", title: "Software Engineer / Developer", department: "Technology", level: "L2", band: "Professional", reportsTo: "Team Lead", headcount: 34, status: "Active" },
  { id: "13", code: "DSG-013", title: "Executive - Operations / Sales", department: "Sales", level: "L1", band: "Associate", reportsTo: "Assistant Manager", headcount: 14, status: "Active" },
  { id: "14", code: "DSG-014", title: "Contractual Specialist / Consultant", department: "Consulting", level: "Contract", band: "Contractual", reportsTo: "Technical Lead", headcount: 9, status: "Active" },
];

export default function DesignationsPage() {
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState("All");

  const filtered = DESIGNATIONS.filter((d) => {
    const matchSearch =
      !search ||
      d.title.toLowerCase().includes(search.toLowerCase()) ||
      d.department.toLowerCase().includes(search.toLowerCase()) ||
      d.code.toLowerCase().includes(search.toLowerCase());
    const matchLevel = levelFilter === "All" || d.band === levelFilter;
    return matchSearch && matchLevel;
  });

  const totalHeadcount = DESIGNATIONS.reduce((sum, d) => sum + d.headcount, 0);

  return (
    <div style={{ padding: "20px 24px", color: "#1e293b", maxWidth: "1400px", margin: "0 auto" }}>
      {/* HEADER */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "20px" }}>
        <div>
          <div style={{ fontSize: "12px", color: "#64748b", marginBottom: "6px" }}>
            <Link href="/organization" style={{ color: "#2563eb", textDecoration: "none" }}>Organization</Link> / <b>Designations & Hierarchy</b>
          </div>
          <h1 style={{ fontSize: "24px", fontWeight: "700", color: "#0f172a", margin: "0 0 6px" }}>
            Designation Matrix & Job Architecture
          </h1>
          <p style={{ margin: 0, color: "#64748b", fontSize: "13px" }}>
            Corporate hierarchy from Managing Director to Contractual / Freelance resources with grade bands.
          </p>
        </div>

        <button
          type="button"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            background: "#2563eb",
            color: "#fff",
            border: "none",
            borderRadius: "6px",
            padding: "8px 14px",
            fontSize: "12px",
            fontWeight: "600",
            cursor: "pointer",
          }}
          onClick={() => alert("Add Designation modal opened")}
        >
          <Plus size={14} /> Add Designation
        </button>
      </div>

      {/* METRICS */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px", marginBottom: "20px" }}>
        <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "14px" }}>
          <div style={{ fontSize: "11px", color: "#64748b" }}>Total Designations</div>
          <div style={{ fontSize: "22px", fontWeight: "700", color: "#0f172a" }}>{DESIGNATIONS.length}</div>
          <div style={{ fontSize: "11px", color: "#059669" }}>Standardized Corporate Roles</div>
        </div>
        <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "14px" }}>
          <div style={{ fontSize: "11px", color: "#64748b" }}>Total Organization Headcount</div>
          <div style={{ fontSize: "22px", fontWeight: "700", color: "#2563eb" }}>{totalHeadcount}</div>
          <div style={{ fontSize: "11px", color: "#64748b" }}>Assigned across tiers</div>
        </div>
        <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "14px" }}>
          <div style={{ fontSize: "11px", color: "#64748b" }}>Hierarchy Depth</div>
          <div style={{ fontSize: "22px", fontWeight: "700", color: "#7c3aed" }}>10 Levels</div>
          <div style={{ fontSize: "11px", color: "#64748b" }}>L1 to L10 Executive</div>
        </div>
        <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "14px" }}>
          <div style={{ fontSize: "11px", color: "#64748b" }}>Role Governance</div>
          <div style={{ fontSize: "22px", fontWeight: "700", color: "#059669" }}>100% RBAC</div>
          <div style={{ fontSize: "11px", color: "#059669" }}>Linked to permissions</div>
        </div>
      </div>

      {/* SEARCH & FILTERS */}
      <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "16px" }}>
        <div style={{ display: "flex", gap: "10px", marginBottom: "16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", border: "1px solid #cbd5e1", borderRadius: "6px", padding: "0 10px", flex: 1 }}>
            <Search size={14} color="#64748b" />
            <input
              style={{ border: "none", outline: "none", width: "100%", fontSize: "12px", padding: "8px 0" }}
              placeholder="Search by title, department, or designation code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            style={{ border: "1px solid #cbd5e1", borderRadius: "6px", padding: "0 12px", fontSize: "12px", outline: "none" }}
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
          >
            <option value="All">All Tiers / Bands</option>
            <option value="Executive Tier">Executive Tier</option>
            <option value="Directorate">Directorate</option>
            <option value="VP Tier">VP Tier</option>
            <option value="Management">Management</option>
            <option value="Lead Tier">Lead Tier</option>
            <option value="Senior Professional">Senior Professional</option>
            <option value="Professional">Professional</option>
            <option value="Associate">Associate</option>
            <option value="Contractual">Contractual</option>
          </select>
        </div>

        {/* TABLE */}
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
            <thead>
              <tr style={{ background: "#f8fafc", textAlign: "left", borderBottom: "1px solid #e2e8f0" }}>
                <th style={{ padding: "10px 12px", color: "#475569" }}>Code</th>
                <th style={{ padding: "10px 12px", color: "#475569" }}>Designation Title</th>
                <th style={{ padding: "10px 12px", color: "#475569" }}>Department</th>
                <th style={{ padding: "10px 12px", color: "#475569" }}>Level & Band</th>
                <th style={{ padding: "10px 12px", color: "#475569" }}>Reports To</th>
                <th style={{ padding: "10px 12px", color: "#475569" }}>Headcount</th>
                <th style={{ padding: "10px 12px", color: "#475569" }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => (
                <tr key={d.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "10px 12px", fontWeight: "600", color: "#2563eb" }}>{d.code}</td>
                  <td style={{ padding: "10px 12px", fontWeight: "600", color: "#0f172a" }}>{d.title}</td>
                  <td style={{ padding: "10px 12px", color: "#475569" }}>{d.department}</td>
                  <td style={{ padding: "10px 12px" }}>
                    <span style={{ background: "#f1f5f9", padding: "2px 6px", borderRadius: "4px", fontWeight: "600", marginRight: "6px" }}>{d.level}</span>
                    <span style={{ color: "#64748b" }}>{d.band}</span>
                  </td>
                  <td style={{ padding: "10px 12px", color: "#475569" }}>{d.reportsTo}</td>
                  <td style={{ padding: "10px 12px", fontWeight: "600" }}>{d.headcount} employees</td>
                  <td style={{ padding: "10px 12px" }}>
                    <span style={{ background: "#ecfdf5", color: "#065f46", padding: "2px 8px", borderRadius: "10px", fontSize: "11px", fontWeight: "600" }}>
                      {d.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
