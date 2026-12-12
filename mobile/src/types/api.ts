export type RoleName =
  | 'ROLE_ADMIN'
  | 'ROLE_ORGANIZER'
  | 'ROLE_TEAM_MANAGER'
  | 'ROLE_SCORER'
  | 'ROLE_VIEWER';

export type PlayerRole = 'BATSMAN' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKETKEEPER';
export type BattingStyle = 'RIGHT_HANDED' | 'LEFT_HANDED';
export type TournamentFormat =
  | 'SINGLE_ROUND_ROBIN'
  | 'DOUBLE_ROUND_ROBIN'
  | 'SINGLE_ELIMINATION'
  | 'DOUBLE_ELIMINATION'
  | 'GROUP_STAGE_KNOCKOUT';
export type TournamentStatus =
  | 'DRAFT'
  | 'REGISTRATION_OPEN'
  | 'REGISTRATION_CLOSED'
  | 'ONGOING'
  | 'COMPLETED'
  | 'CANCELLED';
export type BallType = 'LEATHER' | 'TENNIS' | 'SYNTHETIC';
export type RegistrationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type MatchStatus =
  | 'SCHEDULED'
  | 'LINEUP_SET'
  | 'TOSS_DONE'
  | 'IN_PROGRESS'
  | 'INNINGS_BREAK'
  | 'COMPLETED'
  | 'TIED'
  | 'NO_RESULT'
  | 'ABANDONED'
  | 'CANCELLED';
export type TossDecision = 'BAT' | 'BOWL';
export type ExtraType = 'NONE' | 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE' | 'PENALTY';
export type DismissalType =
  | 'BOWLED'
  | 'CAUGHT'
  | 'LBW'
  | 'RUN_OUT'
  | 'STUMPED'
  | 'HIT_WICKET'
  | 'RETIRED_OUT'
  | 'OBSTRUCTING_FIELD'
  | 'TIMED_OUT'
  | 'HANDLED_BALL';

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface User {
  id: number;
  fullName: string;
  email: string;
  phone?: string;
  profileImageUrl?: string;
  active: boolean;
  roles: RoleName[];
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  user: User;
}

export interface Player {
  id: number;
  fullName: string;
  profileImageUrl?: string;
  jerseyNumber?: number;
  dateOfBirth?: string;
  playerRole: PlayerRole;
  battingStyle: BattingStyle;
  bowlingStyle?: string;
  wicketkeeper: boolean;
  currentTeamId?: number;
  currentTeamName?: string;
  captain: boolean;
  viceCaptain: boolean;
  active: boolean;
  createdAt: string;
}

export interface TeamSummary {
  id: number;
  name: string;
  shortName: string;
  logoUrl?: string;
  city: string;
  homeGround?: string;
  captainPlayerId?: number;
  viceCaptainPlayerId?: number;
  managerUserId: number;
  managerName: string;
  playerCount: number;
  active: boolean;
  createdAt: string;
}

export interface TeamDetail extends TeamSummary {
  players: Player[];
}

export interface TournamentAward {
  id: number;
  awardType: string;
  teamId?: number;
  teamName?: string;
  playerId?: number;
  playerName?: string;
  statValue?: string;
  notes?: string;
  awardedAt: string;
}

export interface Tournament {
  id: number;
  name: string;
  logoUrl?: string;
  description?: string;
  format: TournamentFormat;
  startDate: string;
  endDate: string;
  registrationDeadline: string;
  maxTeams: number;
  minSquadSize: number;
  maxSquadSize: number;
  playingXiSize: number;
  oversPerInnings: number;
  wicketsPerInnings: number;
  ballType: BallType;
  venue: string;
  organizerUserId: number;
  organizerName: string;
  status: TournamentStatus;
  pointsWin: number;
  pointsTie: number;
  pointsNoResult: number;
  pointsLoss: number;
  numGroups: number;
  qualifyPerGroup: number;
  allowSuperOver: boolean;
  allOutFullOversNrr: boolean;
  winnerTeamId?: number;
  winnerTeamName?: string;
  winnerTeamLogoUrl?: string;
  runnerUpTeamId?: number;
  runnerUpTeamName?: string;
  playerOfTournamentId?: number;
  playerOfTournamentName?: string;
  createdAt: string;
  awards: TournamentAward[];
}

