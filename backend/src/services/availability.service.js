
const prisma = require('../lib/prisma');

const SLOT_MINUTES = 45;
const SLOT_MS = SLOT_MINUTES * 60 * 1000;


function timeHHMM(date) {
  const h = String(date.getUTCHours()).padStart(2, '0');
  const m = String(date.getUTCMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}


function timeOnEpoch(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date('1970-01-01T00:00:00Z');
  d.setUTCHours(h, m, 0, 0);
  return d;
}


function isAlignedToSlot(date) {
  const minutesSinceMidnight = date.getUTCHours() * 60 + date.getUTCMinutes();
  return (
    minutesSinceMidnight % SLOT_MINUTES === 0 &&
    date.getUTCSeconds() === 0 &&
    date.getUTCMilliseconds() === 0
  );
}


function slotFitsInWindow(date, start, end) {
  const slotEnd = new Date(date.getTime() + SLOT_MS);
  const hhmm = timeHHMM(date);
  const hhmmEnd = timeHHMM(slotEnd);
  const startHHMM = timeHHMM(start);
  const endHHMM = timeHHMM(end);
  return hhmm >= startHHMM && hhmmEnd <= endHHMM;
}

function overlaps(a, b) {
  return Math.abs(a.getTime() - b.getTime()) < SLOT_MS;
}


async function findMatchingAvailability({ doctorId, hospitalId, dateTime }) {
  const dow = dateTime.getUTCDay(); // 0..6
  const blocks = await prisma.doctorAvailability.findMany({
    where: { doctorId, hospitalId, dayOfWeek: dow, isAvailable: true },
  });
  for (const b of blocks) {
    if (slotFitsInWindow(dateTime, b.startTime, b.endTime)) return b;
  }
  return null;
}


async function findConflictingAppointment({ doctorId, dateTime, excludeAppointmentId }) {
  const windowStart = new Date(dateTime.getTime() - SLOT_MS + 1);
  const windowEnd = new Date(dateTime.getTime() + SLOT_MS - 1);
  const where = {
    doctorId,
    status: { in: ['pending', 'confirmed'] },
    dateTime: { gte: windowStart, lte: windowEnd },
  };
  if (excludeAppointmentId) where.id = { not: excludeAppointmentId };
  return prisma.appointment.findFirst({ where });
}

async function listSlots({ doctorId, hospitalId, date }) {
  const dow = date.getUTCDay();
  const blocks = await prisma.doctorAvailability.findMany({
    where: { doctorId, hospitalId, dayOfWeek: dow, isAvailable: true },
    orderBy: { startTime: 'asc' },
  });
  if (blocks.length === 0) return [];

  const dayStart = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  const taken = await prisma.appointment.findMany({
    where: {
      doctorId,
      status: { in: ['pending', 'confirmed'] },
      dateTime: { gte: dayStart, lt: dayEnd },
    },
    select: { dateTime: true },
  });

  const now = Date.now();
  const slots = [];

  for (const b of blocks) {
    const startMins = b.startTime.getUTCHours() * 60 + b.startTime.getUTCMinutes();
    const endMins = b.endTime.getUTCHours() * 60 + b.endTime.getUTCMinutes();

    const firstAligned = Math.ceil(startMins / SLOT_MINUTES) * SLOT_MINUTES;

    for (let t = firstAligned; t + SLOT_MINUTES <= endMins; t += SLOT_MINUTES) {
      const slot = new Date(dayStart);
      slot.setUTCHours(0, t, 0, 0);

      if (slot.getTime() <= now) continue;

      const clash = taken.some((a) => overlaps(a.dateTime, slot));
      if (!clash) slots.push(slot.toISOString());
    }
  }

  return [...new Set(slots)].sort();
}

module.exports = {
  SLOT_MINUTES,
  isAlignedToSlot,
  slotFitsInWindow,
  overlaps,
  findMatchingAvailability,
  findConflictingAppointment,
  listSlots,
};