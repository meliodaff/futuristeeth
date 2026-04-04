import React from "react";
import Image from "next/image";
const LeftPartBranding = () => {
  return (
    <div className="relative hidden overflow-hidden lg:flex lg:w-1/2 bg-[radial-gradient(circle_at_45%_45%,#1f7a70_0%,#045458_62%,#03484a_100%)] flex-col justify-center items-center p-12 text-center">
      <div className="pointer-events-none absolute inset-0 opacity-35 [background:radial-gradient(circle_at_22%_34%,#7ff7ed3b_0%,transparent_40%),radial-gradient(circle_at_84%_60%,#2a8e7f50_0%,transparent_42%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.14] [background:conic-gradient(from_220deg_at_50%_50%,#ffffff00_0deg,#82f4ef33_95deg,#ffffff00_180deg,#9ecfff2f_260deg,#ffffff00_360deg)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.1] [background-size:32px_32px] [background-image:linear-gradient(135deg,#ffffff1a_10%,transparent_10%,transparent_50%,#ffffff1a_50%,#ffffff1a_60%,transparent_60%,transparent)]" />
      <div className="pointer-events-none absolute -left-20 top-16 h-56 w-56 rounded-full border border-[#a0f3ee44]" />
      <div className="pointer-events-none absolute -right-10 bottom-16 h-36 w-36 rounded-[1.8rem] border border-[#ffe08a4f]" />
      <div className="pointer-events-none absolute right-16 top-24 h-9 w-9 rotate-12 rounded-lg border border-[#ffcd0860]" />

      <div className="relative z-10 mx-auto flex max-w-xl flex-col items-center text-center">
        <div className="mb-1 flex items-center justify-center">
          <Image
            src="/futuristeeth-logo-2.png"
            alt="Futuristeeth logo"
            width={220}
            height={220}
            priority
            className="h-48 w-48 object-contain object-center drop-shadow-[0_10px_20px_#022f316e]"
          />
        </div>
        <h1 className="mb-3 mt-0 text-5xl font-black uppercase tracking-wide text-[#ffcd08] drop-shadow-[0_0_8px_#ffd84a26]">
          Futuristeeth
        </h1>
        <p className="mb-3 text-[#d9edf1] text-lg font-semibold">
          Your Smile, Our Priority
        </p>
        <p className="max-w-xs text-sm leading-relaxed text-[#c2dbe0]">
          Schedule appointments, access your dental records, and manage your
          oral health journey with ease.
        </p>

        <div className="mt-8 rounded-full border border-[#4bf1ed80] bg-[#0b6364d0] px-5 py-2 text-[0.68rem] font-bold uppercase tracking-[0.2em] text-[#d2e3e4]">
          Trusted Dental Experience
        </div>
      </div>
    </div>
  );
};

export default LeftPartBranding;
