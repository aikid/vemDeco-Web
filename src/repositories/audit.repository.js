const { getPrisma, isDatabaseConfigured } = require('../database/prisma')

async function record({ userId = null, tenantId = null, action, resource, resourceId = null, previousValue = null, newValue = null, ipAddress = null }) {
  if (!isDatabaseConfigured) return null
  return getPrisma().auditLog.create({
    data: { userId, tenantId, action, resource, resourceId, previousValue, newValue, ipAddress },
  })
}

module.exports = { record }
