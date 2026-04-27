// =============================================================================
// services/pollsService.ts — Polls API calls
//
// POLLS  /api/polls
//   GET  /api/polls                    all roles (?status=active)
//   GET  /api/polls/{id}               all roles
//   POST /api/polls                    SA PR SE
//   PUT  /api/polls/{id}               SA PR SE (before any votes)
//   POST /api/polls/{id}/vote          all eligible
//   PUT  /api/polls/{id}/close         SA PR SE
// =============================================================================

import { apiFetch, extractError } from "./apiFetch";
import type {
  Poll,
  PollOption,
  CreatePollRequest,
  VoteRequest,
  PollsResult,
  PollResult,
  SimpleResult,
} from "../types/polls";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapPollOption(raw: any): PollOption {
  return {
    option:     raw.option     ?? "",
    voteCount:  raw.voteCount  ?? 0,
    percentage: raw.percentage ?? 0,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapPoll(raw: any): Poll {
  return {
    id:                raw.id,
    question:          raw.question          ?? "",
    pollType:          raw.pollType          ?? "yes_no",
    options:           Array.isArray(raw.options) ? raw.options.map(mapPollOption) : null,
    eligibleVoters:    raw.eligibleVoters    ?? "all_residents",
    votingPeriodStart: raw.votingPeriodStart ?? "",
    votingPeriodEnd:   raw.votingPeriodEnd   ?? "",
    showLiveResults:   raw.showLiveResults   ?? true,
    showVoterNames:    raw.showVoterNames    ?? false,
    status:            raw.status            ?? "active",
    totalVotes:        raw.totalVotes        ?? 0,
    hasVoted:          raw.hasVoted          ?? false,
    myVote:            raw.myVote            ?? null,
    createdBy:         raw.createdBy         ?? "",
    createdAt:         raw.createdAt         ?? new Date().toISOString(),
  };
}

/** GET /api/polls — list polls, optional ?status=active filter */
export async function getPolls(status?: string): Promise<PollsResult> {
  const p = new URLSearchParams();
  if (status) p.set("status", status);
  try {
    const res = await apiFetch(`/api/polls${p.size ? `?${p}` : ""}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    const raw: unknown[] = await res.json();
    return { success: true, data: raw.map(mapPoll) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** GET /api/polls/{id} — poll detail + results (if allowed) */
export async function getPoll(id: string): Promise<PollResult> {
  try {
    const res = await apiFetch(`/api/polls/${id}`);
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: mapPoll(await res.json()) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/polls — SA PR SE create poll */
export async function createPoll(payload: CreatePollRequest): Promise<PollResult> {
  try {
    const res = await apiFetch("/api/polls", {
      method: "POST",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: mapPoll(await res.json()) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PUT /api/polls/{id} — SA PR SE update poll (only before any votes) */
export async function updatePoll(
  id:      string,
  payload: Partial<CreatePollRequest>,
): Promise<PollResult> {
  try {
    const res = await apiFetch(`/api/polls/${id}`, {
      method: "PUT",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    return { success: true, data: mapPoll(await res.json()) };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** POST /api/polls/{id}/vote — submit vote */
export async function vote(id: string, payload: VoteRequest): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/polls/${id}/vote`, {
      method: "POST",
      body:   JSON.stringify(payload),
    });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Vote submitted." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

/** PUT /api/polls/{id}/close — SA PR SE close poll manually */
export async function closePoll(id: string): Promise<SimpleResult> {
  try {
    const res = await apiFetch(`/api/polls/${id}/close`, { method: "PUT" });
    if (!res.ok) return { success: false, error: await extractError(res) };
    const data = await res.json();
    return { success: true, message: data.message ?? "Poll closed." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}
