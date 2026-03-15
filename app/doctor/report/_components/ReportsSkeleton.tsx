import React from 'react';

function Shimmer({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <div className={`animate-pulse bg-emerald-100 rounded-md ${className ?? ''}`} style={style} />;
}

function CardSkeleton({ title, height = 'h-52' }: { title: string; height?: string }) {
  return (
    <div className="bg-white border border-emerald-100 rounded-xl shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-emerald-50 flex items-center gap-2">
        <Shimmer className="w-8 h-8 rounded-lg flex-shrink-0" />
        <div className="space-y-1.5">
          <Shimmer className="w-40 h-3.5" />
          <Shimmer className="w-28 h-3" />
        </div>
      </div>
      <div className={`p-5 ${height}`}>
        <div className="space-y-3">
          <div className="grid grid-cols-4 gap-3">
            {[1,2,3,4].map(i => <Shimmer key={i} className="h-14 rounded-xl" />)}
          </div>
          <div className="flex items-end gap-1.5 h-28 pt-2">
            {[60,80,45,90,70,55,85,65,75,50].map((h, i) => (
              <div key={i} className="flex-1 flex flex-col justify-end">
                <Shimmer className="w-full rounded-t-md" style={{ height: `${h}%` } as any} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function HalfCardSkeleton() {
  return (
    <div className="bg-white border border-emerald-100 rounded-xl shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-emerald-50 flex items-center gap-2">
        <Shimmer className="w-8 h-8 rounded-lg flex-shrink-0" />
        <div className="space-y-1.5">
          <Shimmer className="w-36 h-3.5" />
          <Shimmer className="w-24 h-3" />
        </div>
      </div>
      <div className="p-5 space-y-3">
        {[1,2,3,4,5].map(i => (
          <div key={i} className="flex items-center gap-3">
            <Shimmer className="w-8 h-8 rounded-full flex-shrink-0" />
            <div className="flex-1 space-y-1.5">
              <Shimmer className="w-1/3 h-3.5" />
              <Shimmer className="w-full h-2 rounded-full" />
            </div>
            <Shimmer className="w-8 h-5" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ReportsSkeleton() {
  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-2">
          <Shimmer className="w-56 h-8" />
          <Shimmer className="w-44 h-4" />
        </div>
        <div className="flex gap-2">
          {[1,2,3,4].map(i => <Shimmer key={i} className="w-24 h-8 rounded-lg" />)}
        </div>
      </div>

      {/* Row 1: Full-width appointments summary */}
      <CardSkeleton title="Appointments Summary" />

      {/* Row 2: 2 cols */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <HalfCardSkeleton />
        <HalfCardSkeleton />
      </div>

      {/* Row 3: 2 cols */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <HalfCardSkeleton />
        <HalfCardSkeleton />
      </div>
    </div>
  );
}