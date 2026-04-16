import RecordsSubpageSkeleton from "../_components/RecordsSubpageSkeleton";

export default function Loading() {
  return (
    <RecordsSubpageSkeleton
      title="Invoice Records"
      subtitle="Loading billing summaries and payment entries..."
    />
  );
}
