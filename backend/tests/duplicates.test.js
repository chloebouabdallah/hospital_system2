// Duplicate protection for admin-managed records. Uses a tiny in-memory stand-in for Prisma,
// so no database is needed.
const { describe, test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

// ---- in-memory fake of the few Prisma calls the controllers use ----
const lower = (v) => String(v).toLowerCase();
function matches(row, where = {}) {
  return Object.entries(where).every(([k, cond]) => {
    if (k === 'NOT') return !matches(row, cond);
    if (cond && typeof cond === 'object' && 'equals' in cond) {
      return cond.mode === 'insensitive' ? lower(row[k]) === lower(cond.equals) : row[k] === cond.equals;
    }
    return row[k] === cond;
  });
}
function table() {
  let rows = [];
  let nextId = 1;
  return {
    reset(seed = []) { nextId = 1; rows = seed.map((r) => ({ ...r, id: nextId++ })); },
    findFirst: async ({ where }) => rows.find((r) => matches(r, where)) || null,
    findMany: async ({ where } = {}) => rows.filter((r) => matches(r, where)),
    findUnique: async ({ where }) => rows.find((r) => matches(r, where)) || null,
    count: async () => 0,
    create: async ({ data }) => { const r = { ...data, id: nextId++ }; rows.push(r); return r; },
    update: async ({ where, data }) => { const r = rows.find((x) => x.id === where.id); Object.assign(r, data); return r; },
  };
}
const fake = {
  hospital: table(), specialty: table(), condition: table(), symptom: table(),
  appointment: table(), doctor: table(),
};
require.cache[path.resolve(__dirname, '../src/lib/prisma.js')] = {
  id: 'prisma', filename: 'prisma', loaded: true, exports: fake,
};

const hospitals = require('../src/controllers/hospital.controller');
const specialties = require('../src/controllers/specialty.controller');
const conditions = require('../src/controllers/condition.controller');
const symptoms = require('../src/controllers/symptom.controller');

async function call(handler, { body = {}, params = {} } = {}) {
  const res = { statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  await handler({ body, params, query: {}, user: { id: 1, role: 'admin' } }, res);
  return res;
}

describe('hospitals', () => {
  beforeEach(() => fake.hospital.reset([
    { name: 'American University of Beirut Medical Center', city: 'Beirut', latitude: 33.9, longitude: 35.482 },
  ]));
  const body = (o) => ({ name: 'X', city: 'Tripoli', latitude: 34.43, longitude: 35.84, ...o });

  test('same name + city with different case/spacing is rejected', async () => {
    const r = await call(hospitals.createHospital, {
      body: body({ name: '  american university of beirut   medical center ', city: 'BEIRUT', latitude: 33.95, longitude: 35.5 }),
    });
    assert.equal(r.statusCode, 409);
  });

  test('a typo duplicate at the same coordinates is rejected', async () => {
    const r = await call(hospitals.createHospital, {
      body: body({ name: 'American univerity of beirout medical center', city: 'beirout', latitude: 33.9, longitude: 35.482 }),
    });
    assert.equal(r.statusCode, 409);
    assert.match(r.body.error, /already registered at this location/);
  });

  test('a genuinely new hospital is created, with tidied name', async () => {
    const r = await call(hospitals.createHospital, { body: body({ name: 'Haykal   Hospital' }) });
    assert.equal(r.statusCode, 201);
    assert.equal(r.body.hospital.name, 'Haykal Hospital');
  });

  test('editing a hospital without changing it is not flagged as its own duplicate', async () => {
    const r = await call(hospitals.updateHospital, { params: { id: '1' }, body: { phone: '01 350 000' } });
    assert.equal(r.statusCode, 200);
  });

  test('renaming a hospital onto another one is rejected', async () => {
    await call(hospitals.createHospital, { body: body({ name: 'Haykal Hospital' }) });
    const r = await call(hospitals.updateHospital, { params: { id: '2' }, body: { name: 'american university of beirut medical center', city: 'beirut' } });
    assert.equal(r.statusCode, 409);
  });
});

describe('specialties, conditions, symptoms', () => {
  beforeEach(() => {
    fake.specialty.reset([{ name: 'Cardiologist' }, { name: 'Neurologist' }]);
    fake.condition.reset([{ name: 'Migraine' }, { name: 'Angina' }]);
    fake.symptom.reset([{ name: 'Headache' }, { name: 'Cough' }]);
  });

  for (const [label, ctrl, create, update, existing, other] of [
    ['specialty', specialties, 'createSpecialty', 'updateSpecialty', 'Cardiologist', 'Neurologist'],
    ['condition', conditions, 'createCondition', 'updateCondition', 'Migraine', 'Angina'],
    ['symptom', symptoms, 'createSymptom', 'updateSymptom', 'Headache', 'Cough'],
  ]) {
    test(`${label}: create rejects a different-case duplicate`, async () => {
      const r = await call(ctrl[create], { body: { name: `  ${existing.toLowerCase()} ` } });
      assert.equal(r.statusCode, 409, JSON.stringify(r.body));
      assert.match(r.body.error, new RegExp(existing));
    });

    test(`${label}: rename onto another record is rejected, keeping own name is fine`, async () => {
      const clash = await call(ctrl[update], { params: { id: '1' }, body: { name: other.toUpperCase() } });
      assert.equal(clash.statusCode, 409);
      const same = await call(ctrl[update], { params: { id: '1' }, body: { name: existing.toLowerCase() } });
      assert.equal(same.statusCode, 200, JSON.stringify(same.body));
    });

    test(`${label}: a new name is accepted`, async () => {
      const r = await call(ctrl[create], { body: { name: 'Something   New' } });
      assert.equal(r.statusCode, 201, JSON.stringify(r.body));
    });
  }
});