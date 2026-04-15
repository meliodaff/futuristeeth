"use client";

export default function AppointmentsSkeleton() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[linear-gradient(160deg,#fffdf3_0%,#f8fbfb_35%,#edf5f5_100%)] p-4 sm:p-6 lg:p-8 font-['Sora',_'Nunito_Sans',_sans-serif]">
      <div className="relative mx-auto max-w-5xl space-y-6 sm:space-y-8 animate-pulse">
        <div className="flex items-start justify-between gap-3 mb-6">
          <div className="flex-1 min-w-0 space-y-2">
            <div className="h-3 w-40 rounded bg-slate-200" />
            <div className="h-8 w-36 rounded bg-slate-200" />
            <div className="h-4 w-full max-w-xs sm:max-w-md rounded bg-slate-100" />
          </div>
          <div className="hidden sm:block h-10 w-40 rounded-xl bg-slate-200" />
        </div>

        <div className="grid grid-cols-3 gap-3 sm:gap-4 md:gap-5">
          {[1, 2, 3].map((i) => (
            <div
              key={`stat-${i}`}
              className="rounded-3xl border border-[#c8dbdd]/60 bg-white/80 p-4 shadow-[0_8px_30px_-20px_rgba(4,84,88,0.2)] sm:p-5"
            >
              <div className="h-3 w-20 rounded bg-slate-200 mb-3" />
              <div className="h-8 w-12 rounded bg-slate-200" />
              <div className="h-3 w-24 rounded bg-slate-100 mt-2" />
            </div>
          ))}
        </div>

        <div className="rounded-3xl border border-[#c8dbdd]/70 bg-white/90 shadow-[0_18px_40px_-35px_rgba(4,84,88,0.5)] overflow-hidden">
          <div className="flex border-b border-[#c8dbdd]/60 p-2">
            <div className="h-10 flex-1 rounded-xl bg-slate-100 mr-2" />
            <div className="h-10 flex-1 rounded-xl bg-slate-100" />
          </div>

          <div className="p-4 sm:p-5 grid gap-4 sm:gap-5 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={`card-${i}`}
                className="rounded-[1.25rem] border border-[#c8dbdd]/80 bg-white p-4 sm:p-5 shadow-sm flex flex-col gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-full bg-slate-200" />
                    <div className="space-y-1">
                      <div className="h-3 w-20 rounded bg-slate-200" />
                      <div className="h-4 w-28 rounded bg-slate-200" />
                    </div>
                  </div>
                  <div className="h-5 w-16 rounded-full bg-slate-200" />
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 ring-1 ring-slate-100">
                  <div className="space-y-1">
                    <div className="h-3 w-10 rounded bg-slate-200" />
                    <div className="h-4 w-14 rounded bg-slate-200" />
                  </div>
                  <div className="space-y-1">
                    <div className="h-3 w-10 rounded bg-slate-200" />
                    <div className="h-4 w-12 rounded bg-slate-200" />
                  </div>
                </div>

                <div className="h-4 w-32 rounded bg-slate-200" />
                <div className="mt-auto h-9 w-full rounded-xl bg-slate-200" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
