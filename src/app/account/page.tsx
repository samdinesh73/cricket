"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { api } from "@/frontend/api";
import { useAuth } from "@/frontend/AuthContext";
import { PlayerThumb, TeamThumb } from "@/frontend/components/Avatar";
import { readAndCompressImage } from "@/frontend/imageUpload";
import {
  AccountData,
  AccountPlayerProfile,
  BattingStyle,
  PlayerRole,
} from "@/frontend/types";

export default function AccountPage() {
  const router = useRouter();
  const { user, loading: authLoading, refreshUser } = useAuth();

  const [account, setAccount] = useState<AccountData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [profiles, setProfiles] = useState<AccountPlayerProfile[]>([]);

  const loadAccount = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAccount();
      setAccount(res.account);
      setName(res.account.name);
      setMobileNumber(res.account.mobileNumber);
      setProfiles(res.account.playerProfiles);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load account details"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    loadAccount();
  }, [authLoading, user, router, loadAccount]);

  function updateProfileField<K extends keyof AccountPlayerProfile>(
    profileId: number,
    field: K,
    value: AccountPlayerProfile[K]
  ) {
    setProfiles((prev) =>
      prev.map((p) => (p.id === profileId ? { ...p, [field]: value } : p))
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await api.updateAccount({
        name: name.trim(),
        mobileNumber: mobileNumber.trim(),
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
        playerProfiles: profiles.map((p) => ({
          id: p.id,
          jerseyNumber: p.jerseyNumber,
          role: p.role,
          battingStyle: p.battingStyle,
          bowlingStyle: p.bowlingStyle,
          imageUrl: p.imageUrl ?? null,
        })),
      });
      setAccount(res.account);
      setName(res.account.name);
      setMobileNumber(res.account.mobileNumber);
      setProfiles(res.account.playerProfiles);
      setCurrentPassword("");
      setNewPassword("");
      setSuccess("Account and player details updated.");
      await refreshUser();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update account details"
      );
    } finally {
      setSaving(false);
    }
  }

  if (authLoading || loading || !user) {
    return (
      <div className="mx-auto max-w-2xl rounded-md border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
        Loading account...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="border-b border-zinc-200 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          My Account
        </h1>
        <p className="mt-0.5 text-sm text-zinc-500">
          Update your name, mobile number, password, and cricket player details.
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-md border border-[#14532d]/30 bg-[#f0fdf4] px-4 py-3 text-sm font-medium text-[#14532d]">
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Account Credentials Card */}
        <div className="space-y-4 rounded-md border border-zinc-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
            <h2 className="text-sm font-bold text-zinc-900">
              Account Details
            </h2>
            <span className="text-xs font-medium text-zinc-500">
              Role: {account?.role === "CAPTAIN" ? "Team Captain" : "Player"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#14532d] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600">
                Mobile Number *
              </label>
              <input
                type="tel"
                required
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#14532d] focus:outline-none"
              />
            </div>
          </div>

          <div className="border-t border-zinc-100 pt-4">
            <p className="mb-3 text-xs font-semibold text-zinc-600">
              Change Password (optional)
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600">
                  Current Password
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Required only if changing password"
                  className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#14532d] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600">
                  New Password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 4 characters"
                  className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#14532d] focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Player Cricket Details per Team */}
        <div className="space-y-4 rounded-md border border-zinc-200 bg-white p-5">
          <div className="border-b border-zinc-100 pb-3">
            <h2 className="text-sm font-bold text-zinc-900">
              Cricket Player Details
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Edit your jersey number, playing role, batting hand, and bowling
              style in your teams.
            </p>
          </div>

          {profiles.length === 0 ? (
            <div className="py-2 text-sm text-zinc-500">
              <p>You are not added to any team squad yet.</p>
              <Link
                href="/teams"
                className="mt-2 inline-block text-xs font-semibold text-[#14532d] hover:underline"
              >
                Browse Teams & Players
              </Link>
            </div>
          ) : (
            <div className="space-y-5 divide-y divide-zinc-100">
              {profiles.map((p, idx) => (
                <div
                  key={p.id}
                  className={idx > 0 ? "pt-5" : undefined}
                >
                  <div className="mb-3 flex items-center gap-2">
                    <TeamThumb
                      name={p.team.name}
                      shortName={p.team.shortName}
                      color={p.team.color}
                    />
                    <span className="text-sm font-bold text-zinc-900">
                      {p.team.name} ({p.team.shortName})
                    </span>
                    {p.isCaptain && (
                      <span className="text-xs font-semibold text-[#14532d]">
                        (c) Captain
                      </span>
                    )}
                  </div>

                  <div className="mb-3 flex flex-wrap items-center gap-3">
                    <PlayerThumb
                      name={name || p.name}
                      imageUrl={p.imageUrl}
                      size="md"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="cursor-pointer rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50">
                        Upload Photo
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (!file) return;
                            try {
                              const dataUrl = await readAndCompressImage(file);
                              updateProfileField(p.id, "imageUrl", dataUrl);
                              setError(null);
                            } catch (err) {
                              setError(
                                err instanceof Error
                                  ? err.message
                                  : "Failed to process image"
                              );
                            }
                          }}
                        />
                      </label>
                      {p.imageUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            updateProfileField(p.id, "imageUrl", null)
                          }
                          className="rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-zinc-600">
                        Jersey #
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={999}
                        value={p.jerseyNumber ?? ""}
                        onChange={(e) =>
                          updateProfileField(
                            p.id,
                            "jerseyNumber",
                            e.target.value === "" ? null : Number(e.target.value)
                          )
                        }
                        placeholder="18"
                        className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#14532d] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-xs font-medium text-zinc-600">
                        Role
                      </label>
                      <select
                        value={p.role}
                        onChange={(e) =>
                          updateProfileField(
                            p.id,
                            "role",
                            e.target.value as PlayerRole
                          )
                        }
                        className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#14532d] focus:outline-none"
                      >
                        <option value="BATSMAN">Batsman</option>
                        <option value="BOWLER">Bowler</option>
                        <option value="ALL_ROUNDER">All-Rounder</option>
                        <option value="WICKET_KEEPER">Wicket-Keeper</option>
                      </select>
                    </div>

                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-xs font-medium text-zinc-600">
                        Batting Hand
                      </label>
                      <select
                        value={p.battingStyle}
                        onChange={(e) =>
                          updateProfileField(
                            p.id,
                            "battingStyle",
                            e.target.value as BattingStyle
                          )
                        }
                        className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#14532d] focus:outline-none"
                      >
                        <option value="RIGHT_HAND">Right-hand</option>
                        <option value="LEFT_HAND">Left-hand</option>
                      </select>
                    </div>

                    <div className="sm:col-span-4">
                      <label className="mb-1 block text-xs font-medium text-zinc-600">
                        Bowling Style
                      </label>
                      <input
                        type="text"
                        value={p.bowlingStyle ?? ""}
                        onChange={(e) =>
                          updateProfileField(
                            p.id,
                            "bowlingStyle",
                            e.target.value || null
                          )
                        }
                        placeholder="Right-arm Fast"
                        className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#14532d] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-md bg-[#14532d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
        >
          {saving ? "Saving Changes..." : "Save Changes"}
        </button>
      </form>
    </div>
  );
}
