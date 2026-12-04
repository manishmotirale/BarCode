import * as React from "react";
import { BarcodeStudio } from "@/components/studio/barcode-studio";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-[#06040D]" />}>
      <BarcodeStudio initialQuery={params.q} />
    </React.Suspense>
  );
}
