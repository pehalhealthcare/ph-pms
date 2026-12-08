"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileText,
  Plus,
  Search,
  ShieldCheck,
  Calendar,
  IndianRupee,
  Clock,
  ArrowRight,
  Eye,
  Download,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Building2,
  MoreHorizontal,
  X,
  ExternalLink,
  ChevronDown,
  RotateCcw,
} from "lucide-react";
import { clients as getClientsApi } from "@/lib/api";
import "./client-registry.css";

type ContractItem = {
  id: string;
  contractNo: string;
  clientId: string;
  clientName: string;
  clientCode: string;
  type: "Master Services Agreement (MSA)" | "Statement of Work (SOW)" | "Fixed Price" | "Time & Material" | "Support & AMC" | "Retainer";
  value: number;
  currency: string;
  startDate: string;
  endDate: string;
  billingModel: string;
  paymentTerms: string;
  slaResponse: string;
  slaUptime: string;
  status: "Active" | "Expiring Soon" | "Renewed" | "In Review";
  poNumber: string;
  signatory: string;
};

const INITIAL_CONTRACTS: ContractItem[] = [
  {
    id: "cnt-1",
    contractNo: "CNT-2025-001",
    clientId: "CLT-001",
    clientName: "Apollo Hospitals Enterprise",
    clientCode: "CLT-001",
    type: "Master Services Agreement (MSA)",
    value: 45000000,
    currency: "INR",
    startDate: "2024-04-01",
    endDate: "2026-03-31",
    billingModel: "Milestone Based",
    paymentTerms: "Net 30",
    slaResponse: "< 2 Hours",
    slaUptime: "99.9% Uptime",
    status: "Active",
    poNumber: "PO-APL-2024-890",
    signatory: "Dr. Sangita Reddy",
  },
  {
    id: "cnt-2",
    contractNo: "CNT-2025-002",
    clientId: "CLT-002",
    clientName: "Fortis Healthcare Limited",
    clientCode: "CLT-002",
    type: "Statement of Work (SOW)",
    value: 28000000,
    currency: "INR",
    startDate: "2024-06-15",
    endDate: "2025-12-31",
    billingModel: "Time & Material",
    paymentTerms: "Net 15",
    slaResponse: "< 4 Hours",
    slaUptime: "99.5% Uptime",
    status: "Active",
    poNumber: "PO-FHL-8821",
    signatory: "Dr. Ashutosh Raghuvanshi",
  },
  {
    id: "cnt-3",
    contractNo: "CNT-2025-003",
    clientId: "CLT-003",
    clientName: "Max Healthcare Institute",
    clientCode: "CLT-003",
    type: "Fixed Price",
    value: 36000000,
    currency: "INR",
    startDate: "2024-01-10",
    endDate: "2025-01-09",
    billingModel: "Milestone Based",
    paymentTerms: "Net 30",
    slaResponse: "< 1 Hour",
    slaUptime: "99.95% Uptime",
    status: "Expiring Soon",
    poNumber: "PO-MAX-2024-01",
    signatory: "Abhay Soi",
  },
  {
    id: "cnt-4",
    contractNo: "CNT-2025-004",
    clientId: "CLT-004",
    clientName: "Manipal Health Enterprises",
    clientCode: "CLT-004",
    type: "Support & AMC",
    value: 12000000,
    currency: "INR",
    startDate: "2024-08-01",
    endDate: "2026-07-31",
    billingModel: "Annual Recurring (AMC)",
    paymentTerms: "Advance Quarterly",
    slaResponse: "< 2 Hours",
    slaUptime: "99.9% Uptime",
    status: "Active",
    poNumber: "PO-MNP-9912",
    signatory: "Dilip Jose",
  },
  {
    id: "cnt-5",
    contractNo: "CNT-2025-005",
    clientId: "CLT-005",
    clientName: "Narayana Health",
    clientCode: "CLT-005",
    type: "Retainer",
    value: 18500000,
    currency: "INR",
    startDate: "2024-03-01",
    endDate: "2025-02-28",
    billingModel: "Monthly Retainer",
    paymentTerms: "Net 30",
    slaResponse: "< 4 Hours",
    slaUptime: "99.0% Uptime",
    status: "Expiring Soon",
    poNumber: "PO-NH-5501",
    signatory: "Viren Shetty",
  },
];

const money = (value: number) =>
  `₹ ${Number(value || 0).toLocaleString("en-IN")}`;

