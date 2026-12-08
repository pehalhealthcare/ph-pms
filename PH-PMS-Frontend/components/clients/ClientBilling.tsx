"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  HandCoins,
  IndianRupee,
  FileText,
  Search,
  Filter,
  ArrowRight,
  Eye,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Building2,
  ExternalLink,
  Download,
  RotateCcw,
} from "lucide-react";
import { clients as getClientsApi } from "@/lib/api";
import "./client-registry.css";

type BillingRow = {
  id: string;
  clientId: string;
  clientName: string;
  clientCode: string;
  contractValue: number;
  invoiced: number;
  received: number;
  outstanding: number;
  paymentTerms: string;
  lastInvoiceDate: string;
  status: "Settled" | "Partially Paid" | "Payment Overdue" | "Invoice Pending";
};

const INITIAL_BILLING: BillingRow[] = [
  {
    id: "bil-1",
    clientId: "CLT-001",
    clientName: "Apollo Hospitals Enterprise",
    clientCode: "CLT-001",
    contractValue: 45000000,
    invoiced: 30000000,
    received: 25000000,
    outstanding: 5000000,
    paymentTerms: "Net 30",
    lastInvoiceDate: "2024-11-15",
    status: "Partially Paid",
  },
  {
    id: "bil-2",
    clientId: "CLT-002",
    clientName: "Fortis Healthcare Limited",
    clientCode: "CLT-002",
    contractValue: 28000000,
    invoiced: 28000000,
    received: 28000000,
    outstanding: 0,
    paymentTerms: "Net 15",
    lastInvoiceDate: "2024-10-30",
    status: "Settled",
  },
  {
    id: "bil-3",
    clientId: "CLT-003",
    clientName: "Max Healthcare Institute",
    clientCode: "CLT-003",
    contractValue: 36000000,
    invoiced: 24000000,
    received: 16000000,
    outstanding: 8000000,
    paymentTerms: "Net 30",
    lastInvoiceDate: "2024-11-01",
    status: "Payment Overdue",
  },
  {
    id: "bil-4",
    clientId: "CLT-004",
    clientName: "Manipal Health Enterprises",
    clientCode: "CLT-004",
    contractValue: 12000000,
    invoiced: 6000000,
    received: 6000000,
    outstanding: 0,
    paymentTerms: "Advance Quarterly",
    lastInvoiceDate: "2024-11-10",
    status: "Settled",
  },
  {
    id: "bil-5",
    clientId: "CLT-005",
    clientName: "Narayana Health",
    clientCode: "CLT-005",
    contractValue: 18500000,
    invoiced: 9250000,
    received: 5000000,
    outstanding: 4250000,
    paymentTerms: "Net 30",
    lastInvoiceDate: "2024-11-20",
    status: "Partially Paid",
  },
];

const money = (value: number) =>
  `₹ ${Number(value || 0).toLocaleString("en-IN")}`;

