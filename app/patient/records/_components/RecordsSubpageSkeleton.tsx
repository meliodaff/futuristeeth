import MobilePageShell from "./MobilePageShell";

type Props = {
  title?: string;
  subtitle?: string;
};

export default function RecordsSubpageSkeleton({ title, subtitle }: Props) {
  return (
    <div className="max-w-full overflow-x-clip">
      <MobilePageShell
        id="patient-records-subpage-loading-shell"
        consumeTransitionDirection={false}
        className="relative min-h-screen max-w-full overflow-x-hidden bg-[linear-gradient(160deg,#fffdf3_0%,#f8fbfb_35%,#edf5f5_100%)] p-4 font-['Sora',_'Nunito_Sans',_sans-serif] sm:p-6 lg:p-8"
      >
        <div className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-[#ffcd08]/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 top-24 h-56 w-56 rounded-full bg-[#045458]/20 blur-3xl" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 overflow-hidden bg-[#045458]/10">
          <div className="h-full w-1/3 animate-[pulse_1.1s_ease-in-out_infinite] rounded-r-full bg-[#045458]/40" />
        </div>

        <div className="relative mx-auto w-full max-w-5xl min-w-0 space-y-6 overflow-x-hidden sm:space-y-8">
          <div className="animate-pulse space-y-2">
            <div className="h-3 w-28 rounded bg-[#c8dbdd]" />
            <div className="h-8 w-60 rounded bg-slate-200" />
            {title ? (
              <div className="h-4 w-56 rounded bg-slate-100" />
            ) : null}
            <div className="h-4 w-full max-w-xl rounded bg-slate-100" />
            {subtitle ? (
              <div className="h-3 w-52 rounded bg-slate-100" />
            ) : null}
          </div>

          <div className="grid gap-2 sm:flex sm:flex-wrap">
            <div className="h-10 w-36 animate-pulse rounded-xl bg-white ring-1 ring-[#c8dbdd]" />
            <div className="h-10 w-40 animate-pulse rounded-xl bg-slate-200" />
          </div>

          <div className="animate-pulse rounded-2xl border border-[#c8dbdd]/70 bg-white/80 p-4 shadow-sm backdrop-blur sm:p-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="h-10 rounded-xl bg-slate-100" />
              <div className="h-10 rounded-xl bg-slate-100" />
              <div className="h-10 rounded-xl bg-slate-100" />
            </div>
            <div className="mt-3 h-3 w-48 rounded bg-slate-100" />
          </div>

          <div className="grid w-full min-w-0 grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="animate-pulse rounded-[1.25rem] border border-[#c8dbdd]/80 bg-white/75 p-4 shadow-sm sm:p-5"
              >
                <div className="h-3 w-24 rounded bg-slate-200" />
                <div className="mt-2 h-5 w-2/3 rounded bg-slate-200" />
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="h-12 rounded-xl bg-slate-100" />
                  <div className="h-12 rounded-xl bg-slate-100" />
                </div>
                <div className="mt-4 space-y-2">
                  <div className="h-3 w-full rounded bg-slate-100" />
                  <div className="h-3 w-5/6 rounded bg-slate-100" />
                  <div className="h-3 w-3/4 rounded bg-slate-100" />
                </div>
                <div className="mt-4 h-2 w-1/2 rounded-full bg-[#c8dbdd]/70" />
              </div>
            ))}
          </div>
        </div>
      </MobilePageShell>
    </div>
  );
}
