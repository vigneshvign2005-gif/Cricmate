-- CricMate Complete MySQL 8+ Database Schema
-- Create database and apply all tables, foreign keys, unique constraints, and indexes.

CREATE DATABASE IF NOT EXISTS cricmate
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE cricmate;

-- Note: Keep in sync with backend/src/main/resources/db/migration/V1__initial_schema.sql and V2__seed_roles.sql

CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(180) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(30) NULL,
    profile_image_url VARCHAR(500) NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_users_email UNIQUE (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS roles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(40) NOT NULL,
    description VARCHAR(255) NULL,
    CONSTRAINT uk_roles_name UNIQUE (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_roles (
    user_id BIGINT NOT NULL,
    role_id BIGINT NOT NULL,
    assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, role_id),
    CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS refresh_tokens (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    token_hash VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    revoked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_refresh_tokens_hash UNIQUE (token_hash),
    CONSTRAINT fk_refresh_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_refresh_tokens_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    token VARCHAR(120) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_password_reset_token UNIQUE (token),
    CONSTRAINT fk_password_reset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_password_reset_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS teams (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    short_name VARCHAR(12) NOT NULL,
    logo_url VARCHAR(500) NULL,
    city VARCHAR(100) NOT NULL,
    home_ground VARCHAR(150) NULL,
    captain_player_id BIGINT NULL,
    vice_captain_player_id BIGINT NULL,
    manager_user_id BIGINT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_teams_name UNIQUE (name),
    CONSTRAINT fk_teams_manager FOREIGN KEY (manager_user_id) REFERENCES users(id),
    INDEX idx_teams_manager (manager_user_id),
    INDEX idx_teams_active (active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS players (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    profile_image_url VARCHAR(500) NULL,
    jersey_number INT NULL,
    date_of_birth DATE NULL,
    player_role VARCHAR(30) NOT NULL,
    batting_style VARCHAR(30) NOT NULL,
    bowling_style VARCHAR(50) NULL,
    is_wicketkeeper BOOLEAN NOT NULL DEFAULT FALSE,
    current_team_id BIGINT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_players_current_team FOREIGN KEY (current_team_id) REFERENCES teams(id) ON DELETE SET NULL,
    INDEX idx_players_current_team (current_team_id),
    INDEX idx_players_role (player_role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE teams
    ADD CONSTRAINT fk_teams_captain FOREIGN KEY (captain_player_id) REFERENCES players(id) ON DELETE SET NULL;
ALTER TABLE teams
    ADD CONSTRAINT fk_teams_vice_captain FOREIGN KEY (vice_captain_player_id) REFERENCES players(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS team_members (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    team_id BIGINT NOT NULL,
    player_id BIGINT NOT NULL,
    jersey_number INT NULL,
    is_captain BOOLEAN NOT NULL DEFAULT FALSE,
    is_vice_captain BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    left_at TIMESTAMP NULL,
    CONSTRAINT fk_team_members_team FOREIGN KEY (team_id) REFERENCES teams(id),
    CONSTRAINT fk_team_members_player FOREIGN KEY (player_id) REFERENCES players(id),
    INDEX idx_team_members_team_active (team_id, is_active),
    INDEX idx_team_members_player (player_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tournaments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    logo_url VARCHAR(500) NULL,
    description TEXT NULL,
    format VARCHAR(40) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    registration_deadline DATE NOT NULL,
    max_teams INT NOT NULL,
    min_squad_size INT NOT NULL DEFAULT 11,
    max_squad_size INT NOT NULL DEFAULT 18,
    playing_xi_size INT NOT NULL DEFAULT 11,
    overs_per_innings INT NOT NULL DEFAULT 20,
    wickets_per_innings INT NOT NULL DEFAULT 10,
    ball_type VARCHAR(30) NOT NULL DEFAULT 'LEATHER',
    venue VARCHAR(200) NOT NULL,
    organizer_user_id BIGINT NOT NULL,
    status VARCHAR(35) NOT NULL DEFAULT 'DRAFT',
    points_win INT NOT NULL DEFAULT 2,
    points_tie INT NOT NULL DEFAULT 1,
    points_no_result INT NOT NULL DEFAULT 1,
    points_loss INT NOT NULL DEFAULT 0,
    num_groups INT NOT NULL DEFAULT 2,
    qualify_per_group INT NOT NULL DEFAULT 2,
    allow_super_over BOOLEAN NOT NULL DEFAULT TRUE,
    all_out_full_overs_nrr BOOLEAN NOT NULL DEFAULT TRUE,
    winner_team_id BIGINT NULL,
    runner_up_team_id BIGINT NULL,
    player_of_tournament_id BIGINT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_tournaments_organizer FOREIGN KEY (organizer_user_id) REFERENCES users(id),
    CONSTRAINT fk_tournaments_winner FOREIGN KEY (winner_team_id) REFERENCES teams(id),
    CONSTRAINT fk_tournaments_runner_up FOREIGN KEY (runner_up_team_id) REFERENCES teams(id),
    CONSTRAINT fk_tournaments_pot FOREIGN KEY (player_of_tournament_id) REFERENCES players(id),
    INDEX idx_tournaments_status (status),
    INDEX idx_tournaments_organizer (organizer_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tournament_teams (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tournament_id BIGINT NOT NULL,
    team_id BIGINT NOT NULL,
    registration_status VARCHAR(25) NOT NULL DEFAULT 'PENDING',
    group_name VARCHAR(30) NULL,
    submitted_by_user_id BIGINT NOT NULL,
    reviewed_by_user_id BIGINT NULL,
    review_notes VARCHAR(500) NULL,
    registered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TIMESTAMP NULL,
    CONSTRAINT uk_tournament_teams UNIQUE (tournament_id, team_id),
    CONSTRAINT fk_tournament_teams_tournament FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE,
    CONSTRAINT fk_tournament_teams_team FOREIGN KEY (team_id) REFERENCES teams(id),
    CONSTRAINT fk_tournament_teams_submitter FOREIGN KEY (submitted_by_user_id) REFERENCES users(id),
    CONSTRAINT fk_tournament_teams_reviewer FOREIGN KEY (reviewed_by_user_id) REFERENCES users(id),
    INDEX idx_tournament_teams_status (tournament_id, registration_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tournament_squads (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tournament_id BIGINT NOT NULL,
    tournament_team_id BIGINT NOT NULL,
    team_id BIGINT NOT NULL,
    player_id BIGINT NOT NULL,
    player_name_snapshot VARCHAR(120) NOT NULL,
    player_role_snapshot VARCHAR(30) NOT NULL,
    batting_style_snapshot VARCHAR(30) NOT NULL,
    bowling_style_snapshot VARCHAR(50) NULL,
    jersey_number_snapshot INT NULL,
    is_wicketkeeper_snapshot BOOLEAN NOT NULL DEFAULT FALSE,
    is_eligible BOOLEAN NOT NULL DEFAULT TRUE,
    added_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_tournament_squads_player UNIQUE (tournament_id, team_id, player_id),
    CONSTRAINT fk_tsquad_tournament FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE,
    CONSTRAINT fk_tsquad_tteam FOREIGN KEY (tournament_team_id) REFERENCES tournament_teams(id) ON DELETE CASCADE,
    CONSTRAINT fk_tsquad_team FOREIGN KEY (team_id) REFERENCES teams(id),
    CONSTRAINT fk_tsquad_player FOREIGN KEY (player_id) REFERENCES players(id),
    INDEX idx_tsquad_team (tournament_id, team_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS matches (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tournament_id BIGINT NOT NULL,
    match_number INT NOT NULL,
    round_name VARCHAR(60) NOT NULL,
    round_order INT NOT NULL DEFAULT 1,
    group_name VARCHAR(30) NULL,
    bracket_slot INT NULL,
    home_team_id BIGINT NULL,
    away_team_id BIGINT NULL,
    home_source_match_id BIGINT NULL,
    away_source_match_id BIGINT NULL,
    match_date DATE NULL,
    match_time TIME NULL,
    venue VARCHAR(200) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'SCHEDULED',
    scorer_user_id BIGINT NULL,
    toss_winner_team_id BIGINT NULL,
    toss_decision VARCHAR(10) NULL,
    winner_team_id BIGINT NULL,
    result_summary VARCHAR(255) NULL,
    win_margin INT NULL,
    win_type VARCHAR(25) NULL,
    player_of_match_id BIGINT NULL,
    overs_per_innings INT NOT NULL,
    wickets_per_innings INT NOT NULL DEFAULT 10,
    target_runs INT NULL,
    is_super_over BOOLEAN NOT NULL DEFAULT FALSE,
    parent_match_id BIGINT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_matches_tournament_number UNIQUE (tournament_id, match_number),
    CONSTRAINT fk_matches_tournament FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE,
    CONSTRAINT fk_matches_home_team FOREIGN KEY (home_team_id) REFERENCES teams(id),
    CONSTRAINT fk_matches_away_team FOREIGN KEY (away_team_id) REFERENCES teams(id),
    CONSTRAINT fk_matches_home_src FOREIGN KEY (home_source_match_id) REFERENCES matches(id) ON DELETE SET NULL,
    CONSTRAINT fk_matches_away_src FOREIGN KEY (away_source_match_id) REFERENCES matches(id) ON DELETE SET NULL,
    CONSTRAINT fk_matches_scorer FOREIGN KEY (scorer_user_id) REFERENCES users(id),
    CONSTRAINT fk_matches_toss_winner FOREIGN KEY (toss_winner_team_id) REFERENCES teams(id),
    CONSTRAINT fk_matches_winner FOREIGN KEY (winner_team_id) REFERENCES teams(id),
    CONSTRAINT fk_matches_potm FOREIGN KEY (player_of_match_id) REFERENCES players(id),
    CONSTRAINT fk_matches_parent FOREIGN KEY (parent_match_id) REFERENCES matches(id) ON DELETE SET NULL,
    INDEX idx_matches_tournament_status (tournament_id, status),
    INDEX idx_matches_schedule (match_date, match_time),
    INDEX idx_matches_scorer (scorer_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS match_players (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    match_id BIGINT NOT NULL,
    team_id BIGINT NOT NULL,
    player_id BIGINT NOT NULL,
    tournament_squad_id BIGINT NOT NULL,
    player_name_snapshot VARCHAR(120) NOT NULL,
    player_role_snapshot VARCHAR(30) NOT NULL,
    batting_style_snapshot VARCHAR(30) NOT NULL,
    bowling_style_snapshot VARCHAR(50) NULL,
    is_playing_xi BOOLEAN NOT NULL DEFAULT TRUE,
    is_substitute BOOLEAN NOT NULL DEFAULT FALSE,
    is_captain BOOLEAN NOT NULL DEFAULT FALSE,
    is_wicketkeeper BOOLEAN NOT NULL DEFAULT FALSE,
    batting_order INT NULL,
    CONSTRAINT uk_match_players_unique UNIQUE (match_id, player_id),
    CONSTRAINT fk_match_players_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
    CONSTRAINT fk_match_players_team FOREIGN KEY (team_id) REFERENCES teams(id),
    CONSTRAINT fk_match_players_player FOREIGN KEY (player_id) REFERENCES players(id),
    CONSTRAINT fk_match_players_tsquad FOREIGN KEY (tournament_squad_id) REFERENCES tournament_squads(id),
    INDEX idx_match_players_team (match_id, team_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS innings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    match_id BIGINT NOT NULL,
    innings_number INT NOT NULL,
    batting_team_id BIGINT NOT NULL,
    bowling_team_id BIGINT NOT NULL,
    total_runs INT NOT NULL DEFAULT 0,
    total_wickets INT NOT NULL DEFAULT 0,
    legal_balls INT NOT NULL DEFAULT 0,
    overs_completed_text VARCHAR(15) NOT NULL DEFAULT '0.0',
    extras_total INT NOT NULL DEFAULT 0,
    wides INT NOT NULL DEFAULT 0,
    no_balls INT NOT NULL DEFAULT 0,
    byes INT NOT NULL DEFAULT 0,
    leg_byes INT NOT NULL DEFAULT 0,
    penalty_runs INT NOT NULL DEFAULT 0,
    target_runs INT NULL,
    is_completed BOOLEAN NOT NULL DEFAULT FALSE,
    is_all_out BOOLEAN NOT NULL DEFAULT FALSE,
    current_striker_id BIGINT NULL,
    current_non_striker_id BIGINT NULL,
    current_bowler_id BIGINT NULL,
    started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    CONSTRAINT uk_innings_match_num UNIQUE (match_id, innings_number),
    CONSTRAINT fk_innings_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
    CONSTRAINT fk_innings_batting_team FOREIGN KEY (batting_team_id) REFERENCES teams(id),
    CONSTRAINT fk_innings_bowling_team FOREIGN KEY (bowling_team_id) REFERENCES teams(id),
    CONSTRAINT fk_innings_striker FOREIGN KEY (current_striker_id) REFERENCES players(id),
    CONSTRAINT fk_innings_non_striker FOREIGN KEY (current_non_striker_id) REFERENCES players(id),
    CONSTRAINT fk_innings_bowler FOREIGN KEY (current_bowler_id) REFERENCES players(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS deliveries (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    match_id BIGINT NOT NULL,
    innings_id BIGINT NOT NULL,
    sequence_number INT NOT NULL,
    over_number INT NOT NULL,
    ball_in_over INT NOT NULL,
    legal_ball_number INT NOT NULL,
    striker_id BIGINT NOT NULL,
    non_striker_id BIGINT NOT NULL,
    bowler_id BIGINT NOT NULL,
    bat_runs INT NOT NULL DEFAULT 0,
    extra_runs INT NOT NULL DEFAULT 0,
    total_runs INT NOT NULL DEFAULT 0,
    extra_type VARCHAR(20) NOT NULL DEFAULT 'NONE',
    secondary_extra_type VARCHAR(20) NOT NULL DEFAULT 'NONE',
    is_legal_delivery BOOLEAN NOT NULL DEFAULT TRUE,
    is_four BOOLEAN NOT NULL DEFAULT FALSE,
    is_six BOOLEAN NOT NULL DEFAULT FALSE,
    is_wicket BOOLEAN NOT NULL DEFAULT FALSE,
    dismissal_type VARCHAR(30) NULL,
    dismissed_player_id BIGINT NULL,
    fielder_id BIGINT NULL,
    bowler_credited_wicket BOOLEAN NOT NULL DEFAULT FALSE,
    client_delivery_id VARCHAR(100) NULL,
    scorer_id BIGINT NOT NULL,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    commentary VARCHAR(300) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_deliveries_client_id UNIQUE (innings_id, client_delivery_id),
    CONSTRAINT fk_deliveries_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
    CONSTRAINT fk_deliveries_innings FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE,
    CONSTRAINT fk_deliveries_striker FOREIGN KEY (striker_id) REFERENCES players(id),
    CONSTRAINT fk_deliveries_non_striker FOREIGN KEY (non_striker_id) REFERENCES players(id),
    CONSTRAINT fk_deliveries_bowler FOREIGN KEY (bowler_id) REFERENCES players(id),
    CONSTRAINT fk_deliveries_dismissed FOREIGN KEY (dismissed_player_id) REFERENCES players(id),
    CONSTRAINT fk_deliveries_fielder FOREIGN KEY (fielder_id) REFERENCES players(id),
    CONSTRAINT fk_deliveries_scorer FOREIGN KEY (scorer_id) REFERENCES users(id),
    INDEX idx_deliveries_innings_seq (innings_id, is_deleted, sequence_number),
    INDEX idx_deliveries_match (match_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wickets (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    match_id BIGINT NOT NULL,
    innings_id BIGINT NOT NULL,
    delivery_id BIGINT NOT NULL,
    wicket_number INT NOT NULL,
    dismissed_player_id BIGINT NOT NULL,
    bowler_id BIGINT NOT NULL,
    fielder_id BIGINT NULL,
    dismissal_type VARCHAR(30) NOT NULL,
    bowler_credited BOOLEAN NOT NULL DEFAULT TRUE,
    team_score_at_wicket INT NOT NULL,
    over_at_wicket VARCHAR(15) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_wickets_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
    CONSTRAINT fk_wickets_innings FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE,
    CONSTRAINT fk_wickets_delivery FOREIGN KEY (delivery_id) REFERENCES deliveries(id) ON DELETE CASCADE,
    CONSTRAINT fk_wickets_dismissed FOREIGN KEY (dismissed_player_id) REFERENCES players(id),
    CONSTRAINT fk_wickets_bowler FOREIGN KEY (bowler_id) REFERENCES players(id),
    CONSTRAINT fk_wickets_fielder FOREIGN KEY (fielder_id) REFERENCES players(id),
    INDEX idx_wickets_innings (innings_id, wicket_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fall_of_wickets (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    match_id BIGINT NOT NULL,
    innings_id BIGINT NOT NULL,
    wicket_number INT NOT NULL,
    score INT NOT NULL,
    over_text VARCHAR(15) NOT NULL,
    dismissed_player_id BIGINT NOT NULL,
    dismissed_player_name VARCHAR(120) NOT NULL,
    delivery_id BIGINT NOT NULL,
    CONSTRAINT fk_fow_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
    CONSTRAINT fk_fow_innings FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE,
    CONSTRAINT fk_fow_player FOREIGN KEY (dismissed_player_id) REFERENCES players(id),
    CONSTRAINT fk_fow_delivery FOREIGN KEY (delivery_id) REFERENCES deliveries(id) ON DELETE CASCADE,
    INDEX idx_fow_innings (innings_id, wicket_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS partnerships (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    match_id BIGINT NOT NULL,
    innings_id BIGINT NOT NULL,
    wicket_number INT NOT NULL,
    batter1_id BIGINT NOT NULL,
    batter2_id BIGINT NOT NULL,
    batter1_runs INT NOT NULL DEFAULT 0,
    batter1_balls INT NOT NULL DEFAULT 0,
    batter2_runs INT NOT NULL DEFAULT 0,
    batter2_balls INT NOT NULL DEFAULT 0,
    extras INT NOT NULL DEFAULT 0,
    total_runs INT NOT NULL DEFAULT 0,
    total_balls INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT fk_partnerships_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
    CONSTRAINT fk_partnerships_innings FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE,
    CONSTRAINT fk_partnerships_b1 FOREIGN KEY (batter1_id) REFERENCES players(id),
    CONSTRAINT fk_partnerships_b2 FOREIGN KEY (batter2_id) REFERENCES players(id),
    INDEX idx_partnerships_innings (innings_id, wicket_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS points_table (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tournament_id BIGINT NOT NULL,
    team_id BIGINT NOT NULL,
    group_name VARCHAR(30) NULL,
    played INT NOT NULL DEFAULT 0,
    won INT NOT NULL DEFAULT 0,
    lost INT NOT NULL DEFAULT 0,
    tied INT NOT NULL DEFAULT 0,
    no_result INT NOT NULL DEFAULT 0,
    points INT NOT NULL DEFAULT 0,
    runs_for INT NOT NULL DEFAULT 0,
    balls_faced INT NOT NULL DEFAULT 0,
    runs_against INT NOT NULL DEFAULT 0,
    balls_bowled INT NOT NULL DEFAULT 0,
    net_run_rate DOUBLE NOT NULL DEFAULT 0.0,
    qualified BOOLEAN NOT NULL DEFAULT FALSE,
    position INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_points_table_team UNIQUE (tournament_id, team_id),
    CONSTRAINT fk_points_tournament FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE,
    CONSTRAINT fk_points_team FOREIGN KEY (team_id) REFERENCES teams(id),
    INDEX idx_points_ranking (tournament_id, group_name, points DESC, net_run_rate DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS player_match_statistics (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    match_id BIGINT NOT NULL,
    tournament_id BIGINT NOT NULL,
    team_id BIGINT NOT NULL,
    player_id BIGINT NOT NULL,
    innings_number INT NOT NULL,
    runs_scored INT NOT NULL DEFAULT 0,
    balls_faced INT NOT NULL DEFAULT 0,
    fours INT NOT NULL DEFAULT 0,
    sixes INT NOT NULL DEFAULT 0,
    is_out BOOLEAN NOT NULL DEFAULT FALSE,
    dismissal_summary VARCHAR(200) NULL,
    batting_position INT NULL,
    overs_bowled_balls INT NOT NULL DEFAULT 0,
    maidens INT NOT NULL DEFAULT 0,
    runs_conceded INT NOT NULL DEFAULT 0,
    wickets_taken INT NOT NULL DEFAULT 0,
    wides_bowled INT NOT NULL DEFAULT 0,
    no_balls_bowled INT NOT NULL DEFAULT 0,
    catches INT NOT NULL DEFAULT 0,
    stumpings INT NOT NULL DEFAULT 0,
    run_outs INT NOT NULL DEFAULT 0,
    fantasy_points DOUBLE NOT NULL DEFAULT 0.0,
    CONSTRAINT uk_pms_match_player_inn UNIQUE (match_id, player_id, innings_number),
    CONSTRAINT fk_pms_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
    CONSTRAINT fk_pms_tournament FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE,
    CONSTRAINT fk_pms_team FOREIGN KEY (team_id) REFERENCES teams(id),
    CONSTRAINT fk_pms_player FOREIGN KEY (player_id) REFERENCES players(id),
    INDEX idx_pms_tournament_player (tournament_id, player_id),
    INDEX idx_pms_player (player_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    title VARCHAR(150) NOT NULL,
    message VARCHAR(500) NOT NULL,
    type VARCHAR(40) NOT NULL,
    reference_type VARCHAR(40) NULL,
    reference_id BIGINT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_notifications_user_read (user_id, is_read, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS score_corrections (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    match_id BIGINT NOT NULL,
    innings_id BIGINT NOT NULL,
    delivery_id BIGINT NULL,
    action_type VARCHAR(30) NOT NULL,
    previous_payload TEXT NULL,
    new_payload TEXT NULL,
    reason VARCHAR(300) NOT NULL,
    corrected_by_user_id BIGINT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sc_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
    CONSTRAINT fk_sc_innings FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE,
    CONSTRAINT fk_sc_delivery FOREIGN KEY (delivery_id) REFERENCES deliveries(id) ON DELETE SET NULL,
    CONSTRAINT fk_sc_user FOREIGN KEY (corrected_by_user_id) REFERENCES users(id),
    INDEX idx_sc_match (match_id, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    actor_user_id BIGINT NULL,
    action VARCHAR(80) NOT NULL,
    entity_type VARCHAR(60) NOT NULL,
    entity_id BIGINT NULL,
    details TEXT NULL,
    ip_address VARCHAR(64) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_audit_actor FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_audit_entity (entity_type, entity_id),
    INDEX idx_audit_created (created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tournament_awards (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tournament_id BIGINT NOT NULL,
    award_type VARCHAR(40) NOT NULL,
    team_id BIGINT NULL,
    player_id BIGINT NULL,
    stat_value VARCHAR(80) NULL,
    notes VARCHAR(255) NULL,
    awarded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ta_tournament FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE,
    CONSTRAINT fk_ta_team FOREIGN KEY (team_id) REFERENCES teams(id),
    CONSTRAINT fk_ta_player FOREIGN KEY (player_id) REFERENCES players(id),
    INDEX idx_ta_tournament (tournament_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO roles (name, description) VALUES
    ('ROLE_ADMIN', 'System administrator'),
    ('ROLE_ORGANIZER', 'Tournament organizer'),
    ('ROLE_TEAM_MANAGER', 'Team manager'),
    ('ROLE_SCORER', 'Official match scorer'),
    ('ROLE_VIEWER', 'Tournament viewer');

