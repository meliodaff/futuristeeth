"use client";

export default function PatientHomeSkeleton() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[linear-gradient(160deg,#fffdf3_0%,#f8fbfb_35%,#edf5f5_100%)] px-3 pb-28 pt-4 sm:px-6 sm:pt-6">
      <div className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-[#ffcd08]/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 top-24 h-56 w-56 rounded-full bg-[#045458]/15 blur-3xl" />

      <div className="relative mx-auto w-full max-w-md animate-pulse space-y-4 font-['Sora',_'Nunito_Sans',_sans-serif] md:max-w-4xl lg:max-w-7xl lg:grid lg:grid-cols-12 lg:gap-5 lg:space-y-0">
        <section className="rounded-[2rem] border border-white/70 bg-white/70 p-3 shadow-[0_18px_45px_-30px_rgba(4,84,88,0.45)] backdrop-blur-xl lg:col-span-7 xl:col-span-8">
          <div className="rounded-[1.5rem] bg-gradient-to-br from-[#045458] via-[#0a6b70] to-[#0b7f85] p-4 text-white">
            <div className="flex items-start justify-between gap-3">
              <div className="w-full max-w-[210px] space-y-2">
                <div className="h-3 w-32 rounded bg-white/35" />
                <div className="h-8 w-40 rounded bg-white/45" />
                <div className="h-4 w-44 rounded bg-white/30" />
              </div>
              <div className="h-12 w-12 shrink-0 rounded-2xl bg-white/30" />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-white/18 p-3 ring-1 ring-white/25">
                <div className="h-3 w-20 rounded bg-white/30" />
                <div className="mt-2 h-4 w-24 rounded bg-white/40" />
              </div>
              <div className="rounded-xl bg-white/18 p-3 ring-1 ring-white/25">
                <div className="h-3 w-14 rounded bg-white/30" />
                <div className="mt-2 h-4 w-24 rounded bg-white/40" />
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-[#b6d0d2]/70 bg-white/85 p-3 shadow-[0_18px_40px_-35px_rgba(4,84,88,0.5)] backdrop-blur lg:col-span-5 xl:col-span-4">
          <div className="mb-2 h-3 w-24 rounded bg-slate-200" />
          <div className="grid grid-cols-3 gap-2 lg:gap-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-2xl bg-slate-100 p-3 ring-1 ring-slate-200/60"
              >
                <div className="mx-auto h-9 w-9 rounded-xl bg-slate-200" />
                <div className="mx-auto mt-2 h-3 w-10 rounded bg-slate-200" />
              </div>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-2 gap-3 lg:col-span-5 xl:col-span-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm"
            >
              <div className="h-3 w-20 rounded bg-slate-200" />
              <div className="mt-3 h-8 w-12 rounded bg-slate-200" />
              <div className="mt-2 h-3 w-16 rounded bg-slate-100" />
            </div>
          ))}
        </section>

        <section className="rounded-3xl border border-[#c8dbdd]/90 bg-white/90 p-4 shadow-[0_16px_35px_-30px_rgba(4,84,88,0.45)] lg:col-span-7 xl:col-span-8">
          <div className="mb-3 flex items-center justify-between">
            <div className="h-3 w-20 rounded bg-slate-200" />
            <div className="h-5 w-20 rounded-full bg-slate-200" />
          </div>
          <div className="h-6 w-36 rounded bg-slate-200" />
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <div className="h-8 rounded-xl bg-slate-100" />
            <div className="h-8 rounded-xl bg-slate-100" />
          </div>
        </section>

        <section className="rounded-3xl border border-white/75 bg-white/90 p-2 shadow-[0_20px_50px_-36px_rgba(15,23,42,0.45)] lg:col-span-12">
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#eaf2f2] p-1">
            <div className="h-10 rounded-xl bg-white" />
            <div className="h-10 rounded-xl bg-slate-100" />
          </div>
          <div className="space-y-3 p-2 pt-3 sm:p-3 sm:pt-4">
            {[1, 2].map((i) => (
              <div key={i} className="h-24 rounded-2xl bg-slate-100" />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
