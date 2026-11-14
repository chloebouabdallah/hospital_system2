const prisma = require('../lib/prisma');
const { cleanName, findByNameInsensitive } = require('../utils/uniqueName');

const DUPLICATE = (name) => `A specialty named "${name}" already exists.`;

// ---- POST /specialties (admin only) ----
async function createSpecialty(req, res) {
  try {
    const { description } = req.body;
    const name = cleanName(req.body.name);

    if (!name) {
      return res.status(400).json({ error: 'name is required.' });
    }
    if (name.length > 100) {
      return res.status(400).json({ error: 'name must be 100 characters or fewer.' });
    }

    const existing = await findByNameInsensitive(prisma.specialty, name);
    if (existing) {
      return res.status(409).json({ error: DUPLICATE(existing.name) });
    }

    const specialty = await prisma.specialty.create({
      data: { name, description: description ?? null },
    });

    return res.status(201).json({ specialty });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'A specialty with this name already exists.' });
    }
    console.error('createSpecialty error:', err);
    return res.status(500).json({ error: 'Something went wrong.' });
  }
}

// ---- GET /specialties (public) ----
async function getAllSpecialties(req, res) {
  try {
    const specialties = await prisma.specialty.findMany({
      select: { id: true, name: true, description: true },
      orderBy: { name: 'asc' },
    });
    return res.status(200).json({ specialties });
  } catch (err) {
    console.error('getAllSpecialties error:', err);
    return res.status(500).json({ error: 'Something went wrong.' });
  }
}

// ---- GET /specialties/:id (public) ----
async function getSpecialtyById(req, res) {
  try {
    const id = parseInt(req.params.id, 10);
    const specialty = await prisma.specialty.findUnique({
      where: { id },
      select: { id: true, name: true, description: true },
    });
    if (!specialty) {
      return res.status(404).json({ error: 'Specialty not found.' });
    }
    return res.status(200).json({ specialty });
  } catch (err) {
    console.error('getSpecialtyById error:', err);
    return res.status(500).json({ error: 'Something went wrong.' });
  }
}

// ---- PATCH /specialties/:id (admin only) ----
async function updateSpecialty(req, res) {
  try {
    const id = parseInt(req.params.id, 10);
    const { name, description } = req.body;

    const existing = await prisma.specialty.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Specialty not found.' });
    }

    const data = {};

    if (name !== undefined) {
      const cleaned = cleanName(name);
      if (!cleaned) return res.status(400).json({ error: 'name cannot be empty.' });
      if (cleaned.length > 100) {
        return res.status(400).json({ error: 'name must be 100 characters or fewer.' });
      }
      const taken = await findByNameInsensitive(prisma.specialty, cleaned, { excludeId: id });
      if (taken) return res.status(409).json({ error: DUPLICATE(taken.name) });
      if (cleaned !== existing.name) data.name = cleaned;
    }
    if (description !== undefined) data.description = description;

    const updated = await prisma.specialty.update({
      where: { id },
      data,
      select: { id: true, name: true, description: true },
    });

    return res.status(200).json({ specialty: updated });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'A specialty with this name already exists.' });
    }
    console.error('updateSpecialty error:', err);
    return res.status(500).json({ error: 'Something went wrong.' });
  }
}

// ---- DELETE /specialties/:id (admin only) ----
async function deleteSpecialty(req, res) {
  try {
    const id = parseInt(req.params.id, 10);

    const existing = await prisma.specialty.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Specialty not found.' });
    }

   
    const [doctorCount, conditionCount] = await Promise.all([
      prisma.doctor.count({ where: { specialtyId: id } }),
      prisma.condition.count({ where: { specialtyId: id } }),
    ]);

    if (doctorCount > 0 || conditionCount > 0) {
      return res.status(409).json({
        error: `Cannot delete: ${doctorCount} doctor(s) and ${conditionCount} condition(s) still reference this specialty. Reassign them first.`,
      });
    }

    await prisma.specialty.delete({ where: { id } });

    return res.status(200).json({ message: 'Specialty deleted.' });
  } catch (err) {
    console.error('deleteSpecialty error:', err);
    return res.status(500).json({ error: 'Something went wrong.' });
  }
}

module.exports = {
  createSpecialty,
  getAllSpecialties,
  getSpecialtyById,
  updateSpecialty,
  deleteSpecialty,
};