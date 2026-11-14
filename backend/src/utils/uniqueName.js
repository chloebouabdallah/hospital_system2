

const cleanName = (v) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '');

async function findByNameInsensitive(model, name, { excludeId, extraWhere = {} } = {}) {
  return model.findFirst({
    where: {
      name: { equals: name, mode: 'insensitive' },
      ...extraWhere,
      ...(excludeId ? { NOT: { id: excludeId } } : {}),
    },
    select: { id: true, name: true },
  });
}

module.exports = { cleanName, findByNameInsensitive };
