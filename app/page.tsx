import Link from "next/link";
import { Montserrat, Orbitron } from "next/font/google";
import type { ReactNode } from "react";
import { ViberActionButton } from "./_components/ViberActionButton";

// Separate font variables let us tune heading/body typography independently.
const headingFont = Orbitron({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-heading",
});

const bodyFont = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-body",
});

// Shared item model used by cards that display an icon + title (+ optional description).
type IconItem = {
  title: string;
  description?: string;
  mediaSrc?: string;
  icon: ReactNode;
};

type NavItem = {
  label: string;
  href: string;
};

type ContactItem = {
  label: string;
  value: string;
  valueHref?: string;
  href: string;
  note: string;
  icon: ReactNode;
  actions?: Array<{
    label: string;
    href: string;
    variant: "solid" | "outline";
  }>;
};

// Top navigation links for single-page sections.
const navItems: NavItem[] = [
  { label: "Home", href: "#home" },
  { label: "About", href: "#about" },
  { label: "Services", href: "#services" },
  { label: "Contact", href: "#contact" },
];

// Contact shortcuts used in the footer to make the map section easier to act on.
const contactItems: ContactItem[] = [
  {
    label: "Email us",
    value: "futuristeeth.dentalclinic0708@gmail.com",
    valueHref: "mailto:futuristeeth.dentalclinic0708@gmail.com",
    href: "mailto:futuristeeth.dentalclinic0708@gmail.com",
    note: "Send inquiries, documents, or follow-up details.",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M4 4h16v16H4z" />
        <path d="m4 7 8 6 8-6" />
      </svg>
    ),
  },
  {
    label: "Mobile",
    value: "0936 032 9467",
    valueHref: "tel:+639360329467",
    href: "tel:+639360329467",
    note: "",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.33 1.79.63 2.64a2 2 0 0 1-.45 2.11L8 9.99a16 16 0 0 0 6 6l1.52-1.29a2 2 0 0 1 2.11-.45c.85.3 1.74.5 2.64.63A2 2 0 0 1 22 16.92Z" />
      </svg>
    ),
    actions: [
      { label: "Call", href: "tel:+639360329467", variant: "solid" },
      {
        label: "Viber",
        href: "viber://chat?number=%2B639360329467",
        variant: "outline",
      },
    ],
  },
  {
    label: "Landline",
    value: "(02) 8371 2957",
    valueHref: "tel:+63283712957",
    href: "tel:+63283712957",
    note: "",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M6 2h12v20H6z" />
        <path d="M10 18h4" />
      </svg>
    ),
    actions: [{ label: "Call", href: "tel:+63283712957", variant: "solid" }],
  },
];

// About section value cards.
const values: IconItem[] = [
  {
    title: "Passion",
    description: "We treat every patient with genuine care and compassion.",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-7 w-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 21s-7-4.35-9.5-8C.2 9.44 2.25 5 6.5 5A5.4 5.4 0 0 1 12 8a5.4 5.4 0 0 1 5.5-3C21.75 5 23.8 9.44 21.5 13c-2.5 3.65-9.5 8-9.5 8Z" />
      </svg>
    ),
  },
  {
    title: "Excellence",
    description: "Committed to delivering the highest quality dental services.",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-7 w-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="8" r="4" />
        <path d="m8.5 12.5-1 8 4.5-2 4.5 2-1-8" />
      </svg>
    ),
  },
  {
    title: "Proficiency",
    description: "Experienced team with advanced dental expertise.",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-7 w-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="8" cy="9" r="3" />
        <circle cx="16" cy="9" r="3" />
        <path d="M2.5 20a5.5 5.5 0 0 1 11 0" />
        <path d="M10.5 20a5.5 5.5 0 0 1 11 0" />
      </svg>
    ),
  },
  {
    title: "Trust",
    description: "Your oral health and safety are always our top priorities.",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-7 w-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 3 5 6v6c0 4.9 3.2 7.8 7 9 3.8-1.2 7-4.1 7-9V6l-7-3Z" />
      </svg>
    ),
  },
];

