import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BrdEditForm from "../../../../../components/brd/BrdEditForm";

type Props = {
  params: Promise<{ id: string }>;
};

export const metadata: Metadata = {
  title: "Edit BRD Document",
  description: "Edit business requirement document specifications, scope, and target dates.",
};

export default async function EditBrdPage({ params }: Props) {
  const { id } = await params;

  if (!id || id.length > 100) {
    notFound();
  }

  return <BrdEditForm brdId={id} />;
}
