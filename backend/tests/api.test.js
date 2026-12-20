const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const db = require('../config/db');
const app = require('../app');
const crypto = require('node:crypto');
const { User, Team, Player, Match, AuditLog, PasswordResetToken } = require('../models');

function makeChain(result) {
  const chain = {
    populate() {
      return chain;
    },
    sort() {
      return chain;
    },
    limit() {
      return chain;
    },
    select() {
      return chain;
    },
    lean() {
      return Promise.resolve(result);
    },
    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject);
    },
  };
  return chain;
}

describe('CricMate Express + Mongoose API Integration Tests', () => {
  const originals = {};
  let store;

  beforeEach(() => {
    store = {
      users: [],
      teams: [],
      players: [],
      auditLogs: [],
      resetTokens: [],
    };

    originals.isDatabaseConnected = db.isDatabaseConnected;
    db.isDatabaseConnected = () => true;

    originals.UserFind = User.find;
    originals.UserFindOne = User.findOne;
    originals.UserFindById = User.findById;
    originals.UserCreate = User.create;
    originals.TeamFindOne = Team.findOne;
    originals.TeamFindById = Team.findById;
    originals.TeamCreate = Team.create;
    originals.TeamUpdateOne = Team.updateOne;
    originals.PlayerFindOne = Player.findOne;
    originals.PlayerFind = Player.find;
    originals.PlayerCreate = Player.create;
    originals.MatchFind = Match.find;
    originals.AuditCreate = AuditLog.create;
    originals.ResetUpdateMany = PasswordResetToken.updateMany;
    originals.ResetCreate = PasswordResetToken.create;
    originals.ResetFindOne = PasswordResetToken.findOne;
    originals.ResetFindOneAndUpdate = PasswordResetToken.findOneAndUpdate;

    PasswordResetToken.updateMany = async (filter, update) => {
      store.resetTokens.forEach((rt) => {
        if (String(rt.userId) === String(filter.userId) && rt.used === filter.used && update.$set) {
          Object.assign(rt, update.$set);
        }
      });
      return { modifiedCount: 1 };
    };
    PasswordResetToken.create = async (data) => {
      const doc = {
        _id: new mongoose.Types.ObjectId(),
        ...data,
        save: async () => doc,
      };
      store.resetTokens.push(doc);
      return doc;
    };
    PasswordResetToken.findOne = (q) => {
      const hit = store.resetTokens.find((rt) => rt.tokenHash === q.tokenHash) || null;
      return makeChain(hit);
    };
    PasswordResetToken.findOneAndUpdate = async (filter, update) => {
      const now = filter.expiresAt?.$gt || new Date();
      const hit = store.resetTokens.find(
        (rt) => rt.tokenHash === filter.tokenHash && rt.used === filter.used && new Date(rt.expiresAt) > now
      );
      if (!hit) return null;
      if (update.$set) Object.assign(hit, update.$set);
      return hit;
    };

    User.find = (q) => {
      const rows = store.users.filter((u) => u.email === String(q.email || '').toLowerCase());
      return makeChain(rows);
    };
    User.findOne = (q) => {
      const hit = store.users.find((u) => u.email === String(q.email || '').toLowerCase()) || null;
      return makeChain(hit);
    };
    User.findById = (id) => {
      const hit = store.users.find((u) => u._id.toString() === String(id)) || null;
      return makeChain(hit);
    };
    User.create = async (data) => {
      const doc = {
        _id: new mongoose.Types.ObjectId(),
        ...data,
        createdAt: new Date(),
      };
      store.users.push(doc);
      return doc;
    };

    Team.findOne = (q) => {
      let hit = null;
      if (q._id) {
        hit = store.teams.find((t) => t._id.toString() === String(q._id) && t.active) || null;
      } else if (q.name instanceof RegExp) {
        hit = store.teams.find((t) => q.name.test(t.name)) || null;
      } else if (q.name && q.name.$regex) {
        hit = store.teams.find((t) => q.name.$regex.test(t.name)) || null;
      }
      return makeChain(hit);
    };
    Team.findById = (id) => {
      const hit = store.teams.find((t) => t._id.toString() === String(id)) || null;
      return makeChain(hit);
    };
    Team.create = async (data) => {
      const doc = {
        _id: new mongoose.Types.ObjectId(),
        ...data,
        createdAt: new Date(),
      };
      store.teams.push(doc);
      return doc;
    };
    Team.updateOne = async (filter, update) => {
      const t = store.teams.find((x) => x._id.toString() === String(filter._id));
      if (t && update.$addToSet?.players) {
        t.players.push(update.$addToSet.players);
      }
      return { modifiedCount: t ? 1 : 0 };
    };

    Player.findOne = (q) => {
      const hit =
        store.players.find(
          (p) =>
            String(p.currentTeam) === String(q.currentTeam) &&
            p.jerseyNumber === q.jerseyNumber &&
            p.active
        ) || null;
      return makeChain(hit);
    };
    Player.find = (q) => {
      const rows = store.players.filter(
        (p) => String(p.currentTeam) === String(q.currentTeam) && p.active
      );
      return makeChain(rows);
    };
    Player.create = async (data) => {
      const doc = {
        _id: new mongoose.Types.ObjectId(),
        ...data,
        createdAt: new Date(),
      };
      store.players.push(doc);
      return doc;
    };

    AuditLog.create = async (data) => {
      const doc = { _id: new mongoose.Types.ObjectId(), ...data };
      store.auditLogs.push(doc);
      return doc;
    };

    Match.find = () => makeChain([]);
  });

  afterEach(() => {
    db.isDatabaseConnected = originals.isDatabaseConnected;
    User.find = originals.UserFind;
    User.findOne = originals.UserFindOne;
    User.findById = originals.UserFindById;
    User.create = originals.UserCreate;
    Team.findOne = originals.TeamFindOne;
    Team.findById = originals.TeamFindById;
    Team.create = originals.TeamCreate;
    Team.updateOne = originals.TeamUpdateOne;
    Player.findOne = originals.PlayerFindOne;
    Player.find = originals.PlayerFind;
    Player.create = originals.PlayerCreate;
    Match.find = originals.MatchFind;
    AuditLog.create = originals.AuditCreate;
    PasswordResetToken.updateMany = originals.ResetUpdateMany;
    PasswordResetToken.create = originals.ResetCreate;
    PasswordResetToken.findOne = originals.ResetFindOne;
    PasswordResetToken.findOneAndUpdate = originals.ResetFindOneAndUpdate;
  });

  it('GET /api/health returns connected status when MongoDB is up and helmet headers', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, {
      success: true,
      message: 'CricMate API is running',
      status: 'UP',
      application: 'CricMate',
      database: 'connected',
    });
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['x-frame-options'], 'SAMEORIGIN');
  });

  it('GET /api/health reports disconnected when MongoDB is not connected', async () => {
    db.isDatabaseConnected = () => false;
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.database, 'disconnected');
  });

  it('registers user with BCrypt password, omits hash, sets HttpOnly cookie, and blocks duplicates', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      fullName: 'Manager One',
      email: 'mgr@cricmate.test',
      password: 'Password@123',
      role: 'ROLE_TEAM_MANAGER',
    });

    assert.equal(reg.status, 201);
    assert.equal(reg.body.success, true);
    assert.equal(reg.body.data.user.email, 'mgr@cricmate.test');
    assert.equal(reg.body.data.user.passwordHash, undefined);
    assert.ok(reg.headers['set-cookie']?.some((c) => c.startsWith('cricmate_token=') && c.includes('HttpOnly')));
    assert.equal(bcrypt.compareSync('Password@123', store.users[0].passwordHash), true);

    const dup = await request(app).post('/api/auth/register').send({
      fullName: 'Manager Dup',
      email: 'mgr@cricmate.test',
      password: 'Password@123',
      role: 'ROLE_TEAM_MANAGER',
    });
    assert.equal(dup.status, 409);
  });

  it('logs in, authenticates /api/auth/me with cookie, and enforces RBAC', async () => {
    const passwordHash = await bcrypt.hash('Secret@123', 10);
    store.users.push({
      _id: new mongoose.Types.ObjectId(),
      fullName: 'Viewer User',
      email: 'viewer@cricmate.test',
      passwordHash,
      roles: ['ROLE_VIEWER'],
      active: true,
    });

    const unauth = await request(app).get('/api/auth/me');
    assert.equal(unauth.status, 401);

    const agent = request.agent(app);
    const loginRes = await agent.post('/api/auth/login').send({
      email: 'viewer@cricmate.test',
      password: 'Secret@123',
    });
    assert.equal(loginRes.status, 200);
    assert.ok(loginRes.body.data.token);

    const meRes = await agent.get('/api/auth/me');
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.email, 'viewer@cricmate.test');

    const forbiddenRes = await agent.post('/api/teams').send({
      name: 'Blocked Team',
      shortName: 'BLK',
      city: 'Delhi',
    });
    assert.equal(forbiddenRes.status, 403);
  });

  it('creates team and adds players using MongoDB ObjectIds', async () => {
    const agent = request.agent(app);
    const reg = await agent.post('/api/auth/register').send({
      fullName: 'Coach Kumar',
      email: 'coach@cricmate.test',
      password: 'Password@123',
      role: 'ROLE_TEAM_MANAGER',
    });
    assert.equal(reg.status, 201);

    const teamRes = await agent.post('/api/teams').send({
      name: 'Mumbai Royals',
      shortName: 'MR',
      city: 'Mumbai',
      homeGround: 'Oval Ground',
    });
    assert.equal(teamRes.status, 201);
    const teamId = teamRes.body.data.id;
    assert.ok(mongoose.Types.ObjectId.isValid(teamId));

    const pRes = await agent.post(`/api/teams/${teamId}/players`).send({
      fullName: 'Rohit Verma',
      jerseyNumber: 45,
      playerRole: 'BATSMAN',
      battingStyle: 'RIGHT_HANDED',
      bowlingStyle: 'NONE',
      wicketkeeper: false,
    });
    assert.equal(pRes.status, 201);
    assert.equal(pRes.body.data.fullName, 'Rohit Verma');

    const listRes = await agent.get(`/api/teams/${teamId}/players`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.length, 1);
    assert.equal(listRes.body.data[0].jerseyNumber, 45);
  });

  it('maps MongoDB server selection error to HTTP 503 DATABASE_UNAVAILABLE', async () => {
    User.findOne = () => {
      const err = new Error('Server selection timed out');
      err.name = 'MongooseServerSelectionError';
      throw err;
    };

    const res = await request(app).post('/api/auth/login').send({
      email: 'anyone@cricmate.test',
      password: 'Password@123',
    });
    assert.equal(res.status, 503);
    assert.equal(res.body.code, 'DATABASE_UNAVAILABLE');
  });

  it('completes forgot-password, token validation, reset-password, session invalidation, and blocks reuse/expired tokens', async () => {
    const oldHash = await bcrypt.hash('OldPass@123', 10);
    const uid = new mongoose.Types.ObjectId();
    const userDoc = {
      _id: uid,
      fullName: 'Reset User',
      email: 'reset@cricmate.test',
      passwordHash: oldHash,
      roles: ['ROLE_PLAYER'],
      tokenVersion: 0,
      active: true,
      save: async () => userDoc,
    };
    store.users.push(userDoc);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'reset@cricmate.test',
      password: 'OldPass@123',
    });
    assert.equal(loginRes.status, 200);
    const oldToken = loginRes.body.data.token;

    // Unregistered email returns generic 200 (no enumeration)
    const unknownFp = await request(app).post('/api/auth/forgot-password').send({ email: 'missing@cricmate.test' });
    assert.equal(unknownFp.status, 200);

    // Registered email creates hashed token in PasswordResetToken
    const fp = await request(app).post('/api/auth/forgot-password').send({ email: 'reset@cricmate.test' });
    assert.equal(fp.status, 200);
    assert.equal(store.resetTokens.length, 1);

    // Known raw token for HTTP reset flow
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    store.resetTokens.push({
      _id: new mongoose.Types.ObjectId(),
      userId: uid,
      tokenHash,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      used: false,
      save: async function save() { return this; },
    });

    const valOk = await request(app).get(`/api/auth/reset-password/validate?token=${rawToken}`);
    assert.equal(valOk.status, 200);

    const valBad = await request(app).get('/api/auth/reset-password/validate?token=invalid_token');
    assert.equal(valBad.status, 400);

    const mismatchRes = await request(app).post('/api/auth/reset-password').send({
      token: rawToken,
      newPassword: 'NewPass@456',
      confirmPassword: 'Different@456',
    });
    assert.equal(mismatchRes.status, 400);

    const resetRes = await request(app).post('/api/auth/reset-password').send({
      token: rawToken,
      newPassword: 'NewPass@456',
      confirmPassword: 'NewPass@456',
    });
    assert.equal(resetRes.status, 200);
    assert.equal(userDoc.tokenVersion, 1);

    // Old JWT is invalidated
    const oldMe = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${oldToken}`);
    assert.equal(oldMe.status, 401);

    // Old password fails, new password succeeds
    const oldLogin = await request(app).post('/api/auth/login').send({ email: 'reset@cricmate.test', password: 'OldPass@123' });
    assert.equal(oldLogin.status, 401);
    const newLogin = await request(app).post('/api/auth/login').send({ email: 'reset@cricmate.test', password: 'NewPass@456' });
    assert.equal(newLogin.status, 200);

    // Reuse rejected
    const reuse = await request(app).post('/api/auth/reset-password').send({ token: rawToken, newPassword: 'Another@789' });
    assert.equal(reuse.status, 400);

    // Expired token rejected
    const expToken = crypto.randomBytes(32).toString('hex');
    store.resetTokens.push({
      _id: new mongoose.Types.ObjectId(),
      userId: uid,
      tokenHash: crypto.createHash('sha256').update(expToken).digest('hex'),
      expiresAt: new Date(Date.now() - 60000),
      used: false,
      save: async function save() { return this; },
    });
    const expRes = await request(app).post('/api/auth/reset-password').send({ token: expToken, newPassword: 'Another@789' });
    assert.equal(expRes.status, 400);
  });

  it('supports common forgot-password & reset-password for both Admin and Player accounts without changing roles', async () => {
    const oldAdminHash = await bcrypt.hash('AdminOld@123', 10);
    const oldPlayerHash = await bcrypt.hash('PlayerOld@123', 10);
    const adminId = new mongoose.Types.ObjectId();
    const playerId = new mongoose.Types.ObjectId();

    const adminDoc = {
      _id: adminId,
      fullName: 'Common Admin',
      email: 'admin_reset@cricmate.test',
      passwordHash: oldAdminHash,
      roles: ['ROLE_ADMIN'],
      tokenVersion: 0,
      active: true,
      save: async () => adminDoc,
    };
    const playerDoc = {
      _id: playerId,
      fullName: 'Common Player',
      email: 'player_reset@cricmate.test',
      passwordHash: oldPlayerHash,
      roles: ['ROLE_PLAYER'],
      tokenVersion: 0,
      active: true,
      save: async () => playerDoc,
    };
    store.users.push(adminDoc, playerDoc);

    // 1. Admin forgot + reset
    const fpAdmin = await request(app).post('/api/auth/forgot-password').send({ email: 'admin_reset@cricmate.test' });
    assert.equal(fpAdmin.status, 200);
    const adminRaw = crypto.randomBytes(32).toString('hex');
    store.resetTokens.push({
      _id: new mongoose.Types.ObjectId(),
      userId: adminId,
      tokenHash: crypto.createHash('sha256').update(adminRaw).digest('hex'),
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      used: false,
      save: async function save() { return this; },
    });
    const resetAdmin = await request(app).post('/api/auth/reset-password').send({ token: adminRaw, newPassword: 'AdminNew@456' });
    assert.equal(resetAdmin.status, 200);
    const loginAdmin = await request(app).post('/api/auth/login').send({ email: 'admin_reset@cricmate.test', password: 'AdminNew@456' });
    assert.equal(loginAdmin.status, 200);
    assert.deepEqual(loginAdmin.body.data.user.roles, ['ROLE_ADMIN']);

    // 2. Player forgot + reset
    const fpPlayer = await request(app).post('/api/auth/forgot-password').send({ email: 'player_reset@cricmate.test' });
    assert.equal(fpPlayer.status, 200);
    const playerRaw = crypto.randomBytes(32).toString('hex');
    store.resetTokens.push({
      _id: new mongoose.Types.ObjectId(),
      userId: playerId,
      tokenHash: crypto.createHash('sha256').update(playerRaw).digest('hex'),
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      used: false,
      save: async function save() { return this; },
    });
    const resetPlayer = await request(app).post('/api/auth/reset-password').send({ token: playerRaw, newPassword: 'PlayerNew@456' });
    assert.equal(resetPlayer.status, 200);
    const loginPlayer = await request(app).post('/api/auth/login').send({ email: 'player_reset@cricmate.test', password: 'PlayerNew@456' });
    assert.equal(loginPlayer.status, 200);
    assert.deepEqual(loginPlayer.body.data.user.roles, ['ROLE_PLAYER']);

    // No duplicate users created
    assert.equal(store.users.length, 2);
  });

  it('allows https://cricmate-0tdp.onrender.com with credentials and blocks unlisted origins', async () => {
    const allowed = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'https://cricmate-0tdp.onrender.com')
      .set('Access-Control-Request-Method', 'POST');
    assert.equal(allowed.status, 204);
    assert.equal(allowed.headers['access-control-allow-origin'], 'https://cricmate-0tdp.onrender.com');
    assert.equal(allowed.headers['access-control-allow-credentials'], 'true');

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://unauthorized-site.example.com');
    assert.equal(blocked.status, 500);
    assert.match(blocked.body.message || '', /CORS blocked origin/);
  });
});