// Services grid cards.
const services: IconItem[] = [
  {
    title: "Braces",
    mediaSrc: "/braces1.mp4",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <circle cx="12" cy="12" r="8" />
        <path d="M8.5 12h7" />
        <path d="M9.5 9.5h5" />
        <path d="M9.5 14.5h5" />
      </svg>
    ),
  },
  {
    title: "Dentures",
    mediaSrc: "/dentures.mp4",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M6 12a6 6 0 0 1 12 0" />
        <path d="M7 12v2a5 5 0 0 0 10 0v-2" />
        <path d="M9 12v2" />
        <path d="M12 12v2" />
        <path d="M15 12v2" />
      </svg>
    ),
  },
  {
    title: "Root Canal Treatment",
    mediaSrc: "/root-canal.mp4",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M9 4h6" />
        <path d="M8 4c0 4 2 7 2 11a2 2 0 1 0 4 0c0-4 2-7 2-11" />
        <path d="M7 9h10" />
      </svg>
    ),
  },
  {
    title: "Composite Direct Veneers",
    mediaSrc: "/veeners.mp4",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M4 14c3-2 5-2 8 0 3 2 5 2 8 0" />
        <path d="M6 10h12" />
        <path d="M8 6h8" />
      </svg>
    ),
  },
  {
    title: "Jacket Crowns",
    mediaSrc: "/tooth-colored-2.mp4",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="m4 8 3 2 5-5 5 5 3-2v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V8Z" />
      </svg>
    ),
  },
  {
    title: "Tooth-Colored Dental Filling",
    mediaSrc: "/jacket-crowns.mp4",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="m6 6 12 12" />
        <path d="M18 6 6 18" />
        <circle cx="12" cy="12" r="8" />
      </svg>
    ),
  },
  {
    title: "Dental Cleaning / Oral Prophylaxis",
    mediaSrc: "/gingival33.mp4",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M3 12h12" />
        <path d="m10 7 5 5-5 5" />
        <path d="M19 6v12" />
      </svg>
    ),
  },
  {
    title: "Simple & Surgical Tooth Removal",
    mediaSrc: "/final-surgical.mp4",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M13 3 6 13h5l-1 8 7-10h-5l1-8Z" />
      </svg>
    ),
  },
];

// Reused hover/elevation treatment for the About cards.
const cardHoverClass =
  "group relative overflow-hidden rounded-3xl border border-[#2eb4a5a6] bg-[#0b6364d0] p-7 shadow-[0_10px_40px_-22px_#021f20] transition-all duration-500 hover:-translate-y-2 hover:border-[#4bf1ed] hover:shadow-[0_24px_68px_-26px_#14d9dd]";

// Reused shape and interaction style for primary/secondary CTA buttons.
const actionButtonClass =
  "inline-flex items-center justify-center rounded-full px-7 py-3 text-base font-extrabold transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_38px_-18px_#0d2b2d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a5458]";

const clinicAddress =
  "T-009 2nd Floor, Sta. Monica Shop and Ride, Quirino Highway, Novaliches Bayan, Quezon City, Philippines, 1123";

const clinicMapSrc = `https://www.google.com/maps?q=${encodeURIComponent(clinicAddress)}&output=embed`;

// Shared heading block for major sections to keep spacing/scale consistent.
function SectionHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <>
      <h2 className="text-center text-3xl font-extrabold tracking-tight text-[#ffcd08] sm:text-4xl md:text-[2.6rem] [font-family:var(--font-heading)]">
        {title}
      </h2>
      <div className="mx-auto mt-5 h-1 w-28 rounded-full bg-[#44e7df]" />
      <p className="mx-auto mt-8 max-w-3xl text-center text-sm font-medium leading-7 text-[#d2e3e4] md:text-base">
        {subtitle}
      </p>
    </>
  );
}

// Card UI for clinic values in the About section.
function ValueCard({ item, index }: { item: IconItem; index: number }) {
  return (
    <article
      className={cardHoverClass}
      style={{ animationDelay: `${index * 100}ms` }}
    >
      <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#26cfc630] blur-2xl transition-all duration-500 group-hover:scale-125" />
      <div className="pointer-events-none absolute inset-0 translate-y-full bg-[linear-gradient(160deg,transparent_0%,#65eeed22_50%,transparent_100%)] transition-transform duration-700 group-hover:translate-y-0" />
      <div className="relative mb-6 h-[4.2rem] w-[4.2rem]">
        <div className="pointer-events-none absolute -inset-1 rounded-[1.25rem] bg-[radial-gradient(circle_at_20%_20%,#fff8bf70_0%,transparent_62%)]" />
        <div className="pointer-events-none absolute -right-1 -top-1 h-3 w-3 rounded-full bg-white/70 blur-[0.6px]" />
        <div className="pointer-events-none absolute -left-1 bottom-1 h-2.5 w-2.5 rounded-full bg-[#3fe7de]/70" />
        <div className="relative flex h-full w-full items-center justify-center rounded-[1.2rem] border border-[#ffe3809e] bg-[linear-gradient(145deg,#ffe36f_0%,#ffcd08_58%,#f3b300_100%)] text-[#0b5759] shadow-[0_0_0_6px_#ffcd081f,0_16px_30px_-18px_#f2ba00] transition-all duration-500 group-hover:-translate-y-1 group-hover:scale-110 group-hover:rotate-6">
          <div className="pointer-events-none absolute inset-0 rounded-[1.2rem] bg-[radial-gradient(circle_at_30%_22%,#ffffff8f_0%,transparent_50%)]" />
          <div className="relative z-10 drop-shadow-[0_6px_10px_#e39e002d]">
            {item.icon}
          </div>
        </div>
      </div>
      <h3 className="mb-4 text-[1.65rem] font-extrabold tracking-tight text-[#ecf4f5] md:text-[1.8rem]">
        {item.title}
      </h3>
      <p className="text-[0.95rem] font-medium leading-7 text-[#b9d2d3] md:text-base">
        {item.description}
      </p>
    </article>
  );
}

