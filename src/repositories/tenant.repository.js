const { getPrisma } = require('../database/prisma')

const contextInclude = {
  branding: true,
  modules: {
    where: { isEnabled: true, module: { isActive: true } },
    include: { module: true },
  },
}

function findDefault() {
  return getPrisma().tenant.findFirst({
    where: { isDefault: true, isActive: true },
    include: contextInclude,
  })
}

function findAvailableForUser(userId, globalRole) {
  return getPrisma().tenant.findMany({
    where: {
      isActive: true,
      ...(globalRole === 'ADMIN' ? {} : {
        OR: [
          { users: { some: { userId, isActive: true } } },
          { products: { some: { isActive: true, users: { some: { userId, isActive: true } } } } },
        ],
      }),
    },
    include: {
      ...contextInclude,
      users: { where: { userId, isActive: true }, take: 1 },
    },
    orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
  })
}

function findById(id) {
  return getPrisma().tenant.findUnique({ where: { id }, include: contextInclude })
}

function listAll() {
  return getPrisma().tenant.findMany({
    include: {
      branding: true,
      _count: { select: { users: true, listings: true, products: true } },
    },
    orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
  })
}

function listModules() {
  return getPrisma().module.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } })
}

function findAdminDetail(id) {
  return getPrisma().tenant.findUnique({
    where: { id },
    include: {
      branding: true,
      modules: { include: { module: true }, orderBy: { module: { name: 'asc' } } },
      users: { include: { user: { select: { id: true, name: true, email: true, role: true } } }, orderBy: { createdAt: 'asc' } },
      products: { include: { listing: { select: { id: true, title: true, slug: true, ownerId: true } }, users: { include: { user: { select: { id: true, email: true } } } } }, orderBy: { createdAt: 'asc' } },
    },
  })
}

module.exports = { findDefault, findAvailableForUser, findById, listAll, listModules, findAdminDetail }
