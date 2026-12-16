const { getPrisma } = require('../database/prisma')

function findByEmail(email) {
  return getPrisma().user.findUnique({ where: { email } })
}

async function create(data) {
  return getPrisma().$transaction(async (transaction) => {
    const tenant = await transaction.tenant.findFirst({ where: { isDefault: true, isActive: true }, select: { id: true } })
    const user = await transaction.user.create({
      data,
      select: { id: true, name: true, email: true, role: true },
    })
    if (tenant) {
      await transaction.tenantUser.create({
        data: { tenantId: tenant.id, userId: user.id, role: 'MEMBER', isDefault: true },
      })
    }
    return user
  })
}

module.exports = { findByEmail, create }
