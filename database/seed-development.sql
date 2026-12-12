-- DEVELOPMENT ONLY SEED DATA
-- Do NOT execute in production. Provides sample accounts for local manual testing only.
-- Password for all sample users below (BCrypt hash of "CricMate@123"):
-- $2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy

USE cricmate;

INSERT IGNORE INTO users (full_name, email, password_hash, phone, active, email_verified) VALUES
    ('CricMate Admin', 'admin@cricmate.local', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+919800000001', TRUE, TRUE),
    ('Tournament Organizer', 'organizer@cricmate.local', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+919800000002', TRUE, TRUE),
    ('Team Manager', 'manager@cricmate.local', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+919800000003', TRUE, TRUE),
    ('Official Scorer', 'scorer@cricmate.local', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+919800000004', TRUE, TRUE),
    ('Cricket Viewer', 'viewer@cricmate.local', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+919800000005', TRUE, TRUE);

INSERT IGNORE INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u JOIN roles r ON r.name = 'ROLE_ADMIN' WHERE u.email = 'admin@cricmate.local';

INSERT IGNORE INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u JOIN roles r ON r.name = 'ROLE_ORGANIZER' WHERE u.email = 'organizer@cricmate.local';

INSERT IGNORE INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u JOIN roles r ON r.name = 'ROLE_TEAM_MANAGER' WHERE u.email = 'manager@cricmate.local';

INSERT IGNORE INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u JOIN roles r ON r.name = 'ROLE_SCORER' WHERE u.email = 'scorer@cricmate.local';

INSERT IGNORE INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u JOIN roles r ON r.name = 'ROLE_VIEWER' WHERE u.email = 'viewer@cricmate.local';

