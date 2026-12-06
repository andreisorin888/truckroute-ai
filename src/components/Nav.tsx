"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Create Route", icon: "M12 4v16m8-8H4" },
  { href: "/routes", label: "Saved Routes", icon: "M5 5h14M5 12h14M5 19h14" },
  { href: "/truck", label: "Truck Profile", icon: "M3 7h11v9H3zM14 10h4l3 3v3h-7zM7 19a2 2 0 100-4 2 2 0 000 4zm10 0a2 2 0 100-4 2 2 0 000 4z" },
  { href: "/settings", label: "Settings", icon: "M12 15a3 3 0 100-6 3 3 0 000 6zM4 12h2m12 0h2M12 4v2m0 12v2" },
];

export function Nav() {
  const path = usePathname();
  return (
    <>
      <header className="sticky top-0 z-[1000] border-b border-line bg-navy/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2 text-lg font-bold">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-navy">TR</span>
            TruckRoute <span className="text-accent">AI</span>
          </Link>
          <nav className="hidden gap-1 md:flex">
            {ITEMS.map((i) => (
              <Link
                key={i.href}
                href={i.href}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${path === i.href ? "bg-panel2 text-accent" : "text-muted hover:text-white"}`}
              >
                {i.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <nav className="fixed inset-x-0 bottom-0 z-[1000] grid grid-cols-4 border-t border-line bg-panel md:hidden">
        {ITEMS.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            className={`flex flex-col items-center gap-1 py-2 text-[11px] font-medium ${path === i.href ? "text-accent" : "text-muted"}`}
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d={i.icon} />
            </svg>
            {i.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
