import type { Metadata } from "next";
import DesignationsPage from "@/components/organization/DesignationsPage";

export const metadata: Metadata = {
  title: "Designations & Hierarchy | PH-PMS",
  description: "Organizational hierarchy, grade bands, and reporting relationships.",
};

export default function Page() {
  return <DesignationsPage />;
}
