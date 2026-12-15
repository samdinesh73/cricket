"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { LogIn, Pencil, PlusSquare, Shield, Trash2, Users } from "lucide-react";
import { api } from "@/frontend/api";
import { useAuth } from "@/frontend/AuthContext";
import { PlayerThumb, TeamThumb } from "@/frontend/components/Avatar";
import { formatPlayerName, formatRoleLabel } from "@/frontend/formatters";
import { readAndCompressImage } from "@/frontend/imageUpload";
import {
  AvailableRegisteredPlayer,
  BattingStyle,
  Player,
  PlayerRole,
  Team,
} from "@/frontend/types";

const PRESET_COLORS = [
  "#14532d",
  "#1e3a8a",
  "#9a3412",
  "#991b1b",
  "#3f3f46",
  "#0f766e",
];

type TeamTab = "TEAMS_LIST" | "MY_TEAM" | "NEW_TEAM";

export default function TeamsPage() {
  const { user, refreshUser } = useAuth();
  const [activeTab, setActiveTab] = useState<TeamTab>("TEAMS_LIST");
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [teamName, setTeamName] = useState("");
  const [shortName, setShortName] = useState("");
  const [city, setCity] = useState("");
  const [color, setColor] = useState("#14532d");
  const [teamImageUrl, setTeamImageUrl] = useState<string | null>(null);
  const [editingTeamId, setEditingTeamId] = useState<number | null>(null);
  const [savingTeam, setSavingTeam] = useState(false);

  const [playerName, setPlayerName] = useState("");
  const [jerseyNumber, setJerseyNumber] = useState("");
  const [role, setRole] = useState<PlayerRole>("BATSMAN");
  const [battingStyle, setBattingStyle] = useState<BattingStyle>("RIGHT_HAND");
  const [bowlingStyle, setBowlingStyle] = useState("");
  const [playerImageUrl, setPlayerImageUrl] = useState<string | null>(null);
  const [isCaptainFlag, setIsCaptainFlag] = useState(false);
  const [playerMobile, setPlayerMobile] = useState("");
  const [playerPassword, setPlayerPassword] = useState("");
  const [editingPlayerId, setEditingPlayerId] = useState<number | null>(null);
  const [savingPlayer, setSavingPlayer] = useState(false);

  const [availablePlayers, setAvailablePlayers] = useState<
    AvailableRegisteredPlayer[]
  >([]);
  const [availableRoleMap, setAvailableRoleMap] = useState<
    Record<number, PlayerRole>
  >({});
  const [addingExistingId, setAddingExistingId] = useState<number | null>(null);

  const loadTeams = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getTeams();
      setTeams(res.teams);
      setSelectedTeamId((prev) => {
        if (prev && res.teams.some((t) => t.id === prev)) return prev;
        return res.teams[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load teams");
    } finally {
      setLoading(false);
    }
  }, []);

  const myTeams = useMemo(() => {
    if (!user) return [];
    return teams.filter(
      (t) =>
        Boolean(t.canManage) ||
        (t.players ?? []).some((p) => p.userId === user.id)
    );
  }, [teams, user]);

  const visibleTeams = activeTab === "MY_TEAM" ? myTeams : teams;

  const selectedTeam =
    visibleTeams.find((t) => t.id === selectedTeamId) ??
    visibleTeams[0] ??
    null;
  const isCaptain = user?.role === "CAPTAIN";
  const canManageSelected = Boolean(selectedTeam?.canManage);

  const loadAvailablePlayers = useCallback(async () => {
    const activeId = selectedTeam?.id;
    if (!user || !activeId) {
      setAvailablePlayers([]);
      return;
    }
    try {
      const res = await api.getAvailablePlayers(activeId);
      setAvailablePlayers(res.players);
    } catch {
      setAvailablePlayers([]);
    }
  }, [user, selectedTeam?.id]);

  useEffect(() => {
    loadTeams();
  }, [loadTeams, user?.id]);

  useEffect(() => {
    loadAvailablePlayers();
  }, [loadAvailablePlayers]);

  function resetTeamForm() {
    setEditingTeamId(null);
    setTeamName("");
    setShortName("");
    setCity("");
    setColor("#14532d");
    setTeamImageUrl(null);
  }

  function startEditTeam(team: Team) {
    setEditingTeamId(team.id);
    setTeamName(team.name);
    setShortName(team.shortName);
    setCity(team.city ?? "");
    setColor(team.color || "#14532d");
    setTeamImageUrl(team.imageUrl ?? null);
    setActiveTab("NEW_TEAM");
    setError(null);
  }

  async function handleSaveTeam(e: FormEvent) {
    e.preventDefault();
    if (!teamName.trim() || !shortName.trim()) return;
    setSavingTeam(true);
    setError(null);
    try {
      if (editingTeamId !== null) {
        await api.updateTeam(editingTeamId, {
          name: teamName.trim(),
          shortName: shortName.trim().toUpperCase(),
          city: city.trim() || "",
          color,
          imageUrl: teamImageUrl,
        });
        const updatedId = editingTeamId;
        resetTeamForm();
        await loadTeams();
        setSelectedTeamId(updatedId);
        setActiveTab("MY_TEAM");
      } else {
        const res = await api.createTeam({
          name: teamName.trim(),
          shortName: shortName.trim().toUpperCase(),
          city: city.trim() || undefined,
          color,
          imageUrl: teamImageUrl,
        });
        resetTeamForm();
        await Promise.all([refreshUser(), loadTeams(), loadAvailablePlayers()]);
        setSelectedTeamId(res.team.id);
        setActiveTab("MY_TEAM");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : editingTeamId !== null
          ? "Failed to update team"
          : "Failed to create team"
      );
    } finally {
      setSavingTeam(false);
    }
  }

  async function handleDeleteTeam(team: Team) {
    if (!confirm(`Delete team "${team.name}" and all its players?`)) return;
    setError(null);
    try {
      await api.deleteTeam(team.id);
      if (editingTeamId === team.id) {
        resetTeamForm();
      }
      await loadTeams();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete team");
    }
  }

  function resetPlayerForm() {
    setEditingPlayerId(null);
    setPlayerName("");
    setJerseyNumber("");
    setRole("BATSMAN");
    setBattingStyle("RIGHT_HAND");
    setBowlingStyle("");
    setPlayerImageUrl(null);
    setIsCaptainFlag(false);
    setPlayerMobile("");
    setPlayerPassword("");
  }

  function startEditPlayer(player: Player) {
    setEditingPlayerId(player.id);
    setPlayerName(player.name);
    setJerseyNumber(
      player.jerseyNumber !== null && player.jerseyNumber !== undefined
        ? String(player.jerseyNumber)
        : ""
    );
    setRole(player.role);
    setBattingStyle(player.battingStyle);
    setBowlingStyle(player.bowlingStyle ?? "");
    setPlayerImageUrl(player.imageUrl ?? null);
    setIsCaptainFlag(Boolean(player.isCaptain));
    setPlayerMobile(player.mobileNumber ?? "");
    setPlayerPassword("");
    setError(null);
  }

  async function handleSavePlayer(e: FormEvent) {
    e.preventDefault();
    if (!selectedTeam || !playerName.trim()) return;
    setSavingPlayer(true);
    setError(null);
    try {
      if (editingPlayerId !== null) {
        await api.updatePlayer(editingPlayerId, {
          name: playerName.trim(),
          jerseyNumber: jerseyNumber ? Number(jerseyNumber) : null,
          role,
          battingStyle,
          bowlingStyle: bowlingStyle.trim() || null,
          imageUrl: playerImageUrl,
          isCaptain: isCaptainFlag,
          mobileNumber: playerMobile.trim() || null,
          ...(playerPassword ? { password: playerPassword } : {}),
        });
      } else {
        await api.createPlayer({
          teamId: selectedTeam.id,
          name: playerName.trim(),
          jerseyNumber: jerseyNumber ? Number(jerseyNumber) : null,
          role,
          battingStyle,
          bowlingStyle: bowlingStyle.trim() || undefined,
          imageUrl: playerImageUrl,
          isCaptain: isCaptainFlag,
          mobileNumber: playerMobile.trim() || undefined,
          password: playerPassword || undefined,
        });
      }
      resetPlayerForm();
      await Promise.all([loadTeams(), loadAvailablePlayers()]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : editingPlayerId !== null
          ? "Failed to update player"
          : "Failed to add player"
      );
    } finally {
      setSavingPlayer(false);
    }
  }

  async function handleAddRegisteredPlayer(regPlayer: AvailableRegisteredPlayer) {
    if (!selectedTeam) return;
    setAddingExistingId(regPlayer.id);
    setError(null);
    try {
      await api.createPlayer({
        teamId: selectedTeam.id,
        existingUserId: regPlayer.id,
        role: availableRoleMap[regPlayer.id] ?? "ALL_ROUNDER",
        battingStyle: "RIGHT_HAND",
      });
      await Promise.all([loadTeams(), loadAvailablePlayers()]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to add registered player"
      );
    } finally {
      setAddingExistingId(null);
    }
  }

  async function handleDeletePlayer(playerId: number, name: string) {
    if (!confirm(`Remove "${name}" from squad?`)) return;
    setError(null);
    try {
      await api.deletePlayer(playerId);
      await Promise.all([loadTeams(), loadAvailablePlayers()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete player");
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-zinc-200 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          Teams & Players
        </h1>
        <p className="mt-0.5 text-sm text-zinc-500">
          {user
            ? "Create a team to become its Captain, or view existing squads."
            : "Browse registered teams and player squads. Sign in to create your own team."}
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Three Square Action Boxes */}
      <div className="grid grid-cols-3 gap-3 sm:max-w-xl">
        {user ? (
          <button
            type="button"
            onClick={() => {
              resetTeamForm();
              setActiveTab("NEW_TEAM");
            }}
            className={`flex aspect-square flex-col items-center justify-center rounded-md border p-3 text-center transition-colors sm:p-4 ${
              activeTab === "NEW_TEAM"
                ? "border-[#14532d] bg-[#14532d] text-white"
                : "border-zinc-200 bg-white text-zinc-900 hover:border-zinc-400 hover:bg-zinc-50"
            }`}
          >
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-md border ${
                activeTab === "NEW_TEAM"
                  ? "border-white/25 bg-white/10 text-white"
                  : "border-zinc-200 bg-zinc-50 text-zinc-800"
              }`}
            >
              <PlusSquare className="h-5 w-5" />
            </div>
            <span className="mt-2.5 text-xs font-bold sm:mt-3 sm:text-sm">
              {editingTeamId !== null ? "Edit Team" : "New Team"}
            </span>
            <span
              className={`mt-0.5 hidden text-xs sm:block ${
                activeTab === "NEW_TEAM" ? "text-zinc-200" : "text-zinc-500"
              }`}
            >
              Create & captain
            </span>
          </button>
        ) : (
          <Link
            href="/login"
            className="flex aspect-square flex-col items-center justify-center rounded-md border border-zinc-200 bg-white p-3 text-center transition-colors hover:border-zinc-400 hover:bg-zinc-50 sm:p-4"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 text-zinc-800">
              <LogIn className="h-5 w-5" />
            </div>
            <span className="mt-2.5 text-xs font-bold text-zinc-900 sm:mt-3 sm:text-sm">
              New Team
            </span>
            <span className="mt-0.5 hidden text-xs text-zinc-500 sm:block">
              Sign in to create
            </span>
          </Link>
        )}

        <button
          type="button"
          onClick={() => {
            if (editingTeamId !== null) resetTeamForm();
            setActiveTab("TEAMS_LIST");
          }}
          className={`flex aspect-square flex-col items-center justify-center rounded-md border p-3 text-center transition-colors sm:p-4 ${
            activeTab === "TEAMS_LIST"
              ? "border-[#14532d] bg-[#14532d] text-white"
              : "border-zinc-200 bg-white text-zinc-900 hover:border-zinc-400 hover:bg-zinc-50"
          }`}
        >
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-md border ${
              activeTab === "TEAMS_LIST"
                ? "border-white/25 bg-white/10 text-white"
                : "border-zinc-200 bg-zinc-50 text-zinc-800"
            }`}
          >
            <Users className="h-5 w-5" />
          </div>
          <span className="mt-2.5 text-xs font-bold sm:mt-3 sm:text-sm">
            Teams List
          </span>
          <span
            className={`mt-0.5 hidden text-xs sm:block ${
              activeTab === "TEAMS_LIST" ? "text-zinc-200" : "text-zinc-500"
            }`}
          >
            {teams.length} team{teams.length === 1 ? "" : "s"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (editingTeamId !== null) resetTeamForm();
            setActiveTab("MY_TEAM");
          }}
          className={`flex aspect-square flex-col items-center justify-center rounded-md border p-3 text-center transition-colors sm:p-4 ${
            activeTab === "MY_TEAM"
              ? "border-[#14532d] bg-[#14532d] text-white"
              : "border-zinc-200 bg-white text-zinc-900 hover:border-zinc-400 hover:bg-zinc-50"
          }`}
        >
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-md border ${
              activeTab === "MY_TEAM"
                ? "border-white/25 bg-white/10 text-white"
                : "border-zinc-200 bg-zinc-50 text-zinc-800"
            }`}
          >
            <Shield className="h-5 w-5" />
          </div>
          <span className="mt-2.5 text-xs font-bold sm:mt-3 sm:text-sm">
            My Team
          </span>
          <span
            className={`mt-0.5 hidden text-xs sm:block ${
              activeTab === "MY_TEAM" ? "text-zinc-200" : "text-zinc-500"
            }`}
          >
            {user
              ? `${myTeams.length} team${myTeams.length === 1 ? "" : "s"}`
              : "Your squads"}
          </span>
        </button>
      </div>

      {activeTab === "NEW_TEAM" && user ? (
        <div className="max-w-xl">
          <form
            onSubmit={handleSaveTeam}
            className="space-y-3 rounded-md border border-zinc-200 bg-white p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-zinc-900">
                  {editingTeamId !== null ? "Edit Team Details" : "Create Team"}
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {editingTeamId !== null
                    ? "Update team name, short code, city, or marker color."
                    : "Creating a team makes you the Captain of that team."}
                </p>
              </div>
              {editingTeamId !== null && (
                <button
                  type="button"
                  onClick={() => {
                    resetTeamForm();
                    setActiveTab("MY_TEAM");
                  }}
                  className="rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600">
                Team Name *
              </label>
              <input
                type="text"
                required
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g. Bengaluru Titans"
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#14532d] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600">
                  Short Code *
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={shortName}
                  onChange={(e) => setShortName(e.target.value.toUpperCase())}
                  placeholder="BLR"
                  className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm uppercase text-zinc-900 placeholder-zinc-400 focus:border-[#14532d] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600">
                  City
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Bengaluru"
                  className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#14532d] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-600">
                Team Marker Color
              </label>
              <div className="flex items-center gap-2">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`h-6 w-6 rounded-sm border ${
                      color === c
                        ? "border-zinc-900 ring-2 ring-zinc-900 ring-offset-1"
                        : "border-transparent"
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-600">
                Team Image / Logo (optional)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <TeamThumb
                  name={teamName || "Team"}
                  shortName={shortName || "TM"}
                  color={color}
                  imageUrl={teamImageUrl}
                  size="lg"
                />
                <div className="flex items-center gap-2">
                  <label className="cursor-pointer rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50">
                    Upload Image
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
                          setTeamImageUrl(dataUrl);
                          setError(null);
                        } catch (err) {
                          setError(
                            err instanceof Error
                              ? err.message
                              : "Failed to process team image"
                          );
                        }
                      }}
                    />
                  </label>
                  {teamImageUrl && (
                    <button
                      type="button"
                      onClick={() => setTeamImageUrl(null)}
                      className="rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingTeam}
              className="w-full rounded-md bg-[#14532d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
            >
              {savingTeam
                ? "Saving..."
                : editingTeamId !== null
                ? "Save Team Changes"
                : "Create Team"}
            </button>
          </form>
        </div>
      ) : activeTab === "MY_TEAM" && !user ? (
        <div className="rounded-md border border-zinc-200 bg-white p-10 text-center">
          <p className="text-sm font-medium text-zinc-700">
            Sign in to view or manage your team.
          </p>
          <Link
            href="/login"
            className="mt-3 inline-block rounded-md bg-[#14532d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
          >
            Sign in
          </Link>
        </div>
      ) : activeTab === "MY_TEAM" && myTeams.length === 0 ? (
        <div className="rounded-md border border-zinc-200 bg-white p-10 text-center">
          <p className="text-sm font-medium text-zinc-700">
            You haven&apos;t created or joined a team yet.
          </p>
          <button
            type="button"
            onClick={() => {
              resetTeamForm();
              setActiveTab("NEW_TEAM");
            }}
            className="mt-3 rounded-md bg-[#14532d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
          >
            Create New Team
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Teams List */}
          <div className="space-y-5 lg:col-span-4">
            <div className="rounded-md border border-zinc-200 bg-white">
              <div className="border-b border-zinc-200 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {activeTab === "MY_TEAM"
                  ? `My Teams (${visibleTeams.length})`
                  : `All Teams (${visibleTeams.length})`}
              </div>
              {loading ? (
                <p className="p-4 text-sm text-zinc-500">Loading teams...</p>
              ) : visibleTeams.length === 0 ? (
                <p className="p-4 text-sm text-zinc-500">No teams yet.</p>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {visibleTeams.map((team) => {
                    const active = team.id === selectedTeam?.id;
                  return (
                    <div
                      key={team.id}
                      onClick={() => {
                        setSelectedTeamId(team.id);
                        resetPlayerForm();
                      }}
                      className={`flex cursor-pointer items-center justify-between px-4 py-3 ${
                        active ? "bg-zinc-100" : "hover:bg-zinc-50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <TeamThumb
                          name={team.name}
                          shortName={team.shortName}
                          color={team.color}
                          imageUrl={team.imageUrl}
                          size="md"
                        />
                        <div>
                          <p className="text-sm font-semibold text-zinc-900">
                            {team.name}{" "}
                            <span className="text-xs font-normal text-zinc-500">
                              ({team.shortName})
                            </span>
                          </p>
                          <p className="text-xs text-zinc-500">
                            {team.players?.length ?? 0} players
                            {team.createdBy
                              ? ` · Captain: ${team.createdBy.name}`
                              : ""}
                          </p>
                        </div>
                      </div>
                      {team.canManage && (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTeamId(team.id);
                              startEditTeam(team);
                            }}
                            className="rounded p-1 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900"
                            title="Edit team"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteTeam(team);
                            }}
                            className="rounded p-1 text-zinc-400 hover:bg-zinc-200 hover:text-red-600"
                            title="Delete team"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-5 lg:col-span-8">
          {selectedTeam ? (
            <>
              <div className="flex items-center justify-between rounded-md border border-zinc-200 bg-white px-5 py-4">
                <div className="flex items-center gap-3">
                  <TeamThumb
                    name={selectedTeam.name}
                    shortName={selectedTeam.shortName}
                    color={selectedTeam.color}
                    imageUrl={selectedTeam.imageUrl}
                    size="lg"
                  />
                  <div>
                    <h2 className="text-lg font-bold text-zinc-900">
                      {selectedTeam.name} ({selectedTeam.shortName})
                    </h2>
                    <p className="text-xs text-zinc-500">
                      {selectedTeam.players?.length ?? 0} players
                      {selectedTeam.city ? ` · ${selectedTeam.city}` : ""}
                      {selectedTeam.createdBy
                        ? ` · Captain: ${selectedTeam.createdBy.name}`
                        : ""}
                    </p>
                  </div>
                </div>
                {canManageSelected ? (
                  <button
                    type="button"
                    onClick={() => startEditTeam(selectedTeam)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit Team
                  </button>
                ) : (
                  isCaptain && (
                    <span className="text-xs text-zinc-500">
                      Owned by another captain
                    </span>
                  )
                )}
              </div>

              {canManageSelected && (
                <div className="rounded-md border border-zinc-200 bg-white">
                  <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3">
                    <div>
                      <h3 className="text-sm font-bold text-zinc-900">
                        Add Registered Player
                      </h3>
                      <p className="text-xs text-zinc-500">
                        Registered players not in {selectedTeam.shortName} and
                        not currently in an ongoing match.
                      </p>
                    </div>
                    <span className="text-xs font-semibold tabular-nums text-zinc-600">
                      {availablePlayers.length} available
                    </span>
                  </div>

                  {availablePlayers.length === 0 ? (
                    <p className="px-5 py-4 text-xs text-zinc-500">
                      No available registered players right now (players in an
                      ongoing match are hidden).
                    </p>
                  ) : (
                    <div className="divide-y divide-zinc-100">
                      {availablePlayers.map((ap) => (
                        <div
                          key={ap.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                        >
                          <div>
                            <p className="text-sm font-semibold text-zinc-900">
                              {ap.name}
                            </p>
                            <p className="text-xs text-zinc-500">
                              Mobile: {ap.mobileNumber}
                              {ap.teamCount && ap.teamCount > 0
                                ? ` · In ${ap.teamCount} other team${
                                    ap.teamCount === 1 ? "" : "s"
                                  }`
                                : " · Not in any team"}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <select
                              value={availableRoleMap[ap.id] ?? "ALL_ROUNDER"}
                              onChange={(e) =>
                                setAvailableRoleMap((prev) => ({
                                  ...prev,
                                  [ap.id]: e.target.value as PlayerRole,
                                }))
                              }
                              className="rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-[#14532d] focus:outline-none"
                            >
                              <option value="BATSMAN">Batsman</option>
                              <option value="BOWLER">Bowler</option>
                              <option value="ALL_ROUNDER">All-Rounder</option>
                              <option value="WICKET_KEEPER">Wicket-Keeper</option>
                            </select>
                            <button
                              type="button"
                              disabled={addingExistingId === ap.id}
                              onClick={() => handleAddRegisteredPlayer(ap)}
                              className="rounded-md bg-[#14532d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
                            >
                              {addingExistingId === ap.id
                                ? "Adding..."
                                : `Add to ${selectedTeam.shortName}`}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {canManageSelected && (
                <form
                  onSubmit={handleSavePlayer}
                  className="space-y-4 rounded-md border border-zinc-200 bg-white p-5"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-zinc-900">
                      {editingPlayerId !== null
                        ? `Edit Player Details (${selectedTeam.shortName})`
                        : `Add Player to ${selectedTeam.shortName}`}
                    </h3>
                    {editingPlayerId !== null && (
                      <button
                        type="button"
                        onClick={resetPlayerForm}
                        className="rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-xs font-medium text-zinc-600">
                        Player Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value)}
                        placeholder="e.g. Virat Sharma"
                        className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#14532d] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-zinc-600">
                        Jersey #
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={999}
                        value={jerseyNumber}
                        onChange={(e) => setJerseyNumber(e.target.value)}
                        placeholder="18"
                        className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#14532d] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-xs font-medium text-zinc-600">
                        Role
                      </label>
                      <select
                        value={role}
                        onChange={(e) => setRole(e.target.value as PlayerRole)}
                        className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#14532d] focus:outline-none"
                      >
                        <option value="BATSMAN">Batsman</option>
                        <option value="BOWLER">Bowler</option>
                        <option value="ALL_ROUNDER">All-Rounder</option>
                        <option value="WICKET_KEEPER">Wicket-Keeper</option>
                      </select>
                    </div>
                    <div className="sm:col-span-6">
                      <label className="mb-1 block text-xs font-medium text-zinc-600">
                        Batting Hand
                      </label>
                      <select
                        value={battingStyle}
                        onChange={(e) =>
                          setBattingStyle(e.target.value as BattingStyle)
                        }
                        className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#14532d] focus:outline-none"
                      >
                        <option value="RIGHT_HAND">Right-hand Bat</option>
                        <option value="LEFT_HAND">Left-hand Bat</option>
                      </select>
                    </div>
                    <div className="sm:col-span-6">
                      <label className="mb-1 block text-xs font-medium text-zinc-600">
                        Bowling Style
                      </label>
                      <input
                        type="text"
                        value={bowlingStyle}
                        onChange={(e) => setBowlingStyle(e.target.value)}
                        placeholder="Right-arm Fast / Legbreak"
                        className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#14532d] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-12">
                      <label className="mb-1.5 block text-xs font-medium text-zinc-600">
                        Player Photo (optional)
                      </label>
                      <div className="flex flex-wrap items-center gap-3">
                        <PlayerThumb
                          name={playerName || "Player"}
                          imageUrl={playerImageUrl}
                          size="md"
                        />
                        <div className="flex items-center gap-2">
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
                                  const dataUrl =
                                    await readAndCompressImage(file);
                                  setPlayerImageUrl(dataUrl);
                                  setError(null);
                                } catch (err) {
                                  setError(
                                    err instanceof Error
                                      ? err.message
                                      : "Failed to process player image"
                                  );
                                }
                              }}
                            />
                          </label>
                          {playerImageUrl && (
                            <button
                              type="button"
                              onClick={() => setPlayerImageUrl(null)}
                              className="rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="sm:col-span-12">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-700">
                        <input
                          type="checkbox"
                          checked={isCaptainFlag}
                          onChange={(e) => setIsCaptainFlag(e.target.checked)}
                          className="h-4 w-4 rounded border-zinc-300 accent-[#14532d]"
                        />
                        <span>Mark as Team Captain (c)</span>
                      </label>
                    </div>
                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-xs font-medium text-zinc-600">
                        Mobile Number (for player login, optional)
                      </label>
                      <input
                        type="tel"
                        value={playerMobile}
                        onChange={(e) => setPlayerMobile(e.target.value)}
                        placeholder="e.g. 9876500001"
                        className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#14532d] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-xs font-medium text-zinc-600">
                        {editingPlayerId !== null
                          ? "New Password (leave blank to keep)"
                          : "Login Password (if mobile set)"}
                      </label>
                      <input
                        type="password"
                        value={playerPassword}
                        onChange={(e) => setPlayerPassword(e.target.value)}
                        placeholder={
                          editingPlayerId !== null
                            ? "Leave blank to keep current"
                            : "Min 4 chars"
                        }
                        className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#14532d] focus:outline-none"
                      />
                    </div>
                    <div className="flex items-end sm:col-span-2">
                      <button
                        type="submit"
                        disabled={savingPlayer}
                        className="w-full rounded-md bg-[#14532d] px-3 py-2 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
                      >
                        {savingPlayer
                          ? "Saving..."
                          : editingPlayerId !== null
                          ? "Save"
                          : "Add"}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              <div className="overflow-hidden rounded-md border border-zinc-200 bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      <tr>
                        <th className="px-4 py-2.5">#</th>
                        <th className="px-4 py-2.5">Player</th>
                        <th className="px-4 py-2.5">Role</th>
                        <th className="px-4 py-2.5">Batting</th>
                        <th className="px-4 py-2.5">Bowling</th>
                        {canManageSelected && (
                          <th className="px-4 py-2.5 text-right">Actions</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {(selectedTeam.players ?? []).length === 0 ? (
                        <tr>
                          <td
                            colSpan={canManageSelected ? 6 : 5}
                            className="px-4 py-8 text-center text-zinc-500"
                          >
                            No players in this squad yet.
                          </td>
                        </tr>
                      ) : (
                        (selectedTeam.players ?? []).map((p) => (
                          <tr
                            key={p.id}
                            className={
                              editingPlayerId === p.id
                                ? "bg-zinc-100"
                                : "hover:bg-zinc-50"
                            }
                          >
                            <td className="px-4 py-2.5 font-mono text-xs text-zinc-500">
                              {p.jerseyNumber ?? "-"}
                            </td>
                            <td className="px-4 py-2.5 font-semibold text-zinc-900">
                              <div className="flex items-center gap-2.5">
                                <PlayerThumb
                                  name={p.name}
                                  imageUrl={p.imageUrl}
                                  size="sm"
                                />
                                <div>
                                  <span>
                                    {formatPlayerName(
                                      p,
                                      selectedTeam.createdByUserId
                                    )}
                                  </span>
                                  {p.mobileNumber && (
                                    <span className="ml-2 text-xs font-normal text-zinc-400">
                                      ({p.mobileNumber})
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-2.5 text-xs text-zinc-700">
                              {formatRoleLabel(p.role)}
                            </td>
                            <td className="px-4 py-2.5 text-xs text-zinc-600">
                              {p.battingStyle === "RIGHT_HAND"
                                ? "Right-hand"
                                : "Left-hand"}
                            </td>
                            <td className="px-4 py-2.5 text-xs text-zinc-500">
                              {p.bowlingStyle || "-"}
                            </td>
                            {canManageSelected && (
                              <td className="px-4 py-2.5 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => startEditPlayer(p)}
                                    className="rounded p-1 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900"
                                    title="Edit player"
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeletePlayer(p.id, p.name)
                                    }
                                    className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-red-600"
                                    title="Remove player"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-md border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
              Select or create a team on the left to view its squad.
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
