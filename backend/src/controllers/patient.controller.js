const prisma = require('../lib/prisma');


async function getPatientOverview(req, res) {
  try {
    const patientId = req.user.id;
    const now = new Date();
    const startOfToday = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    );

    const sixMonthsAgo = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1)
    );

    const [
      upcomingCount,
      completedCount,
      totalAppointments,
      nextAppointment,
      symptoms,
      doctorCount,
      hospitalCount,
      statusGroups,
      appointmentsForTrend,
      appointmentsForDoctors,
    ] = await Promise.all([
      prisma.appointment.count({
        where: {
          patientId,
          status: { in: ['pending', 'confirmed'] },
          dateTime: { gte: startOfToday },
        },
      }),
      prisma.appointment.count({ where: { patientId, status: 'completed' } }),
      prisma.appointment.count({ where: { patientId } }),

      prisma.appointment.findFirst({
        where: {
          patientId,
          status: { in: ['pending', 'confirmed'] },
          dateTime: { gte: startOfToday },
        },
        orderBy: { dateTime: 'asc' },
        select: {
          id: true,
          dateTime: true,
          status: true,
          doctor: {
            select: {
              id: true,
              user: { select: { name: true } },
              specialty: { select: { name: true } },
            },
          },
          hospital: { select: { id: true, name: true, city: true } },
        },
      }),

      prisma.symptom.findMany({
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),

      prisma.doctor.count(),
      prisma.hospital.count(),

      prisma.appointment.groupBy({
        by: ['status'],
        where: { patientId },
        _count: { _all: true },
      }),

      prisma.appointment.findMany({
        where: { patientId, dateTime: { gte: sixMonthsAgo } },
        select: { dateTime: true },
      }),

      prisma.appointment.findMany({
        where: { patientId, status: 'completed' },
        select: {
          doctor: {
            select: {
              id: true,
              user: { select: { name: true } },
              specialty: { select: { name: true } },
            },
          },
        },
      }),
    ]);

    const monthBuckets = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      monthBuckets.push({
        key: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`,
        label: d.toLocaleString('en', { month: 'short', timeZone: 'UTC' }),
        value: 0,
      });
    }
    for (const a of appointmentsForTrend) {
      const dt = new Date(a.dateTime);
      const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
      const bucket = monthBuckets.find((b) => b.key === key);
      if (bucket) bucket.value += 1;
    }

    const statusMap = Object.fromEntries(statusGroups.map((g) => [g.status, g._count._all]));
    const statusBreakdown = [
      { status: 'pending', value: statusMap.pending ?? 0 },
      { status: 'confirmed', value: statusMap.confirmed ?? 0 },
      { status: 'completed', value: statusMap.completed ?? 0 },
      { status: 'cancelled', value: statusMap.cancelled ?? 0 },
    ];

    const doctorCounts = new Map();
    for (const a of appointmentsForDoctors) {
      const d = a.doctor;
      if (!d) continue;
      if (!doctorCounts.has(d.id)) {
        doctorCounts.set(d.id, {
          name: d.user?.name || `Doctor #${d.id}`,
          specialty: d.specialty?.name || null,
          count: 0,
        });
      }
      doctorCounts.get(d.id).count += 1;
    }
    const doctorsSeen = [...doctorCounts.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return res.status(200).json({
      counts: {
        upcoming: upcomingCount,
        completed: completedCount,
        total: totalAppointments,
        doctors: doctorCount,
        hospitals: hospitalCount,
      },
      nextAppointment,
      symptoms,
      charts: {
        appointmentsPerMonth: monthBuckets.map(({ key, ...rest }) => rest),
        statusBreakdown,
        doctorsSeen,
      },
    });
  } catch (err) {
    console.error('getPatientOverview error:', err);
    return res.status(500).json({ error: 'Something went wrong.' });
  }
}

module.exports = { getPatientOverview };