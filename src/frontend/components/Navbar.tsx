"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { api } from "@/frontend/api";
import { useAuth } from "@/frontend/AuthContext";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dbStatus, setDbStatus] = useState<"checking" | "connected" | "error">(
    "checking"
  );
  const appName =
    process.env.NEXT_PUBLIC_APP_NAME ?? "CricPulse Live Scorer";

  useEffect(() => {
    let mounted = true;
    api
      .health()
      .then((res) => {
        if (mounted) setDbStatus(res.ok ? "connected" : "error");
      })
      .catch(() => {
        if (mounted) setDbStatus("error");
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const navItems = [
    { href: "/", label: "Matches" },
    { href: "/teams", label: "Teams & Players" },
    ...(user?.role === "CAPTAIN"
      ? [{ href: "/matches/new", label: "New Match" }]
      : []),
    ...(user ? [{ href: "/account", label: "Account" }] : []),
  ];

  async function handleSignOut() {
    setMenuOpen(false);
    await logout();
    router.push("/login");
  }

  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-6">
          <Link
            href="/"
            className="truncate text-sm font-bold tracking-tight text-zinc-900 sm:text-base"
          >
            {appName}
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${active
                    ? "bg-[#14532d] text-white"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                    }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Desktop Right Controls */}
        <div className="hidden shrink-0 items-center gap-4 md:flex">
          <div className="hidden items-center gap-1.5 text-xs text-zinc-500 lg:flex">
            {/* <span
              className={`inline-block h-2 w-2 rounded-sm ${dbStatus === "connected"
                  ? "bg-[#15803d]"
                  : dbStatus === "error"
                    ? "bg-red-600"
                    : "bg-zinc-400"
                }`}
            /> */}
            {/* <span>
              {dbStatus === "connected"
                ? "MySQL connected"
                : dbStatus === "error"
                ? "MySQL disconnected"
                : "Checking DB"}
            </span> */}
          </div>

          {user ? (
            <div className="flex items-center gap-3">
              <Link
                href="/account"
                className="text-right text-xs hover:underline"
                title="Edit your account and player details"
              >
                <span className="font-semibold text-zinc-900">{user.name}</span>
                <span className="ml-1.5 text-zinc-500">
                  ({user.role === "CAPTAIN" ? "Captain" : "Player"})
                </span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Sign out
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="rounded-md bg-[#14532d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166534]"
            >
              Sign in
            </Link>
          )}
        </div>

        {/* Mobile Right Controls */}
        <div className="flex shrink-0 items-center gap-2 md:hidden">
          {!user && (
            <Link
              href="/login"
              className="rounded-md bg-[#14532d] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#166534]"
            >
              Sign in
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            className="inline-flex items-center justify-center rounded-md border border-zinc-300 bg-white p-1.5 text-zinc-700 hover:bg-zinc-50"
          >
            {menuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {menuOpen && (
        <div className="border-t border-zinc-200 bg-zinc-50 px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1">
            {navItems.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={`rounded-md px-3 py-2 text-sm font-medium ${active
                    ? "bg-[#14532d] text-white"
                    : "text-zinc-700 hover:bg-zinc-200/60"
                    }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 flex items-center justify-between border-t border-zinc-200 pt-3">
            <div className="flex items-center gap-1.5 text-xs text-zinc-500">
              {/* <span
                className={`inline-block h-2 w-2 rounded-sm ${dbStatus === "connected"
                    ? "bg-[#15803d]"
                    : dbStatus === "error"
                      ? "bg-red-600"
                      : "bg-zinc-400"
                  }`}
              /> */}
              {/* <span>
                {dbStatus === "connected"
                  ? "MySQL connected"
                  : dbStatus === "error"
                  ? "MySQL disconnected"
                  : "Checking DB"}
              </span> */}
            </div>

            {user ? (
              <div className="flex items-center gap-2.5">
                <Link
                  href="/account"
                  onClick={() => setMenuOpen(false)}
                  className="text-xs text-zinc-700 hover:underline"
                >
                  <strong className="text-zinc-900">{user.name}</strong> (
                  {user.role === "CAPTAIN" ? "Captain" : "Player"})
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                onClick={() => setMenuOpen(false)}
                className="rounded-md bg-[#14532d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166534]"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
