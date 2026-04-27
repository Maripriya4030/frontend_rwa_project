// =============================================================================
// types/polls.ts — Module 6: Polls
// =============================================================================

export type PollType =
  | "yes_no"
  | "single_choice"
  | "multiple_choice"
  | "rating"
  | "text";

export type PollStatus = "active" | "closed";

export type EligibleVoters = "all_residents" | "owners_only";

export interface PollOption {
  option:     string;
  voteCount:  number;
  percentage: number;
}

export interface Poll {
  id:                 string;
  question:           string;
  pollType:           PollType;
  options:            PollOption[] | null;
  eligibleVoters:     EligibleVoters;
  votingPeriodStart:  string;   // ISO
  votingPeriodEnd:    string;   // ISO
  showLiveResults:    boolean;
  showVoterNames:     boolean;
  status:             PollStatus;
  totalVotes:         number;
  hasVoted:           boolean;
  myVote:             VoteRequest | null;
  createdBy:          string;
  createdAt:          string;
}

export interface CreatePollRequest {
  question:           string;
  pollType:           PollType;
  options?:           string[] | null;
  eligibleVoters:     EligibleVoters;
  votingPeriodStart:  string;
  votingPeriodEnd:    string;
  showLiveResults?:   boolean;
  showVoterNames?:    boolean;
}

export interface VoteRequest {
  selectedOptions?: string[];
  ratingValue?:     number;
  textResponse?:    string;
}

// ── Result unions ─────────────────────────────────────────────────────────────

export type PollsResult =
  | { success: true;  data: Poll[] }
  | { success: false; error: string };

export type PollResult =
  | { success: true;  data: Poll }
  | { success: false; error: string };

export type SimpleResult =
  | { success: true;  message: string }
  | { success: false; error: string };