export default function ClientContracts() {
  const router = useRouter();

  const [contracts, setContracts] = useState<ContractItem[]>(INITIAL_CONTRACTS);
  const [clients, setClients] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [showNewModal, setShowNewModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // New contract form state
  const [newForm, setNewForm] = useState({
    clientId: "",
    contractNo: "",
    type: "Master Services Agreement (MSA)",
    value: "",
    startDate: "",
    endDate: "",
    billingModel: "Milestone Based",
    paymentTerms: "Net 30",
    slaResponse: "< 2 Hours",
    slaUptime: "99.9% Uptime",
    poNumber: "",
    signatory: "",
  });

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    async function fetchClients() {
      try {
        const res = await getClientsApi();
        const list = Array.isArray(res) ? res : res?.items || res?.data || [];
        setClients(list);

        if (list.length > 0) {
          // Merge API clients into contract list if they have commercial details
          const dynamicContracts: ContractItem[] = list.map((c: any, index: number) => {
            const val = c.value || c.contractValue || c.annualValue || 15000000;
            const start = c.commercial?.contractStart || c.contractStart || "2024-04-01";
            const end = c.contractEnd || c.commercial?.contractEnd || "2026-03-31";
            const code = c.clientCode || c.code || `CLT-${String(index + 1).padStart(3, "0")}`;

            return {
              id: c._id || c.id || `cnt-${index + 1}`,
              contractNo: c.commercial?.contractNumber || `CNT-2025-${String(index + 1).padStart(3, "0")}`,
              clientId: c._id || c.id || code,
              clientName: c.displayName || c.legalName || c.name || "Enterprise Client",
              clientCode: code,
              type: (c.commercial?.billingModel?.includes("Milestone") ? "Master Services Agreement (MSA)" : "Statement of Work (SOW)") as any,
              value: Number(val) || 10000000,
              currency: c.commercial?.currency || "INR",
              startDate: typeof start === "string" ? start.slice(0, 10) : "2024-04-01",
              endDate: typeof end === "string" ? end.slice(0, 10) : "2026-03-31",
              billingModel: c.commercial?.billingModel || "Milestone Based",
              paymentTerms: c.commercial?.paymentTerms || "Net 30",
              slaResponse: c.sla?.responseTime || "< 2 Hours",
              slaUptime: c.sla?.uptime || "99.9% Uptime",
              status: new Date(end) < new Date(Date.now() + 60 * 24 * 60 * 60 * 1000) ? "Expiring Soon" : "Active",
              poNumber: c.commercial?.contractNumber || `PO-${code}-2024`,
              signatory: c.accountManager || "Authorized Signatory",
            };
          });

          if (dynamicContracts.length > 0) {
            setContracts(dynamicContracts);
          }
        }
      } catch (err) {
        console.warn("Failed to fetch clients for contracts:", err);
      }
    }
    fetchClients();
  }, []);

  const filteredContracts = useMemo(() => {
    return contracts.filter((c) => {
      const matchSearch =
        !search ||
        c.clientName.toLowerCase().includes(search.toLowerCase()) ||
        c.contractNo.toLowerCase().includes(search.toLowerCase()) ||
        c.poNumber.toLowerCase().includes(search.toLowerCase()) ||
        c.clientCode.toLowerCase().includes(search.toLowerCase());

      const matchStatus = statusFilter === "All" || c.status === statusFilter;
      const matchType = typeFilter === "All" || c.type === typeFilter;

      return matchSearch && matchStatus && matchType;
    });
  }, [contracts, search, statusFilter, typeFilter]);

  const totalValue = useMemo(() => {
    return contracts.reduce((sum, c) => sum + (c.value || 0), 0);
  }, [contracts]);

  const expiringSoonCount = useMemo(() => {
    return contracts.filter((c) => c.status === "Expiring Soon").length;
  }, [contracts]);

  const handleCreateContract = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.clientId) {
      alert("Please select a client.");
      return;
    }

    const selClient = clients.find((c) => (c._id || c.id) === newForm.clientId);
    const clientName = selClient ? (selClient.displayName || selClient.name) : "Client";
    const clientCode = selClient?.clientCode || "CLT";

    const newContract: ContractItem = {
      id: `cnt-${Date.now()}`,
      contractNo: newForm.contractNo || `CNT-2025-${String(contracts.length + 1).padStart(3, "0")}`,
      clientId: newForm.clientId,
      clientName,
      clientCode,
      type: newForm.type as any,
      value: Number(newForm.value) || 5000000,
      currency: "INR",
      startDate: newForm.startDate || new Date().toISOString().slice(0, 10),
      endDate: newForm.endDate || "2026-12-31",
      billingModel: newForm.billingModel,
      paymentTerms: newForm.paymentTerms,
      slaResponse: newForm.slaResponse,
      slaUptime: newForm.slaUptime,
      status: "Active",
      poNumber: newForm.poNumber || `PO-${clientCode}-2025`,
      signatory: newForm.signatory || "Authorized Signatory",
    };

    setContracts((prev) => [newContract, ...prev]);
    setShowNewModal(false);
    showNotice(`Contract ${newContract.contractNo} registered successfully.`);
    setNewForm({
      clientId: "",
      contractNo: "",
      type: "Master Services Agreement (MSA)",
      value: "",
      startDate: "",
      endDate: "",
      billingModel: "Milestone Based",
      paymentTerms: "Net 30",
      slaResponse: "< 2 Hours",
      slaUptime: "99.9% Uptime",
      poNumber: "",
      signatory: "",
    });
  };

  return (
    <div className="cr-page">
      {toast && <div className="cr-toast">{toast}</div>}

      {/* HEADER */}
      <div className="cr-heading">
        <div>
          <div className="cr-breadcrumb">
            <Link href="/clients">Client Management</Link>
            <span>/</span>
            <b>Contracts & Commercial Agreements</b>
          </div>
          <div className="cr-title-line">
            <h1>Client Contracts & SLAs</h1>
            <span className="cr-code">{contracts.length} Active Contracts</span>
          </div>
          <p>
            Track legal Master Services Agreements (MSA), Statements of Work (SOW), SLA tiers, and renewals across enterprise clients.
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px" }}>
          <button
            type="button"
            className="cr-outline"
            onClick={() => showNotice("Contracts report exported to CSV successfully.")}
          >
            <Download size={13} /> Export Contracts
          </button>
          <button
            type="button"
            className="cr-primary"
            onClick={() => setShowNewModal(true)}
          >
            <Plus size={15} /> Add New Contract / SOW
          </button>
        </div>
      </div>

      {/* METRIC CARDS */}
      <div className="cr-stats">
        <div className="cr-stat">
          <span className="cr-stat-icon blue">
            <FileText />
          </span>
          <div>
            <small>Total Contracts</small>
            <b>{contracts.length}</b>
            <em>Legally executed</em>
          </div>
        </div>

        <div className="cr-stat">
          <span className="cr-stat-icon green">
            <IndianRupee />
          </span>
          <div>
            <small>Total Contract Value</small>
            <b>{money(totalValue)}</b>
            <em>Committed revenue</em>
          </div>
        </div>

        <div className="cr-stat">
          <span className="cr-stat-icon orange">
            <Clock />
          </span>
          <div>
            <small>Expiring &lt; 60 Days</small>
            <b style={{ color: expiringSoonCount > 0 ? "#dc2626" : undefined }}>{expiringSoonCount}</b>
            <em>Requires renewal action</em>
          </div>
        </div>

        <div className="cr-stat">
          <span className="cr-stat-icon violet">
            <ShieldCheck />
          </span>
          <div>
            <small>Average SLA Target</small>
            <b>99.8%</b>
            <em>Uptime commitment</em>
          </div>
        </div>

        <div className="cr-stat">
          <span className="cr-stat-icon blue">
            <Building2 />
          </span>
          <div>
            <small>Covered Clients</small>
            <b>{clients.length || contracts.length}</b>
            <em>Enterprise accounts</em>
          </div>
        </div>

        <div className="cr-stat">
          <span className="cr-stat-icon green">
            <CheckCircle2 />
          </span>
          <div>
            <small>SLA Compliance Rate</small>
            <b>100%</b>
            <em>Zero breach penalty</em>
          </div>
        </div>
      </div>

      {/* TOOLBAR */}
      <div className="cr-main" style={{ marginTop: "12px" }}>
        <div className="cr-toolbar">
          <div className="cr-search">
            <Search size={14} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by client, contract ref, or PO number..."
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="All">All Agreement Types</option>
            <option value="Master Services Agreement (MSA)">MSA</option>
            <option value="Statement of Work (SOW)">SOW</option>
            <option value="Fixed Price">Fixed Price</option>
            <option value="Time & Material">Time & Material</option>
            <option value="Support & AMC">Support & AMC</option>
            <option value="Retainer">Retainer</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Expiring Soon">Expiring Soon</option>
            <option value="Renewed">Renewed</option>
            <option value="In Review">In Review</option>
          </select>

          {(search || statusFilter !== "All" || typeFilter !== "All") && (
            <button
              type="button"
              className="cr-outline cr-reset"
              onClick={() => {
                setSearch("");
                setStatusFilter("All");
                setTypeFilter("All");
              }}
            >
              <RotateCcw size={12} /> Reset
            </button>
          )}

          <div className="cr-toolbar-spacer" />
          <span style={{ fontSize: "11px", color: "#64748b" }}>
            Showing {filteredContracts.length} of {contracts.length} contracts
          </span>
        </div>

        {/* CONTRACTS TABLE */}
        <div className="cr-table-wrap">
          <table className="cr-table">
            <thead>
              <tr>
                <th>Contract Ref / PO</th>
                <th>Client Name</th>
                <th>Contract Type</th>
                <th>Value</th>
                <th>Billing Model</th>
                <th>Contract Period</th>
                <th>SLA Target</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredContracts.map((c) => {
                const isExpiring = c.status === "Expiring Soon";
                return (
                  <tr key={c.id}>
                    <td>
                      <div>
                        <b>{c.contractNo}</b>
                        <div style={{ fontSize: "10px", color: "#64748b" }}>{c.poNumber}</div>
                      </div>
                    </td>
                    <td>
                      <Link
                        href={`/clients/${c.clientId}`}
                        style={{ color: "#0757f9", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "4px" }}
                      >
                        {c.clientName}
                        <ExternalLink size={11} />
                      </Link>
                      <div style={{ fontSize: "10px", color: "#64748b" }}>Code: {c.clientCode}</div>
                    </td>
                    <td>
                      <span
                        style={{
                          padding: "2px 7px",
                          borderRadius: "4px",
                          fontSize: "10px",
                          fontWeight: 600,
                          background: "#f1f5f9",
                          color: "#334155",
                        }}
                      >
                        {c.type}
                      </span>
                    </td>
                    <td>
                      <b>{money(c.value)}</b>
                      <div style={{ fontSize: "10px", color: "#64748b" }}>{c.currency}</div>
                    </td>
                    <td>
                      <div>{c.billingModel}</div>
                      <div style={{ fontSize: "10px", color: "#64748b" }}>Terms: {c.paymentTerms}</div>
                    </td>
                    <td>
                      <div>{c.startDate} to {c.endDate}</div>
                      {isExpiring && (
                        <span style={{ fontSize: "10px", color: "#b45309", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "3px" }}>
                          <AlertTriangle size={10} /> Renewal Due
                        </span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px", fontSize: "11px" }}>
                        <span style={{ color: "#059669", fontWeight: 600 }}>{c.slaUptime}</span>
                        <span style={{ color: "#64748b", fontSize: "10px" }}>Resp: {c.slaResponse}</span>
                      </div>
                    </td>
                    <td>
                      <span
                        className={[
                          "cr-badge",
                          c.status === "Active" ? "green" : "",
                          c.status === "Expiring Soon" ? "orange" : "",
                          c.status === "Renewed" ? "blue" : "",
                        ].join(" ")}
                        style={{
                          padding: "3px 8px",
                          borderRadius: "12px",
                          fontSize: "11px",
                          fontWeight: 600,
                          background: isExpiring ? "#fef3c7" : "#ecfdf5",
                          color: isExpiring ? "#92400e" : "#065f46",
                        }}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: "5px" }}>
                        <button
                          type="button"
                          className="cr-icon-btn"
                          title="View Client 360° Profile"
                          onClick={() => router.push(`/clients/${c.clientId}`)}
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          type="button"
                          className="cr-icon-btn"
                          title="Download Legal Document"
                          onClick={() => showNotice(`Downloading contract ${c.contractNo} document...`)}
                        >
                          <Download size={13} />
                        </button>
                        <button
                          type="button"
                          className="cr-outline"
                          style={{ padding: "3px 8px", fontSize: "10px" }}
                          onClick={() => showNotice(`Initiated contract renewal request for ${c.clientName}.`)}
                        >
                          Renew
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredContracts.length === 0 && (
                <tr>
                  <td colSpan={9} style={{ textAlign: "center", padding: "36px", color: "#64748b" }}>
                    No contracts found matching your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE NEW CONTRACT MODAL */}
      {showNewModal && (
        <div
          className="cr-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowNewModal(false);
          }}
        >
          <form className="cr-modal" onSubmit={handleCreateContract} style={{ maxWidth: "600px" }}>
            <div className="cr-modal-head">
              <div>
                <h3>Register Client Contract / SOW</h3>
                <p>Attach a Master Agreement, SOW, or AMC contract to a client account.</p>
              </div>
              <button
                type="button"
                className="cr-icon-btn"
                onClick={() => setShowNewModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="cr-modal-body" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <label style={{ gridColumn: "1 / -1" }}>
                Associated Client *
                <select
                  required
                  value={newForm.clientId}
                  onChange={(e) => setNewForm({ ...newForm, clientId: e.target.value })}
                >
                  <option value="">Select client...</option>
                  {clients.map((c) => (
                    <option key={c._id || c.id} value={c._id || c.id}>
                      {c.displayName || c.legalName || c.name} ({c.clientCode || "CLT"})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Contract Ref No.
                <input
                  placeholder="e.g. CNT-2025-010"
                  value={newForm.contractNo}
                  onChange={(e) => setNewForm({ ...newForm, contractNo: e.target.value })}
                />
              </label>

              <label>
                PO / SOW Reference No.
                <input
                  placeholder="e.g. PO-8902"
                  value={newForm.poNumber}
                  onChange={(e) => setNewForm({ ...newForm, poNumber: e.target.value })}
                />
              </label>

              <label>
                Contract Agreement Type
                <select
                  value={newForm.type}
                  onChange={(e) => setNewForm({ ...newForm, type: e.target.value })}
                >
                  <option value="Master Services Agreement (MSA)">Master Services Agreement (MSA)</option>
                  <option value="Statement of Work (SOW)">Statement of Work (SOW)</option>
                  <option value="Fixed Price">Fixed Price</option>
                  <option value="Time & Material">Time & Material</option>
                  <option value="Support & AMC">Support & AMC</option>
                  <option value="Retainer">Retainer</option>
                </select>
              </label>

              <label>
                Contract Total Value (₹)
                <input
                  type="number"
                  placeholder="e.g. 25000000"
                  value={newForm.value}
                  onChange={(e) => setNewForm({ ...newForm, value: e.target.value })}
                />
              </label>

              <label>
                Billing Model
                <select
                  value={newForm.billingModel}
                  onChange={(e) => setNewForm({ ...newForm, billingModel: e.target.value })}
                >
                  <option value="Milestone Based">Milestone Based</option>
                  <option value="Time & Material">Time & Material</option>
                  <option value="Monthly Retainer">Monthly Retainer</option>
                  <option value="Annual Recurring (AMC)">Annual Recurring (AMC)</option>
                  <option value="Fixed Fee">Fixed Fee</option>
                </select>
              </label>

              <label>
                Payment Terms
                <select
                  value={newForm.paymentTerms}
                  onChange={(e) => setNewForm({ ...newForm, paymentTerms: e.target.value })}
                >
                  <option value="Net 30">Net 30 Days</option>
                  <option value="Net 15">Net 15 Days</option>
                  <option value="Advance 50% / Balance on Delivery">Advance 50% / Balance on Delivery</option>
                  <option value="Advance Quarterly">Advance Quarterly</option>
                  <option value="Due on Receipt">Due on Receipt</option>
                </select>
              </label>

              <label>
                Start Date
                <input
                  type="date"
                  value={newForm.startDate}
                  onChange={(e) => setNewForm({ ...newForm, startDate: e.target.value })}
                />
              </label>

              <label>
                End Date
                <input
                  type="date"
                  value={newForm.endDate}
                  onChange={(e) => setNewForm({ ...newForm, endDate: e.target.value })}
                />
              </label>

              <label>
                SLA Uptime Target
                <input
                  placeholder="e.g. 99.9% Uptime"
                  value={newForm.slaUptime}
                  onChange={(e) => setNewForm({ ...newForm, slaUptime: e.target.value })}
                />
              </label>

              <label>
                SLA Response Time
                <input
                  placeholder="e.g. < 2 Hours"
                  value={newForm.slaResponse}
                  onChange={(e) => setNewForm({ ...newForm, slaResponse: e.target.value })}
                />
              </label>
            </div>

            <div className="cr-modal-actions">
              <button
                type="button"
                className="cr-outline"
                onClick={() => setShowNewModal(false)}
              >
                Cancel
              </button>
              <button className="cr-primary" type="submit">
                <CheckCircle2 size={14} /> Register Contract
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
