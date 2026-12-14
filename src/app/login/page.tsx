"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { api } from "@/frontend/api";
import { useAuth } from "@/frontend/AuthContext";
import { UserRole } from "@/frontend/types";

export default function LoginPage() {
  const router = useRouter();
  const { user, setUser } = useAuth();

  const [mode, setMode] = useState<"LOGIN" | "REGISTER">("LOGIN");
  const [name, setName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("PLAYER");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      router.replace("/");
    }
  }, [user, router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === "LOGIN") {
        const res = await api.login({ mobileNumber, password });
        setUser(res.user);
      } else {
        const res = await api.register({ name, mobileNumber, password, role });
        setUser(res.user);
      }
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
      setSubmitting(false);
    }
  }

  function fillDemo(mobile: string, pass: string) {
    setMode("LOGIN");
    setMobileNumber(mobile);
    setPassword(pass);
    setError(null);
  }

  return (
    <div className="mx-auto max-w-md space-y-5 py-6">
      <div className="border-b border-zinc-200 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          {mode === "LOGIN" ? "Sign in" : "Create account"}
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Sign in with your mobile number and password. Players can view
          scorecards and create their own team anytime to become its Captain.
        </p>
      </div>

      <div className="flex gap-1 rounded-md border border-zinc-200 bg-white p-1">
        <button
          type="button"
          onClick={() => {
            setMode("LOGIN");
            setError(null);
          }}
          className={`flex-1 rounded py-1.5 text-xs font-semibold ${
            mode === "LOGIN"
              ? "bg-zinc-900 text-white"
              : "text-zinc-600 hover:bg-zinc-100"
          }`}
        >
          Sign in
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("REGISTER");
            setError(null);
          }}
          className={`flex-1 rounded py-1.5 text-xs font-semibold ${
            mode === "REGISTER"
              ? "bg-zinc-900 text-white"
              : "text-zinc-600 hover:bg-zinc-100"
          }`}
        >
          Create account
        </button>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-md border border-zinc-200 bg-white p-6"
      >
        {mode === "REGISTER" && (
          <>
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-600">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Suresh Kumar"
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#14532d] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-600">
                Account Type *
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRole("PLAYER")}
                  className={`rounded-md border px-3 py-2 text-left text-xs ${
                    role === "PLAYER"
                      ? "border-[#14532d] bg-[#14532d] text-white"
                      : "border-zinc-300 bg-white text-zinc-700"
                  }`}
                >
                  <span className="block font-bold">Player</span>
                  <span className="block text-[11px] opacity-80">
                    View scorecards or create a team
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setRole("CAPTAIN")}
                  className={`rounded-md border px-3 py-2 text-left text-xs ${
                    role === "CAPTAIN"
                      ? "border-[#14532d] bg-[#14532d] text-white"
                      : "border-zinc-300 bg-white text-zinc-700"
                  }`}
                >
                  <span className="block font-bold">Team Captain</span>
                  <span className="block text-[11px] opacity-80">
                    Create team & score
                  </span>
                </button>
              </div>
            </div>
          </>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-zinc-600">
            Mobile Number *
          </label>
          <input
            type="tel"
            required
            value={mobileNumber}
            onChange={(e) => setMobileNumber(e.target.value)}
            placeholder="e.g. 9876543210"
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#14532d] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-zinc-600">
            Password *
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#14532d] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-[#14532d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
        >
          {submitting
            ? "Please wait..."
            : mode === "LOGIN"
            ? "Sign in"
            : "Create account"}
        </button>
      </form>

      {/* Demo Credentials Reference (from cricket_tracker.sql) */}
      <div className="rounded-md border border-zinc-200 bg-white p-4 text-xs text-zinc-600">
        <p className="font-semibold text-zinc-900">
          Demo Accounts (included in database SQL)
        </p>
        <div className="mt-2 space-y-1.5">
          <div className="flex items-center justify-between">
            <span>Captain (Mumbai Strikers): 9876543210 / captain123</span>
            <button
              type="button"
              onClick={() => fillDemo("9876543210", "captain123")}
              className="rounded border border-zinc-300 px-2 py-0.5 font-medium text-zinc-800 hover:bg-zinc-50"
            >
              Use
            </button>
          </div>
          <div className="flex items-center justify-between">
            <span>Captain (Chennai Royals): 9876543212 / captain123</span>
            <button
              type="button"
              onClick={() => fillDemo("9876543212", "captain123")}
              className="rounded border border-zinc-300 px-2 py-0.5 font-medium text-zinc-800 hover:bg-zinc-50"
            >
              Use
            </button>
          </div>
          <div className="flex items-center justify-between">
            <span>Player (Scorecard only): 9876543211 / player123</span>
            <button
              type="button"
              onClick={() => fillDemo("9876543211", "player123")}
              className="rounded border border-zinc-300 px-2 py-0.5 font-medium text-zinc-800 hover:bg-zinc-50"
            >
              Use
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
