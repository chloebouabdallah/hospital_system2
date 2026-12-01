const bcrypt = require('bcrypt');
const prisma = require('../lib/prisma');

const PROFILE_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
  phone: true,
  dateOfBirth: true,
  gender: true,
  address: true,
  medicalNotes: true,
};
const GENDERS = ['female', 'male', 'other'];

function clean(value) {
  if (value === null) return null;
  const v = String(value).trim();
  return v === '' ? null : v;
}


function readProfileFields(body, data) {
  const { phone, dateOfBirth, gender, address, medicalNotes } = body;

  if (phone !== undefined) {
    const v = clean(phone);
    if (v && !/^\+?[0-9\s\-()]{6,30}$/.test(v)) {
      return 'Please enter a valid phone number.';
    }
    data.phone = v;
  }

  if (dateOfBirth !== undefined) {
    const v = clean(dateOfBirth);
    if (v) {
      const d = new Date(`${v.slice(0, 10)}T00:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}/.test(v) || Number.isNaN(d.getTime())) {
        return 'Please enter a valid date of birth.';
      }
      if (d > new Date() || d.getUTCFullYear() < 1900) {
        return 'Please enter a valid date of birth.';
      }
      data.dateOfBirth = d;
    } else {
      data.dateOfBirth = null;
    }
  }

  if (gender !== undefined) {
    const v = clean(gender);
    if (v && !GENDERS.includes(v.toLowerCase())) {
      return 'Gender must be female, male or other.';
    }
    data.gender = v ? v.toLowerCase() : null;
  }

  if (address !== undefined) {
    const v = clean(address);
    if (v && v.length > 300) return 'Address is too long (300 characters max).';
    data.address = v;
  }

  if (medicalNotes !== undefined) {
    const v = clean(medicalNotes);
    if (v && v.length > 2000) return 'Medical notes are too long (2000 characters max).';
    data.medicalNotes = v;
  }

  return null;
}

async function getMe(req, res) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: PROFILE_SELECT,
    });
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.status(200).json({ user });
  } catch (err) {
    console.error('getMe error:', err);
    return res.status(500).json({ error: 'Something went wrong.' });
  }
}

async function getAllUsers(req, res) {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    return res.status(200).json({ users });
  } catch (err) {
    console.error('getAllUsers error:', err);
    return res.status(500).json({ error: 'Something went wrong.' });
  }
}

async function getUserById(req, res) {
  try {
    const id = parseInt(req.params.id, 10);
    const user = await prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    });
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.status(200).json({ user });
  } catch (err) {
    console.error('getUserById error:', err);
    return res.status(500).json({ error: 'Something went wrong.' });
  }
}

async function updateUser(req, res) {
  try {
    const id = parseInt(req.params.id, 10);
    const { name, email, password } = req.body;

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const data = {};

    if (name !== undefined) {
      const v = String(name).trim();
      if (!v) return res.status(400).json({ error: 'Name cannot be empty.' });
      data.name = v;
    }

    if (email !== undefined && email !== existing.email) {
      const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!EMAIL_REGEX.test(email)) {
        return res.status(400).json({ error: 'Please provide a valid email address.' });
      }
      const emailTaken = await prisma.user.findUnique({ where: { email } });
      if (emailTaken) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
      data.email = email;
    }

    if (password !== undefined) {
      const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
      if (!PASSWORD_REGEX.test(password)) {
        return res.status(400).json({
          error: 'Password must be at least 8 characters and include a letter and a number.',
        });
      }
      data.passwordHash = await bcrypt.hash(password, 10);
    }

    const fieldError = readProfileFields(req.body, data);
    if (fieldError) {
      return res.status(400).json({ error: fieldError });
    }

    data.updatedAt = new Date();

    const updated = await prisma.user.update({
      where: { id },
      data,
      select: PROFILE_SELECT,
    });

    return res.status(200).json({ user: updated });
  } catch (err) {
    console.error('updateUser error:', err);
    return res.status(500).json({ error: 'Something went wrong.' });
  }
}

async function deleteUser(req, res) {
  try {
    const id = parseInt(req.params.id, 10);

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'User not found.' });
    }

    await prisma.user.delete({ where: { id } });

    return res.status(200).json({ message: 'User deleted.' });
  } catch (err) {
    console.error('deleteUser error:', err);
    return res.status(500).json({ error: 'Something went wrong.' });
  }
}

module.exports = { readProfileFields, getMe, getAllUsers, getUserById, updateUser, deleteUser };