// Card UI for service offerings.
function ServiceCard({ item, index }: { item: IconItem; index: number }) {
  return (
    <article
      className="group overflow-hidden rounded-3xl border border-[#209998] bg-[#0a5d5f] transition-all duration-500 hover:-translate-y-2 hover:border-[#4bf1ed] hover:shadow-[0_24px_66px_-26px_#22d3d3]"
      style={{ animationDelay: `${index * 80}ms` }}
    >
      <div
        className={`relative grid aspect-[4/3] place-items-center ${
          index % 2 === 0
            ? "bg-[linear-gradient(145deg,#3a8ea9_0%,#1e667d_100%)]"
            : "bg-[linear-gradient(145deg,#7ba56f_0%,#4f7f46_100%)]"
        }`}
      >
        {item.mediaSrc ? (
          <video
            className="h-full w-full object-cover object-center"
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
          >
            <source src={item.mediaSrc} type="video/mp4" />
          </video>
        ) : (
          <p className="w-full bg-[#032f3340] p-3 text-center text-2xl font-black text-white">
            Service Image
          </p>
        )}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,#ffffff2a_0%,transparent_58%)]" />
        <div className="pointer-events-none absolute -inset-y-full left-0 w-full rotate-12 bg-[linear-gradient(90deg,transparent_0%,#ffffff26_50%,transparent_100%)] transition-all duration-700 group-hover:translate-y-[180%]" />
      </div>
      <div className="p-6">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ffcd08] text-[#0b5658] shadow-[0_0_0_5px_#ffcd081f] transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6">
          {item.icon}
        </div>
        <h3 className="mb-2 text-lg font-extrabold leading-tight text-[#ecf5f5] md:text-xl">
          {item.title}
        </h3>
        <p className="text-[0.92rem] font-medium leading-6 text-[#b8d1d2] md:text-[0.95rem]">
          Personalized treatment plans designed to improve comfort, health, and
          long-term confidence in your smile.
        </p>
      </div>
    </article>
  );
}

