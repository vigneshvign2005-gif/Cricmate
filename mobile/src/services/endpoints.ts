import { apiClient } from './apiClient';
import {
  ApiResponse,
  AuthResponse,
  EligiblePlayersResponse,
  EligiblePreview,
  Match,
  MatchScorecard,
  NotificationItem,
  PageResponse,
  Player,
  PlayerCareerStats,
  PointsTableResponse,
  RecordDeliveryPayload,
  ScoreCorrection,
  SquadPlayer,
  TeamDetail,
  TeamSummary,
  Tournament,
  TournamentAward,
  TournamentLeaderboard,
  TournamentTeamRegistration,
  User,
} from '../types/api';

const unwrap = <T>(res: { data: ApiResponse<T> }): T => res.data.data;

export const authApi = {
  register: (body: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    role?: string;
  }) => apiClient.post<ApiResponse<AuthResponse>>('/auth/register', body).then(unwrap),
  login: (body: { email: string; password: string }) =>
    apiClient.post<ApiResponse<AuthResponse>>('/auth/login', body).then(unwrap),
  logout: (refreshToken?: string | null) =>
    apiClient.post<ApiResponse<void>>('/auth/logout', { refreshToken }).then(unwrap),
  forgotPassword: (email: string) =>
    apiClient
      .post<ApiResponse<{ message: string; resetToken?: string }>>('/auth/forgot-password', { email })
      .then(unwrap),
  resetPassword: (body: { token: string; newPassword: string }) =>
    apiClient.post<ApiResponse<void>>('/auth/reset-password', body).then(unwrap),
};

export const userApi = {
  me: () => apiClient.get<ApiResponse<User>>('/users/me').then(unwrap),
  updateMe: (body: { fullName: string; phone?: string; profileImageUrl?: string }) =>
    apiClient.put<ApiResponse<User>>('/users/me', body).then(unwrap),
  listUsers: (page = 0, size = 30, search?: string) =>
    apiClient.get<ApiResponse<PageResponse<User>>>('/users', { params: { page, size, search } }).then(unwrap),
  listByRole: (roleName: string) =>
    apiClient.get<ApiResponse<User[]>>(`/users/by-role/${roleName}`).then(unwrap),
  assignRoles: (id: number, roles: string[]) =>
    apiClient.put<ApiResponse<User>>(`/users/${id}/roles`, { roles }).then(unwrap),
  updateStatus: (id: number, active: boolean) =>
    apiClient.put<ApiResponse<User>>(`/users/${id}/status`, { active }).then(unwrap),
};

export const teamApi = {
  list: (params?: { search?: string; mine?: boolean; page?: number; size?: number }) =>
    apiClient.get<ApiResponse<PageResponse<TeamSummary>>>('/teams', { params }).then(unwrap),
  get: (id: number) => apiClient.get<ApiResponse<TeamDetail>>(`/teams/${id}`).then(unwrap),
  create: (body: { name: string; shortName: string; logoUrl?: string; city: string; homeGround?: string }) =>
    apiClient.post<ApiResponse<TeamDetail>>('/teams', body).then(unwrap),
  update: (
    id: number,
    body: {
      name: string;
      shortName: string;
      logoUrl?: string;
      city: string;
      homeGround?: string;
      captainPlayerId?: number;
      viceCaptainPlayerId?: number;
    }
  ) => apiClient.put<ApiResponse<TeamDetail>>(`/teams/${id}`, body).then(unwrap),
  assignLeadership: (id: number, body: { captainPlayerId?: number; viceCaptainPlayerId?: number }) =>
    apiClient.put<ApiResponse<TeamDetail>>(`/teams/${id}/leadership`, body).then(unwrap),
  delete: (id: number) => apiClient.delete<ApiResponse<void>>(`/teams/${id}`).then(unwrap),
};