export interface SquadPlayer {
  squadId: number;
  playerId: number;
  playerName: string;
  playerRole: PlayerRole;
  battingStyle: BattingStyle;
  bowlingStyle?: string;
  jerseyNumber?: number;
  wicketkeeper: boolean;
  eligible: boolean;
}

export interface TournamentTeamRegistration {
  registrationId: number;
  tournamentId: number;
  teamId: number;
  teamName: string;
  teamShortName: string;
  teamLogoUrl?: string;
  city?: string;
  status: RegistrationStatus;
  groupName?: string;
  reviewNotes?: string;
  squadCount: number;
  registeredAt: string;
  reviewedAt?: string;
  squad: SquadPlayer[];
}

export interface EligiblePreview {
  tournamentId: number;
  tournamentName: string;
  minSquadSize: number;
  maxSquadSize: number;
  teamId: number;
  teamName: string;
  existingTeamPlayers: Player[];
}

export interface TeamLite {
  id: number;
  name: string;
  shortName: string;
  logoUrl?: string;
}

export interface MatchPlayer {
  id: number;
  matchId: number;
  teamId: number;
  playerId: number;
  playerName: string;
  playerRole: PlayerRole;
  battingStyle: BattingStyle;
  bowlingStyle?: string;
  playingXi: boolean;
  substitute: boolean;
  captain: boolean;
  wicketkeeper: boolean;
  battingOrder?: number;
}

export interface Match {
  id: number;
  tournamentId: number;
  tournamentName: string;
  matchNumber: number;
  roundName: string;
  roundOrder: number;
  groupName?: string;
  homeTeam?: TeamLite;
  awayTeam?: TeamLite;
  homeSourceMatchId?: number;
  awaySourceMatchId?: number;
  matchDate?: string;
  matchTime?: string;
  venue: string;
  status: MatchStatus;
  scorerUserId?: number;
  scorerName?: string;
  tossWinnerTeamId?: number;
  tossDecision?: TossDecision;
  winnerTeamId?: number;
  winnerTeamName?: string;
  resultSummary?: string;
  winMargin?: number;
  winType?: string;
  playerOfMatchId?: number;
  playerOfMatchName?: string;
  oversPerInnings: number;
  wicketsPerInnings: number;
  playingXiSize: number;
  targetRuns?: number;
  superOver: boolean;
  parentMatchId?: number;
  homeLineup: MatchPlayer[];
  awayLineup: MatchPlayer[];
}

export interface EligiblePlayersResponse {
  matchId: number;
  tournamentId: number;
  playingXiSize: number;
  homeTeam: TeamLite;
  homeSquad: SquadPlayer[];
  awayTeam: TeamLite;
  awaySquad: SquadPlayer[];
}

export interface BattingRow {
  playerId: number;
  playerName: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  out: boolean;
  dismissalSummary: string;
  striker: boolean;
  nonStriker: boolean;
  battingPosition?: number;
}

export interface BowlingRow {
  playerId: number;
  playerName: string;
  overs: string;
  maidens: number;
  runsConceded: number;
  wickets: number;
  economy: number;
  wides: number;
  noBalls: number;
  currentBowler: boolean;
}

export interface FallOfWicketRow {
  wicketNumber: number;
  score: number;
  overText: string;
  dismissedPlayerId: number;
  dismissedPlayerName: string;
}

export interface PartnershipRow {
  wicketNumber: number;
  batter1Id: number;
  batter1Name: string;
  batter1Runs: number;
  batter1Balls: number;
  batter2Id: number;
  batter2Name: string;
  batter2Runs: number;
  batter2Balls: number;
  extras: number;
  totalRuns: number;
  totalBalls: number;
  active: boolean;
}

export interface DeliverySummary {
  id: number;
  sequenceNumber: number;
  overNumber: number;
  ballInOver: number;
  label: string;
  totalRuns: number;
  wicket: boolean;
  commentary?: string;
}