// Sticky top navigation with section links and a booking CTA.
function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-[#1f7b70] bg-[#045458]/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6 sm:py-4 md:py-5">
        <Link
          href="#home"
          className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-extrabold uppercase tracking-wide text-[#ffcd08] transition-all duration-300 hover:drop-shadow-[0_0_10px_#ffd84a] [font-family:var(--font-heading)]"
        >
          Futuristeeth
        </Link>

        <nav className="hidden items-center gap-6 md:gap-8 md:flex">
          {navItems.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="relative text-xs md:text-sm font-bold text-[#d2e5e6] transition-colors duration-300 hover:text-white after:absolute after:-bottom-1 after:left-0 after:h-[2px] after:w-full after:origin-left after:scale-x-0 after:bg-[#44e7df] after:transition-transform after:duration-300 hover:after:scale-x-100"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <Link
          href="/login"
          className={`${actionButtonClass} bg-[#ffcd08] text-[#084244] hover:bg-[#ffe05a] focus-visible:ring-[#ffcd08] px-3 py-1.5 text-xs sm:px-5 sm:py-2 sm:text-sm md:px-6 md:py-3 md:text-base`}
        >
          <span className="sm:hidden">Book</span>
          <span className="hidden sm:inline">Book Appointment</span>
        </Link>
      </div>
    </header>
  );
}

// Hero section with the core message and primary actions.
function HeroSection() {
  return (
    <section
      id="home"
      data-reveal
      className="section-enter section-enter-delay-1 scroll-mt-24 relative min-h-[78vh] overflow-hidden border-b border-[#1f7b70] bg-[radial-gradient(circle_at_45%_45%,#1f7a70_0%,#045458_62%,#03484a_100%)]"
    >
      <div className="pointer-events-none absolute inset-0 opacity-26 [background:conic-gradient(from_210deg_at_50%_50%,#ffffff00_0deg,#82f4ef33_95deg,#ffffff00_180deg,#9ecfff2f_260deg,#ffffff00_360deg)] motion-safe:animate-[spin_38s_linear_infinite]" />
      <div className="pointer-events-none absolute inset-0 opacity-15 [background:radial-gradient(circle_at_22%_34%,#7ff7ed3b_0%,transparent_40%),radial-gradient(circle_at_84%_60%,#afd5ff2f_0%,transparent_42%)] motion-safe:animate-pulse" />
      <div className="pointer-events-none absolute inset-0 opacity-35 [background:linear-gradient(140deg,transparent_0%,transparent_45%,#2a8e7f50_100%)]" />
      <div className="pointer-events-none absolute left-[12%] top-[34%] h-20 w-20 rounded-full border border-[#a0f3ee44] motion-safe:animate-[ping_9s_cubic-bezier(0,0,0.2,1)_infinite]" />
      <div className="pointer-events-none absolute right-[20%] top-[18%] h-16 w-16 rounded-xl border border-[#ffe27d4d] motion-safe:animate-[pulse_5s_ease-in-out_infinite]" />
      <div className="pointer-events-none absolute right-[13%] top-[56%] h-12 w-12 rounded-full border border-[#89d9ff42] motion-safe:animate-[bounce_6.5s_ease-in-out_infinite]" />
      <div className="pointer-events-none absolute -left-4 top-12 h-16 w-16 rounded-full border-2 border-[#ffcd08]/35" />
      <div className="pointer-events-none absolute right-14 top-28 h-10 w-10 rotate-12 rounded-xl border-2 border-[#ffcd08]/50" />

      <div className="relative mx-auto grid w-full max-w-6xl gap-6 px-4 py-12 sm:gap-8 sm:px-6 sm:py-20 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-12 lg:py-28">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.24em] text-[#35e3e7] sm:mb-4 sm:text-sm md:text-base">
            Futuristeeth
          </p>
          <h1 className="mb-3 text-[1.75rem] font-black leading-tight text-[#ffcd08] sm:mb-5 sm:text-4xl md:text-5xl [font-family:var(--font-heading)]">
            Your Key to
            <span className="mt-1 block text-[#ecf5f5] sm:mt-2">
              Future Health!
            </span>
          </h1>
          <p className="mb-3 text-sm font-semibold leading-relaxed text-[#deeded] sm:mb-6 sm:text-base md:text-lg">
            We treat you with passion, ensuring high-quality service through
            excellence and proficiency.
          </p>
          <p className="mb-5 text-xs font-bold text-[#11d4db] sm:mb-8 sm:text-sm md:text-base">
            Your oral health is our top priority.
          </p>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-3 md:gap-4">
            <Link
              href="/login"
              className={`${actionButtonClass} w-full px-4 py-2 text-xs bg-[#ffcd08] text-[#064245] hover:bg-[#ffe05a] focus-visible:ring-[#ffcd08] sm:w-auto sm:px-6 sm:py-3 sm:text-sm md:text-base`}
            >
              Book Appointment
            </Link>
            <Link
              href="#contact"
              className={`${actionButtonClass} w-full px-4 py-2 text-xs border-2 border-[#14d9dd] text-[#14d9dd] hover:bg-[#14d9dd] hover:text-[#0b5054] focus-visible:ring-[#14d9dd] sm:w-auto sm:px-6 sm:py-3 sm:text-sm md:text-base`}
            >
              Contact Us
            </Link>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-2xl lg:max-w-none">
          <div className="absolute -inset-5 sm:-inset-7 rounded-[2rem] bg-[#2ae4ea29] blur-2xl" />
          <div className="group relative grid aspect-[16/10] min-h-[12rem] sm:min-h-[15rem] md:min-h-[18rem] lg:min-h-[21rem] place-items-center overflow-hidden rounded-[1.25rem] sm:rounded-[1.85rem] border border-[#62ecf191] bg-[linear-gradient(135deg,#5ea8ef_0%,#3d7ecf_48%,#8cb9ee_100%)] shadow-[0_10px_30px_-18px_#0f1314] sm:shadow-[0_26px_78px_-28px_#0f1314] transition-all duration-500 hover:-translate-y-1 hover:shadow-[0_20px_60px_-24px_#101819] sm:hover:shadow-[0_30px_88px_-28px_#101819] lg:origin-left lg:scale-[1.03]">
            <div className="pointer-events-none absolute -inset-y-full left-0 w-full rotate-12 bg-[linear-gradient(90deg,transparent_0%,#ffffff38_50%,transparent_100%)] transition-all duration-700 group-hover:translate-y-[200%]" />
            <div className="pointer-events-none absolute inset-0 opacity-65 [background:radial-gradient(circle_at_78%_26%,#eaf7ff88_0%,transparent_44%),radial-gradient(circle_at_18%_82%,#8ff3ff52_0%,transparent_40%)]" />
            <video
              className="h-full w-full object-cover object-top"
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
            >
              <source src="/landing-final.mp4" type="video/mp4" />
            </video>
          </div>
        </div>
      </div>
    </section>
  );
}

// Landing page composition: background effects, content sections, and footer.
export default function Home() {
  return (
    <>
      <div
        className={`${headingFont.variable} ${bodyFont.variable} page-enter relative isolate min-h-screen overflow-hidden bg-[#035b5d] text-[14px] text-[#d6e6e7] md:text-[15px] [font-family:var(--font-body)]`}
      >
        {/* Decorative background layers */}
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute inset-0 opacity-[0.22] [background:radial-gradient(circle_at_14%_18%,#6ff4ee24_0%,transparent_35%),radial-gradient(circle_at_85%_26%,#ffe27a1f_0%,transparent_33%),radial-gradient(circle_at_52%_86%,#8bc8ff22_0%,transparent_38%)]" />
          <div className="background-aurora absolute inset-[-25%] opacity-[0.13] [background:conic-gradient(from_45deg_at_50%_50%,#61f3ea00_0deg,#64ecf240_120deg,#ffe17f2b_210deg,#4ca8ff2f_300deg,#61f3ea00_360deg)]" />
          <div className="background-aurora-delay absolute inset-[-20%] opacity-[0.1] [background:radial-gradient(circle_at_30%_20%,#8ef9f44a_0%,transparent_34%),radial-gradient(circle_at_72%_66%,#8cc9ff45_0%,transparent_36%)]" />
          <div className="absolute -left-36 -top-28 h-[34rem] w-[34rem] rounded-full bg-[#19d4d423] blur-3xl motion-safe:animate-pulse" />
          <div className="absolute right-[-11rem] top-[18%] h-[28rem] w-[28rem] rounded-full bg-[#ffcd081e] blur-3xl motion-safe:animate-[spin_36s_linear_infinite]" />
          <div className="absolute bottom-[-10rem] left-[22%] h-[26rem] w-[26rem] rounded-full bg-[#24d8cf1f] blur-3xl motion-safe:animate-[spin_42s_linear_infinite_reverse]" />
          <div className="background-float absolute left-[8%] top-[10%] h-36 w-36 rounded-full border border-[#b6e7e632]" />
          <div className="background-float-delay absolute bottom-[12%] right-[7%] h-28 w-28 rounded-[1.75rem] border border-[#ffd84c4d]" />
          <div className="background-float absolute right-[20%] top-[62%] h-16 w-16 rounded-lg border border-[#7deff24f]" />
          <div className="absolute inset-0 opacity-[0.06] [background:linear-gradient(125deg,transparent_0%,transparent_43%,#58d8d728_50%,transparent_57%,transparent_100%)] motion-safe:animate-[pulse_7s_ease-in-out_infinite]" />
          <div className="absolute inset-0 opacity-[0.05] [background-size:34px_34px] [background-image:linear-gradient(135deg,#ffffff1a_10%,transparent_10%,transparent_50%,#ffffff1a_50%,#ffffff1a_60%,transparent_60%,transparent)]" />
          <div className="absolute inset-0 opacity-[0.03] [background-size:2px_2px] [background-image:radial-gradient(#ffffff_0.75px,transparent_0.75px)]" />
        </div>

        {/* Site header */}
        <Header />

        {/* Main content sections */}
        <main>
          {/* Hero */}
          <HeroSection />

          {/* About */}
          <section
            id="about"
            data-reveal
            className="section-enter section-enter-delay-2 scroll-mt-24 relative border-b border-[#1f7b70] bg-[linear-gradient(180deg,#075c5f_0%,#045457_100%)]"
          >
            <div className="pointer-events-none absolute inset-0 opacity-30 [background-size:52px_52px] [background-image:linear-gradient(135deg,#26a88f26_9%,transparent_10%,transparent_50%,#26a88f26_51%,#26a88f26_59%,transparent_60%,transparent)]" />
            <div className="relative mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-20 md:py-24">
              <SectionHeading
                title="About Us"
                subtitle="At Futuristeeth Dental Clinic, we combine cutting-edge technology with compassionate care to deliver exceptional dental services."
              />

              <div className="mt-12 sm:mt-16 grid gap-4 sm:gap-6 md:gap-7 md:grid-cols-2 lg:grid-cols-4">
                {values.map((value, index) => (
                  <ValueCard key={value.title} item={value} index={index} />
                ))}
              </div>

              <article className="group relative mt-12 sm:mt-20 md:mt-24 overflow-hidden rounded-[2rem] border border-[#4ac4ad66] bg-[linear-gradient(155deg,#1f8a81_0%,#166b67_58%,#125d61_100%)] px-6 py-10 sm:px-8 sm:py-14 md:px-14 md:py-16 shadow-[0_26px_64px_-34px_#0a2f30] transition-all duration-500 hover:-translate-y-1 hover:border-[#73e9d8a3] hover:shadow-[0_34px_82px_-38px_#0a3335]">
                <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-[#7bece722] blur-3xl transition-all duration-500 group-hover:scale-110" />
                <div className="pointer-events-none absolute -left-20 -bottom-20 h-56 w-56 rounded-full bg-[#ffe3811f] blur-3xl transition-all duration-500 group-hover:scale-110" />
                <div className="pointer-events-none absolute inset-0 opacity-[0.09] [background-size:44px_44px] [background-image:linear-gradient(135deg,#b7efe92b_11%,transparent_11%,transparent_50%,#b7efe92b_50%,#b7efe92b_61%,transparent_61%,transparent)]" />
                <div className="relative mx-auto h-1 w-24 rounded-full bg-gradient-to-r from-[#7bece7] via-[#ffe06f] to-[#7bece7]" />
                <h3 className="mt-6 text-center text-3xl font-extrabold tracking-tight text-[#ffda1f] sm:text-4xl md:text-[2.35rem] [font-family:var(--font-heading)]">
                  Our Philosophy
                </h3>
                <p className="mx-auto mt-6 max-w-4xl text-center text-base font-medium leading-8 text-[#d9e8e9] md:text-[1.15rem] md:leading-9">
                  We believe exceptional dental care goes beyond treating teeth.
                  It is about creating healthy, confident smiles that last a
                  lifetime.
                </p>
              </article>
            </div>
          </section>

          {/* Services */}
          <section
            id="services"
            data-reveal
            className="section-enter section-enter-delay-3 scroll-mt-24 border-b border-[#1f7b70] bg-[linear-gradient(180deg,#035d60_0%,#045154_100%)]"
          >
            <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16 md:py-20">
              <SectionHeading
                title="Our Services"
                subtitle="Comprehensive dental care solutions tailored to your unique needs, delivered with precision and care."
              />

              <div className="mt-10 sm:mt-12 md:mt-14 grid gap-4 sm:gap-5 md:gap-6 md:grid-cols-2 lg:grid-cols-4">
                {services.map((service, index) => (
                  <ServiceCard
                    key={service.title}
                    item={service}
                    index={index}
                  />
                ))}
              </div>

              <p className="mt-8 sm:mt-10 text-center text-xs sm:text-sm font-medium text-[#a9c6c7] md:text-base">
                All services performed with state-of-the-art equipment and
                sterilization protocols.
              </p>
            </div>
          </section>

          {/* Call to action */}
          <section
            data-reveal
            className="section-enter section-enter-delay-4 relative isolate overflow-hidden border-b border-[#1f7b70] bg-[radial-gradient(circle_at_top,#2f8a72_0%,#1a6a66_46%,#0d5759_100%)] px-4 py-12 sm:px-6 sm:py-20"
          >
            <div className="pointer-events-none absolute inset-0 opacity-[0.14] [background:radial-gradient(circle_at_14%_22%,#9cf6ef55_0%,transparent_38%),radial-gradient(circle_at_86%_66%,#ffd95a36_0%,transparent_40%)]" />
            <div className="pointer-events-none absolute -left-14 top-10 h-40 w-40 rounded-full border border-[#8cf3ea57]" />
            <div className="pointer-events-none absolute bottom-14 right-6 h-28 w-28 rounded-[1.6rem] border border-[#ffe06f5e]" />

            <div className="mx-auto w-full max-w-6xl">
              <div className="group relative overflow-hidden rounded-[1.5rem] border border-[#9cab3f] bg-[linear-gradient(135deg,#136766f0_0%,#105b5bf2_55%,#0d4f52f0_100%)] p-6 sm:rounded-[2.25rem] sm:p-8 md:p-12 lg:p-14 transition-all duration-500 hover:-translate-y-1 hover:border-[#bfcd62] hover:shadow-[0_30px_78px_-34px_#0d2d2f]">
                <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#83efe72b] blur-3xl transition-transform duration-700 group-hover:scale-110" />
                <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-[#ffd95b29] blur-3xl transition-transform duration-700 group-hover:scale-110" />
                <div className="pointer-events-none absolute inset-0 opacity-[0.1] [background-size:42px_42px] [background-image:linear-gradient(135deg,#c0f0ea2f_10%,transparent_10%,transparent_50%,#c0f0ea2f_50%,#c0f0ea2f_60%,transparent_60%,transparent)]" />

                <div className="relative mx-auto max-w-5xl">
                  <p className="text-center text-[0.68rem] font-extrabold uppercase tracking-[0.33em] text-[#7df0ea] sm:text-xs">
                    Smile Transformation Starts Here
                  </p>

                  <h2 className="mt-3 text-center text-2xl font-black text-[#ffcd08] sm:mt-5 sm:text-3xl md:text-4xl lg:text-[2.7rem] [font-family:var(--font-heading)]">
                    Your Key to Future Health!
                  </h2>

                  <p className="mx-auto mt-4 max-w-4xl text-center text-sm font-medium leading-relaxed text-[#d4e4e5] sm:mt-6 sm:text-base md:text-lg">
                    Take the first step towards a healthier, brighter smile.
                    Book your appointment today and experience world-class
                    dental care.
                  </p>

                  <div className="mx-auto mt-6 grid max-w-3xl gap-2 text-center sm:mt-8 sm:grid-cols-3 sm:gap-3">
                    <span className="rounded-full border border-[#8feee66e] bg-[#0f65688f] px-4 py-2 text-[0.72rem] font-extrabold uppercase tracking-[0.16em] text-[#d8f5f3] sm:text-xs">
                      Licensed Specialists
                    </span>
                    <span className="rounded-full border border-[#ffe07d73] bg-[#0f65688f] px-4 py-2 text-[0.72rem] font-extrabold uppercase tracking-[0.16em] text-[#d8f5f3] sm:text-xs">
                      Modern Equipment
                    </span>
                    <span className="rounded-full border border-[#8feee66e] bg-[#0f65688f] px-4 py-2 text-[0.72rem] font-extrabold uppercase tracking-[0.16em] text-[#d8f5f3] sm:text-xs">
                      Patient-First Care
                    </span>
                  </div>

                  <div className="mt-8 flex items-center justify-center sm:mt-10">
                    <Link
                      href="/login"
                      className={`${actionButtonClass} w-full sm:w-auto px-6 py-3 text-sm sm:px-9 sm:py-3.5 sm:text-base md:text-lg bg-[linear-gradient(135deg,#ffe05a_0%,#ffcd08_48%,#f2b800_100%)] text-[#0a4e50] hover:shadow-[0_24px_58px_-25px_#f1c300] focus-visible:ring-[#ffcd08]`}
                    >
                      Book Your Appointment
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </main>

        {/* Contact footer */}
        <footer
          id="contact"
          data-reveal
          className="section-enter section-enter-delay-4 scroll-mt-24 bg-[radial-gradient(circle_at_bottom,#023b40_0%,#02484d_45%,#024f53_100%)] px-6 py-16"
        >
          <div className="mx-auto grid w-full max-w-7xl gap-8 border-b border-[#1f7b70] pb-8 sm:gap-12 sm:pb-12 lg:grid-cols-[0.84fr_1.16fr] lg:items-start lg:gap-16">
            <div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-black uppercase text-[#ffcd08] [font-family:var(--font-heading)]">
                Futuristeeth
              </h2>
              <p className="mt-3 sm:mt-6 max-w-xl text-sm sm:text-base font-medium leading-relaxed text-[#d6e6e7] md:text-lg">
                Your trusted partner in achieving optimal oral health. Reach us
                quickly, choose your preferred channel, and book with
                confidence.
              </p>

              <div className="mt-5 rounded-2xl border border-[#2d8780] bg-[#0a5c5e] p-4 sm:mt-6">
                <p className="text-[0.68rem] font-extrabold uppercase tracking-[0.22em] text-[#7df0ea]">
                  Address
                </p>
                <p className="mt-2 text-sm font-semibold leading-7 text-white sm:text-base">
                  T-009 2nd Floor, Sta. Monica Shop and Ride, Quirino Highway,
                  Novaliches Bayan, Quezon City, Philippines, 1123
                </p>
              </div>

              <div className="mt-6 grid gap-3 sm:mt-8 lg:grid-cols-2">
                {contactItems.map((item) => (
                  <div
                    key={item.label}
                    className={`group flex flex-col gap-4 rounded-2xl border border-[#2d8780] bg-[#0a5c5e] p-4 text-left transition-all duration-300 hover:-translate-y-1 hover:border-[#5fe9e1] hover:bg-[#0d686a] hover:shadow-[0_18px_38px_-22px_#0a2f30] lg:flex-row lg:items-center lg:justify-between lg:gap-5${
                      item.label === "Email us" ? " lg:col-span-2" : ""
                    }`}
                  >
                    <div className="flex items-start gap-3 lg:flex-1">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ffcd08] text-[#0a4f51] shadow-[0_0_0_4px_#ffcd081a] transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3">
                        {item.icon}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[0.68rem] font-extrabold uppercase tracking-[0.22em] text-[#7df0ea]">
                          {item.label}
                        </p>
                        {item.valueHref ? (
                          <Link
                            href={item.valueHref}
                            className="mt-1 inline-flex break-all text-sm font-bold text-white transition-colors duration-200 hover:text-[#9cf6ef] sm:text-base"
                          >
                            {item.value}
                          </Link>
                        ) : (
                          <p className="mt-1 break-words text-sm font-bold text-white sm:text-base">
                            {item.value}
                          </p>
                        )}
                        {item.note ? (
                          <p className="mt-2 text-xs leading-6 text-[#b7d1d2] sm:text-sm sm:line-clamp-2">
                            {item.note}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    {item.actions ? (
                      <div className="flex w-full flex-col gap-2 lg:w-auto lg:flex-col lg:items-start">
                        {item.actions.map((action) => {
                          const isSingleAction = item.actions?.length === 1;
                          const actionClassName =
                            action.variant === "solid"
                              ? `inline-flex h-11 w-full items-center justify-center rounded-full bg-[#ffcd08] px-4 text-xs font-extrabold uppercase tracking-[0.18em] text-[#0a4e50] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_-18px_#f1c300] ${
                                  isSingleAction ? "max-w-[9.25rem]" : "max-w-[7.25rem]"
                                }`
                              : `inline-flex h-11 w-full items-center justify-center rounded-full border border-[#8feee66e] bg-[#0f65688f] px-4 text-xs font-extrabold uppercase tracking-[0.18em] text-[#e8f8f7] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#c6f7f2] hover:bg-[#126f72] ${
                                  isSingleAction ? "max-w-[9.25rem]" : "max-w-[7.25rem]"
                                }`;

                          return action.href.startsWith("viber://") ? (
                            <ViberActionButton
                              key={action.label}
                              href={action.href}
                              fallbackHref="https://www.viber.com/download/"
                              className={actionClassName}
                            >
                              {action.label}
                            </ViberActionButton>
                          ) : (
                            <Link
                              key={action.label}
                              href={action.href}
                              className={actionClassName}
                            >
                              {action.label}
                            </Link>
                          );
                        })}
                      </div>
                    ) : (
                      <Link
                        href={item.href}
                        className="inline-flex h-11 w-full max-w-[9.25rem] items-center justify-center rounded-full border border-[#8feee66e] bg-[#0f65688f] px-4 text-xs font-extrabold uppercase tracking-[0.18em] text-[#e8f8f7] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#c6f7f2] hover:bg-[#126f72]"
                      >
                        Open
                      </Link>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap">
                <Link
                  href="https://www.facebook.com/profile.php?id=61561876665603"
                  target="_blank"
                  className="inline-flex w-full items-center justify-center rounded-full bg-gradient-to-r from-[#0a89ff] to-[#005ddf] px-5 py-3 text-sm font-extrabold text-white transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_48px_-24px_#0a89ff]"
                >
                  Visit our Facebook Page
                </Link>
              </div>
            </div>

            <div>
              <h3 className="text-2xl sm:text-3xl md:text-4xl font-black text-white [font-family:var(--font-heading)]">
                Visit Us
              </h3>
              <p className="mt-3 sm:mt-4 max-w-xl text-sm sm:text-base font-medium leading-relaxed text-[#d6e6e7] md:text-lg">
                Use the map below to drag, zoom, and inspect the clinic area.
              </p>

              <div className="group relative mt-5 overflow-hidden rounded-xl sm:rounded-2xl border border-[#4ce5e7] transition-all duration-300 hover:-translate-y-1 hover:border-[#8ff8f2] hover:shadow-[0_22px_62px_-30px_#4ce5e7]">
                <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-20 bg-gradient-to-b from-[#ffffffa8] to-transparent opacity-70" />
                <iframe
                  title="Futuristeeth clinic map"
                  src={clinicMapSrc}
                  className="relative block h-[24rem] w-full sm:h-[30rem] lg:h-[36rem]"
                  loading="lazy"
                  allowFullScreen
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>

              <p className="mt-3 sm:mt-4 text-center text-xs sm:text-sm font-medium text-[#a8c4c5] md:text-base">
                Click and drag the map to explore the clinic location.
              </p>
            </div>
          </div>

          <p className="pt-6 sm:pt-8 text-center text-xs sm:text-sm font-medium text-[#a9c6c7] md:text-base">
            Copyright 2026 Futuristeeth Dental Clinic. All rights reserved.
          </p>
        </footer>
      </div>
    </>
  );
}