export const playerApi = {
  listByTeam: (teamId: number) =>
    apiClient.get<ApiResponse<Player[]>>(`/teams/${teamId}/players`).then(unwrap),
  addToTeam: (teamId: number, body: Record<string, unknown>) =>
    apiClient.post<ApiResponse<Player>>(`/teams/${teamId}/players`, body).then(unwrap),
  get: (id: number) => apiClient.get<ApiResponse<Player>>(`/players/${id}`).then(unwrap),
  update: (id: number, body: Record<string, unknown>) =>
    apiClient.put<ApiResponse<Player>>(`/players/${id}`, body).then(unwrap),
  removeFromTeam: (id: number) => apiClient.delete<ApiResponse<void>>(`/players/${id}`).then(unwrap),
  transfer: (id: number, body: { targetTeamId: number; jerseyNumber?: number }) =>
    apiClient.post<ApiResponse<Player>>(`/players/${id}/transfer`, body).then(unwrap),
  stats: (id: number) =>
    apiClient.get<ApiResponse<PlayerCareerStats>>(`/players/${id}/statistics`).then(unwrap),
};

export const tournamentApi = {
  list: (params?: { status?: string; search?: string; page?: number; size?: number }) =>
    apiClient.get<ApiResponse<PageResponse<Tournament>>>('/tournaments', { params }).then(unwrap),
  get: (id: number) => apiClient.get<ApiResponse<Tournament>>(`/tournaments/${id}`).then(unwrap),
  create: (body: Record<string, unknown>) =>
    apiClient.post<ApiResponse<Tournament>>('/tournaments', body).then(unwrap),
  update: (id: number, body: Record<string, unknown>) =>
    apiClient.put<ApiResponse<Tournament>>(`/tournaments/${id}`, body).then(unwrap),
  deleteDraft: (id: number) => apiClient.delete<ApiResponse<void>>(`/tournaments/${id}`).then(unwrap),
  openRegistration: (id: number) =>
    apiClient.post<ApiResponse<Tournament>>(`/tournaments/${id}/open-registration`).then(unwrap),
  closeRegistration: (id: number) =>
    apiClient.post<ApiResponse<Tournament>>(`/tournaments/${id}/close-registration`).then(unwrap),
  awards: (id: number) =>
    apiClient.get<ApiResponse<TournamentAward[]>>(`/tournaments/${id}/awards`).then(unwrap),
  eligiblePreview: (tournamentId: number, teamId: number) =>
    apiClient
      .get<ApiResponse<EligiblePreview>>(`/tournaments/${tournamentId}/registrations/eligible-preview`, {
        params: { teamId },
      })
      .then(unwrap),
  registerTeam: (tournamentId: number, body: { teamId: number; playerIds?: number[] }) =>
    apiClient
      .post<ApiResponse<TournamentTeamRegistration>>(`/tournaments/${tournamentId}/registrations`, body)
      .then(unwrap),
  listTeams: (tournamentId: number, status?: string) =>
    apiClient
      .get<ApiResponse<TournamentTeamRegistration[]>>(`/tournaments/${tournamentId}/teams`, {
        params: status ? { status } : undefined,
      })
      .then(unwrap),
  getSquad: (tournamentId: number, teamId: number) =>
    apiClient.get<ApiResponse<SquadPlayer[]>>(`/tournaments/${tournamentId}/teams/${teamId}/squad`).then(unwrap),
  approveRegistration: (tournamentId: number, registrationId: number, groupName?: string) =>
    apiClient
      .post<ApiResponse<TournamentTeamRegistration>>(
        `/tournaments/${tournamentId}/registrations/${registrationId}/approve`,
        groupName ? { groupName } : {}
      )
      .then(unwrap),
  rejectRegistration: (tournamentId: number, registrationId: number, reviewNotes?: string) =>
    apiClient
      .post<ApiResponse<TournamentTeamRegistration>>(
        `/tournaments/${tournamentId}/registrations/${registrationId}/reject`,
        { reviewNotes }
      )
      .then(unwrap),
  generateFixtures: (tournamentId: number, body?: Record<string, unknown>) =>
    apiClient.post<ApiResponse<Match[]>>(`/tournaments/${tournamentId}/fixtures/generate`, body || {}).then(unwrap),
  listFixtures: (tournamentId: number) =>
    apiClient.get<ApiResponse<Match[]>>(`/tournaments/${tournamentId}/fixtures`).then(unwrap),
  advanceKnockouts: (tournamentId: number) =>
    apiClient.post<ApiResponse<Match[]>>(`/tournaments/${tournamentId}/fixtures/advance-knockouts`).then(unwrap),
  pointsTable: (tournamentId: number) =>
    apiClient.get<ApiResponse<PointsTableResponse>>(`/tournaments/${tournamentId}/points-table`).then(unwrap),
  leaderboard: (tournamentId: number) =>
    apiClient.get<ApiResponse<TournamentLeaderboard>>(`/tournaments/${tournamentId}/leaderboard`).then(unwrap),
};

