import type { Metadata } from "next";
import { Suspense } from "react";
import ApprovalCenter from "../../../components/brd/ApprovalCenter";

export const metadata: Metadata = {
  title: "Approval Center",
  description: "Centralized review and approval workflow for project BRDs and Change Requests.",
};

export default function ApprovalCenterPage() {
  return (
    <Suspense fallback={<div style={{ padding: "30px", color: "#64748b" }}>Loading Approval Center...</div>}>
      <ApprovalCenter />
    </Suspense>
  );
}