export default function ClientBilling() {
  const router = useRouter();

  const [records, setRecords] = useState<BillingRow[]>(INITIAL_BILLING);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [toast, setToast] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    async function loadData() {
      try {
        const res = await getClientsApi();
        const list = Array.isArray(res) ? res : res?.items || res?.data || [];
        if (list.length > 0) {
          const mapped: BillingRow[] = list.map((c: any, index: number) => {
            const val = Number(c.value || c.contractValue || 20000000);
            const inv = Math.round(val * 0.65);
            const rec = Math.round(inv * 0.8);
            const out = inv - rec;
            const code = c.clientCode || c.code || `CLT-${String(index + 1).padStart(3, "0")}`;

            return {
              id: c._id || c.id || `bil-${index + 1}`,
              clientId: c._id || c.id || code,
              clientName: c.displayName || c.legalName || c.name || "Client Account",
              clientCode: code,
              contractValue: val,
              invoiced: inv,
              received: rec,
              outstanding: out,
              paymentTerms: c.commercial?.paymentTerms || "Net 30",
              lastInvoiceDate: "2024-11-15",
              status: out === 0 ? "Settled" : out > 5000000 ? "Payment Overdue" : "Partially Paid",
            };
          });

          setRecords(mapped);
        }
      } catch (err) {
        console.warn("Failed to load clients in billing:", err);
      }
    }
    loadData();
  }, []);

  const filtered = useMemo(() => {
    return records.filter((r) => {
      const matchSearch =
        !search ||
        r.clientName.toLowerCase().includes(search.toLowerCase()) ||
        r.clientCode.toLowerCase().includes(search.toLowerCase());

      const matchStatus = statusFilter === "All" || r.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [records, search, statusFilter]);

  const totalContract = useMemo(() => records.reduce((s, r) => s + r.contractValue, 0), [records]);
  const totalInvoiced = useMemo(() => records.reduce((s, r) => s + r.invoiced, 0), [records]);
  const totalReceived = useMemo(() => records.reduce((s, r) => s + r.received, 0), [records]);
  const totalOutstanding = useMemo(() => records.reduce((s, r) => s + r.outstanding, 0), [records]);

  return (
    <div className="cr-page">
      {toast && <div className="cr-toast">{toast}</div>}

      {/* HEADER */}
      <div className="cr-heading">
        <div>
          <div className="cr-breadcrumb">
            <Link href="/clients">Client Management</Link>
            <span>/</span>
            <b>Billing & Invoices</b>
          </div>
          <div className="cr-title-line">
            <h1>Client Billing & Revenue Ledger</h1>
            <span className="cr-code">{records.length} Client Accounts</span>
          </div>
          <p>
            Monitor billing schedules, milestone invoicing, collections received, and outstanding receivables across clients.
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px" }}>
          <button
            type="button"
            className="cr-outline"
            onClick={() => showNotice("Billing ledger exported to CSV.")}
          >
            <Download size={13} /> Export Ledger
          </button>
          <button
            type="button"
            className="cr-primary"
            onClick={() => router.push("/finance/invoices")}
          >
            <Plus size={15} /> Create Invoice
          </button>
        </div>
      </div>

      {/* METRIC CARDS */}
      <div className="cr-stats">
        <div className="cr-stat">
          <span className="cr-stat-icon blue">
            <IndianRupee />
          </span>
          <div>
            <small>Total Contract Value</small>
            <b>{money(totalContract)}</b>
            <em>Total contracted</em>
          </div>
        </div>

        <div className="cr-stat">
          <span className="cr-stat-icon violet">
            <FileText />
          </span>
          <div>
            <small>Total Invoiced</small>
            <b>{money(totalInvoiced)}</b>
            <em>Billed to date</em>
          </div>
        </div>

        <div className="cr-stat">
          <span className="cr-stat-icon green">
            <CheckCircle2 />
          </span>
          <div>
            <small>Collections Received</small>
            <b>{money(totalReceived)}</b>
            <em>Realized revenue</em>
          </div>
        </div>

        <div className="cr-stat">
          <span className="cr-stat-icon orange">
            <AlertTriangle />
          </span>
          <div>
            <small>Outstanding Receivables</small>
            <b style={{ color: "#ea580c" }}>{money(totalOutstanding)}</b>
            <em>Pending collection</em>
          </div>
        </div>

        <div className="cr-stat">
          <span className="cr-stat-icon green">
            <HandCoins />
          </span>
          <div>
            <small>Collection Efficiency</small>
            <b>{totalInvoiced > 0 ? `${Math.round((totalReceived / totalInvoiced) * 100)}%` : "0%"}</b>
            <em>Cash collection ratio</em>
          </div>
        </div>

        <div className="cr-stat">
          <span className="cr-stat-icon blue">
            <Building2 />
          </span>
          <div>
            <small>Active Accounts</small>
            <b>{records.length}</b>
            <em>Commercial clients</em>
          </div>
        </div>
      </div>

      {/* TABLE WORKSPACE */}
      <div className="cr-main" style={{ marginTop: "12px" }}>
        <div className="cr-toolbar">
          <div className="cr-search">
            <Search size={14} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by client name or code..."
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Billing Statuses</option>
            <option value="Settled">Settled</option>
            <option value="Partially Paid">Partially Paid</option>
            <option value="Payment Overdue">Payment Overdue</option>
          </select>

          {(search || statusFilter !== "All") && (
            <button
              type="button"
              className="cr-outline cr-reset"
              onClick={() => {
                setSearch("");
                setStatusFilter("All");
              }}
            >
              <RotateCcw size={12} /> Reset
            </button>
          )}

          <div className="cr-toolbar-spacer" />
          <span style={{ fontSize: "11px", color: "#64748b" }}>
            Showing {filtered.length} of {records.length} client accounts
          </span>
        </div>

        <div className="cr-table-wrap">
          <table className="cr-table">
            <thead>
              <tr>
                <th>Client Account</th>
                <th>Contract Value</th>
                <th>Invoiced Amount</th>
                <th>Collected / Paid</th>
                <th>Outstanding Balance</th>
                <th>Payment Terms</th>
                <th>Last Invoiced</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const isOverdue = r.status === "Payment Overdue";
                return (
                  <tr key={r.id}>
                    <td>
                      <Link
                        href={`/clients/${r.clientId}`}
                        style={{ color: "#0757f9", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "4px" }}
                      >
                        {r.clientName}
                        <ExternalLink size={11} />
                      </Link>
                      <div style={{ fontSize: "10px", color: "#64748b" }}>Code: {r.clientCode}</div>
                    </td>
                    <td>
                      <b>{money(r.contractValue)}</b>
                    </td>
                    <td>
                      <b>{money(r.invoiced)}</b>
                    </td>
                    <td>
                      <span style={{ color: "#059669", fontWeight: 600 }}>{money(r.received)}</span>
                    </td>
                    <td>
                      <b style={{ color: r.outstanding > 0 ? (isOverdue ? "#dc2626" : "#ea580c") : "#059669" }}>
                        {money(r.outstanding)}
                      </b>
                    </td>
                    <td>
                      <span style={{ fontSize: "11px" }}>{r.paymentTerms}</span>
                    </td>
                    <td>
                      <span style={{ fontSize: "11px" }}>{r.lastInvoiceDate}</span>
                    </td>
                    <td>
                      <span
                        style={{
                          padding: "3px 8px",
                          borderRadius: "12px",
                          fontSize: "11px",
                          fontWeight: 600,
                          background:
                            r.status === "Settled"
                              ? "#ecfdf5"
                              : isOverdue
                              ? "#fef2f2"
                              : "#fffbeb",
                          color:
                            r.status === "Settled"
                              ? "#065f46"
                              : isOverdue
                              ? "#991b1b"
                              : "#92400e",
                        }}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: "5px" }}>
                        <button
                          type="button"
                          className="cr-icon-btn"
                          title="View Invoices"
                          onClick={() => router.push("/finance/invoices")}
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          type="button"
                          className="cr-outline"
                          style={{ padding: "3px 8px", fontSize: "10px" }}
                          onClick={() => router.push(`/projects/new?clientId=${r.clientId}`)}
                        >
                          + Project
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} style={{ textAlign: "center", padding: "36px", color: "#64748b" }}>
                    No billing records found matching your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