export const matchApi = {
  liveFeed: (page = 0, size = 20) =>
    apiClient.get<ApiResponse<PageResponse<Match>>>('/matches/live', { params: { page, size } }).then(unwrap),
  history: (params?: { tournamentId?: number; page?: number; size?: number }) =>
    apiClient.get<ApiResponse<PageResponse<Match>>>('/matches/history', { params }).then(unwrap),
  historyDetail: (matchId: number) =>
    apiClient
      .get<ApiResponse<{ scorecard: MatchScorecard; corrections: ScoreCorrection[] }>>(`/matches/${matchId}/history`)
      .then(unwrap),
  assigned: () => apiClient.get<ApiResponse<Match[]>>('/matches/assigned').then(unwrap),
  get: (id: number) => apiClient.get<ApiResponse<Match>>(`/matches/${id}`).then(unwrap),
  reschedule: (id: number, body: { matchDate: string; matchTime: string; venue?: string }) =>
    apiClient.put<ApiResponse<Match>>(`/matches/${id}/schedule`, body).then(unwrap),
  cancel: (id: number) => apiClient.post<ApiResponse<Match>>(`/matches/${id}/cancel`).then(unwrap),
  assignScorer: (id: number, scorerUserId: number) =>
    apiClient.put<ApiResponse<Match>>(`/matches/${id}/scorer`, { scorerUserId }).then(unwrap),
  eligiblePlayers: (id: number) =>
    apiClient.get<ApiResponse<EligiblePlayersResponse>>(`/matches/${id}/eligible-players`).then(unwrap),
  savePlayingXi: (id: number, teams: unknown[]) =>
    apiClient.post<ApiResponse<Match>>(`/matches/${id}/playing-xi`, { teams }).then(unwrap),
  recordToss: (id: number, body: { tossWinnerTeamId: number; tossDecision: 'BAT' | 'BOWL' }) =>
    apiClient.post<ApiResponse<Match>>(`/matches/${id}/toss`, body).then(unwrap),
  startInnings: (
    id: number,
    body: { battingTeamId?: number; strikerId: number; nonStrikerId: number; bowlerId: number }
  ) => apiClient.post<ApiResponse<MatchScorecard>>(`/matches/${id}/innings`, body).then(unwrap),
  startSuperOver: (id: number) =>
    apiClient.post<ApiResponse<MatchScorecard>>(`/matches/${id}/super-over`).then(unwrap),
  getLive: (id: number) => apiClient.get<ApiResponse<MatchScorecard>>(`/matches/${id}/live`).then(unwrap),
  getScorecard: (id: number) => apiClient.get<ApiResponse<MatchScorecard>>(`/matches/${id}/scorecard`).then(unwrap),
  setActivePlayers: (
    inningsId: number,
    body: { strikerId?: number; nonStrikerId?: number; bowlerId?: number }
  ) => apiClient.put<ApiResponse<MatchScorecard>>(`/innings/${inningsId}/active-players`, body).then(unwrap),
  recordDelivery: (inningsId: number, body: RecordDeliveryPayload) =>
    apiClient.post<ApiResponse<MatchScorecard>>(`/innings/${inningsId}/deliveries`, body).then(unwrap),
  undoLast: (inningsId: number, reason?: string) =>
    apiClient.post<ApiResponse<MatchScorecard>>(`/innings/${inningsId}/undo`, { reason }).then(unwrap),
  correctDelivery: (inningsId: number, body: Record<string, unknown>) =>
    apiClient.post<ApiResponse<MatchScorecard>>(`/innings/${inningsId}/corrections`, body).then(unwrap),
};

export const notificationApi = {
  list: (page = 0, size = 30) =>
    apiClient.get<ApiResponse<PageResponse<NotificationItem>>>('/notifications', { params: { page, size } }).then(unwrap),
  unreadCount: () =>
    apiClient.get<ApiResponse<{ unreadCount: number }>>('/notifications/unread-count').then(unwrap),
  markRead: (id: number) =>
    apiClient.put<ApiResponse<NotificationItem>>(`/notifications/${id}/read`).then(unwrap),
  markAllRead: () => apiClient.put<ApiResponse<void>>('/notifications/read-all').then(unwrap),
};
