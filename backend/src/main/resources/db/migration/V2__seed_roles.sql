-- Seed system roles (V2)
INSERT INTO roles (name, description) VALUES
    ('ROLE_ADMIN', 'System administrator with full user, team, tournament, and match oversight'),
    ('ROLE_ORGANIZER', 'Tournament organizer able to create tournaments, approve teams, generate fixtures, and manage schedules'),
    ('ROLE_TEAM_MANAGER', 'Team manager able to create teams, manage squads, and submit tournament registrations'),
    ('ROLE_SCORER', 'Official match scorer able to set Playing XI, record ball-by-ball scores, and submit audited corrections'),
    ('ROLE_VIEWER', 'Spectator able to view tournaments, fixtures, live scorecards, points tables, and statistics');

