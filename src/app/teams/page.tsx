"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { api } from "@/frontend/api";
import { useAuth } from "@/frontend/AuthContext";
import { formatPlayerName, formatRoleLabel } from "@/frontend/formatters";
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

export default function TeamsPage() {
  const { user, refreshUser } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [teamName, setTeamName] = useState("");
  const [shortName, setShortName] = useState("");
  const [city, setCity] = useState("");
  const [color, setColor] = useState("#14532d");
  const [creatingTeam, setCreatingTeam] = useState(false);

  const [playerName, setPlayerName] = useState("");
  const [jerseyNumber, setJerseyNumber] = useState("");
  const [role, setRole] = useState<PlayerRole>("BATSMAN");
  const [battingStyle, setBattingStyle] = useState<BattingStyle>("RIGHT_HAND");
  const [bowlingStyle, setBowlingStyle] = useState("");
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

  const loadAvailablePlayers = useCallback(async () => {
    if (!user || !selectedTeamId) {
      setAvailablePlayers([]);
      return;
    }
    try {
      const res = await api.getAvailablePlayers(selectedTeamId);
      setAvailablePlayers(res.players);
    } catch {
      setAvailablePlayers([]);
    }
  }, [user, selectedTeamId]);

  useEffect(() => {
    loadTeams();
  }, [loadTeams, user?.id]);

  useEffect(() => {
    loadAvailablePlayers();
  }, [loadAvailablePlayers]);

  const selectedTeam = teams.find((t) => t.id === selectedTeamId) ?? null;
  const isCaptain = user?.role === "CAPTAIN";
  const canManageSelected = Boolean(selectedTeam?.canManage);

  async function handleCreateTeam(e: FormEvent) {
    e.preventDefault();
    if (!teamName.trim() || !shortName.trim()) return;
    setCreatingTeam(true);
    setError(null);
    try {
      const res = await api.createTeam({
        name: teamName.trim(),
        shortName: shortName.trim().toUpperCase(),
        city: city.trim() || undefined,
        color,
      });
      setTeamName("");
      setShortName("");
      setCity("");
      await Promise.all([refreshUser(), loadTeams(), loadAvailablePlayers()]);
      setSelectedTeamId(res.team.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create team");
    } finally {
      setCreatingTeam(false);
    }
  }

  async function handleDeleteTeam(team: Team) {
    if (!confirm(`Delete team "${team.name}" and all its players?`)) return;
    setError(null);
    try {
      await api.deleteTeam(team.id);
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column */}
        <div className="space-y-5 lg:col-span-4">
          {user && (
            <form
              onSubmit={handleCreateTeam}
              className="space-y-3 rounded-md border border-zinc-200 bg-white p-5"
            >
              <div>
                <h2 className="text-sm font-bold text-zinc-900">Create Team</h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Creating a team makes you the Captain of that team.
                </p>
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

              <button
                type="submit"
                disabled={creatingTeam}
                className="w-full rounded-md bg-[#14532d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
              >
                {creatingTeam ? "Creating..." : "Create Team"}
              </button>
            </form>
          )}

          {/* Teams List */}
          <div className="rounded-md border border-zinc-200 bg-white">
            <div className="border-b border-zinc-200 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Teams ({teams.length})
            </div>
            {loading ? (
              <p className="p-4 text-sm text-zinc-500">Loading teams...</p>
            ) : teams.length === 0 ? (
              <p className="p-4 text-sm text-zinc-500">No teams yet.</p>
            ) : (
              <div className="divide-y divide-zinc-100">
                {teams.map((team) => {
                  const active = team.id === selectedTeamId;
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
                        <span
                          className="inline-block h-3 w-3 rounded-sm"
                          style={{ backgroundColor: team.color }}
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
                  <span
                    className="inline-block h-4 w-4 rounded-sm"
                    style={{ backgroundColor: selectedTeam.color }}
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
                {!canManageSelected && isCaptain && (
                  <span className="text-xs text-zinc-500">
                    Owned by another captain
                  </span>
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
                              {formatPlayerName(p, selectedTeam.createdByUserId)}
                              {p.mobileNumber && (
                                <span className="ml-2 text-xs font-normal text-zinc-400">
                                  ({p.mobileNumber})
                                </span>
                              )}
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
    </div>
  );
}
