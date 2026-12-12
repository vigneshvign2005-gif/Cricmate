const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const db = require('../config/db');
const app = require('../app');
const { User, Team, Player, Match, AuditLog } = require('../models');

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
    };

    originals.isDatabaseConnected = db.isDatabaseConnected;
    db.isDatabaseConnected = () => true;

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
});
