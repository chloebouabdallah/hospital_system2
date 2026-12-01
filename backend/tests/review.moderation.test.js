const { describe, test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

let reviews = [];
let users = [];
const fake = {
  doctorReview: {
    findUnique: async ({ where }) => reviews.find((r) => r.id === where.id) || null,
    update: async ({ where, data }) => {
      const r = reviews.find((x) => x.id === where.id);
      Object.assign(r, data);
      return { ...r };
    },
    findMany: async () => reviews.map((r) => ({
      ...r,
      patient: { id: 1, name: 'kevin rahme' },
      doctor: { id: 2, user: { name: 'Dr. Layla Fares' }, specialty: { name: 'Neurologist' } },
    })),
  },
  user: {
    findMany: async ({ where }) => users.filter((u) => where.id.in.includes(u.id)),
  },
};
require.cache[path.resolve(__dirname, '../src/lib/prisma.js')] = {
  id: 'prisma', filename: 'prisma', loaded: true, exports: fake,
};
const { moderateReview, getAllReviews } = require('../src/controllers/review.controller');

function call(fn, req) {
  const res = { code: 0, body: null };
  res.status = (c) => { res.code = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return fn(req, res).then(() => res);
}
const admin = { id: 99, role: 'admin' };

beforeEach(() => {
  reviews = [{ id: 1, rating: 1, comment: 'waited 2 hours', status: 'visible',
    hiddenReason: null, hiddenById: null, hiddenAt: null, createdAt: new Date() }];
  users = [{ id: 99, name: 'Admin User' }];
});

describe('hiding reviews needs a reason', () => {
  test('hiding without a reason is refused', async () => {
    const res = await call(moderateReview, { params: { id: '1' }, body: { hidden: true }, user: admin });
    assert.equal(res.code, 400);
    assert.equal(reviews[0].status, 'visible');
  });

  test('a reason that is not on the list is refused', async () => {
    const res = await call(moderateReview, {
      params: { id: '1' }, body: { hidden: true, reason: 'negative' }, user: admin,
    });
    assert.equal(res.code, 400);
    assert.equal(reviews[0].status, 'visible');
  });

  test('a valid reason hides it and records who and when', async () => {
    const res = await call(moderateReview, {
      params: { id: '1' }, body: { hidden: true, reason: 'offensive' }, user: admin,
    });
    assert.equal(res.code, 200);
    assert.equal(reviews[0].status, 'hidden');
    assert.equal(reviews[0].hiddenReason, 'offensive');
    assert.equal(reviews[0].hiddenById, 99);
    assert.ok(reviews[0].hiddenAt instanceof Date);
  });

  test('unhiding clears the reason', async () => {
    await call(moderateReview, { params: { id: '1' }, body: { hidden: true, reason: 'spam' }, user: admin });
    const res = await call(moderateReview, { params: { id: '1' }, body: { hidden: false }, user: admin });
    assert.equal(res.code, 200);
    assert.equal(reviews[0].status, 'visible');
    assert.equal(reviews[0].hiddenReason, null);
    assert.equal(reviews[0].hiddenById, null);
  });

  test('the admin list shows the reason label and the admin name', async () => {
    await call(moderateReview, { params: { id: '1' }, body: { hidden: true, reason: 'off_topic' }, user: admin });
    const res = await call(getAllReviews, {});
    assert.equal(res.body.reviews[0].hiddenReasonLabel, 'Not about the visit');
    assert.equal(res.body.reviews[0].hiddenBy, 'Admin User');
  });
});