export interface InningsScorecard {
  inningsId: number;
  inningsNumber: number;
  battingTeamId: number;
  battingTeamName: string;
  battingTeamShortName: string;
  battingTeamLogoUrl?: string;
  bowlingTeamId: number;
  bowlingTeamName: string;
  totalRuns: number;
  totalWickets: number;
  legalBalls: number;
  oversText: string;
  runRate: number;
  requiredRunRate?: number;
  targetRuns?: number;
  completed: boolean;
  allOut: boolean;
  currentStrikerId?: number;
  currentStrikerName?: string;
  currentNonStrikerId?: number;
  currentNonStrikerName?: string;
  currentBowlerId?: number;
  currentBowlerName?: string;
  extras: {
    total: number;
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
    penaltyRuns: number;
  };
  battingTable: BattingRow[];
  bowlingTable: BowlingRow[];
  fallOfWickets: FallOfWicketRow[];
  partnerships: PartnershipRow[];
  recentDeliveries: DeliverySummary[];
  lastBall?: DeliverySummary;
}

export interface MatchScorecard {
  matchId: number;
  tournamentId: number;
  tournamentName: string;
  matchNumber: number;
  roundName: string;
  venue: string;
  status: MatchStatus;
  oversPerInnings: number;
  wicketsPerInnings: number;
  homeTeamId?: number;
  homeTeamName: string;
  homeTeamShortName: string;
  homeTeamLogoUrl?: string;
  awayTeamId?: number;
  awayTeamName: string;
  awayTeamShortName: string;
  awayTeamLogoUrl?: string;
  tossWinnerTeamId?: number;
  tossDecision?: TossDecision;
  targetRuns?: number;
  winnerTeamId?: number;
  winnerTeamName?: string;
  winType?: string;
  winMargin?: number;
  resultSummary?: string;
  playerOfMatchId?: number;
  playerOfMatchName?: string;
  currentInnings?: InningsScorecard;
  innings: InningsScorecard[];
}

export interface PointsTableRow {
  teamId: number;
  teamName: string;
  teamShortName: string;
  teamLogoUrl?: string;
  groupName: string;
  position: number;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  runsFor: number;
  oversFaced: string;
  runsAgainst: number;
  oversBowled: string;
  netRunRate: number;
  qualified: boolean;
}

export interface PointsTableResponse {
  tournamentId: number;
  tournamentName: string;
  groups: { groupName: string; rows: PointsTableRow[] }[];
}

export interface PlayerBattingStats {
  playerId: number;
  playerName: string;
  teamName: string;
  matches: number;
  innings: number;
  runs: number;
  highestScore: number;
  highestNotOut: boolean;
  average: number;
  strikeRate: number;
  fifties: number;
  hundreds: number;
  fours: number;
  sixes: number;
}

export interface PlayerBowlingStats {
  playerId: number;
  playerName: string;
  teamName: string;
  matches: number;
  overs: string;
  runsConceded: number;
  wickets: number;
  bestBowling: string;
  average: number;
  economy: number;
  strikeRate: number;
  maidens: number;
}

export interface TournamentLeaderboard {
  tournamentId: number;
  tournamentName: string;
  topRunScorers: PlayerBattingStats[];
  topWicketTakers: PlayerBowlingStats[];
  bestStrikeRates: PlayerBattingStats[];
  bestEconomies: PlayerBowlingStats[];
  mostSixes: PlayerBattingStats[];
  mostFours: PlayerBattingStats[];
  playerOfTournamentStandings: {
    playerId: number;
    playerName: string;
    teamName: string;
    matches: number;
    runs: number;
    wickets: number;
    fantasyPoints: number;
  }[];
}

export interface PlayerCareerStats {
  playerId: number;
  playerName: string;
  batting: PlayerBattingStats;
  bowling: PlayerBowlingStats;
}

export interface ScoreCorrection {
  id: number;
  matchId: number;
  inningsId: number;
  deliveryId?: number;
  actionType: string;
  previousPayload?: string;
  newPayload?: string;
  reason: string;
  correctedByUserId: number;
  correctedByName: string;
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: string;
  referenceType?: string;
  referenceId?: number;
  read: boolean;
  createdAt: string;
}

export interface RecordDeliveryPayload {
  strikerId?: number;
  nonStrikerId?: number;
  bowlerId?: number;
  batRuns: number;
  extraRuns: number;
  extraType: ExtraType;
  secondaryExtraType?: ExtraType;
  wicket: boolean;
  dismissalType?: DismissalType;
  dismissedPlayerId?: number;
  fielderId?: number;
  nextBatterId?: number;
  nextBowlerId?: number;
  clientDeliveryId: string;
  commentary?: string;
}
