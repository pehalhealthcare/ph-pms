import { Suspense } from "react";
import NewContact from "../../../../components/clients/NewContact";

export default function NewContactPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading contact form...</div>}>
      <NewContact />
    </Suspense>
  );
}
