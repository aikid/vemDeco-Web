const { getPrisma } = require('../database/prisma')
const AppError = require('../errors/app-error')

const BRANDING_FIELDS = [
  'applicationName', 'shortName', 'logoUrl', 'logoDarkUrl', 'faviconUrl',
  'primaryColor', 'secondaryColor', 'accentColor', 'backgroundColor', 'surfaceColor',
  'textColor', 'sidebarBackgroundColor', 'sidebarTextColor', 'supportEmail', 'supportPhone', 'websiteUrl',
]

function brandingData(input) {
  return Object.fromEntries(BRANDING_FIELDS.map((field) => [field, input[field]]))
}

function jsonValue(value) {
  return value == null ? undefined : JSON.parse(JSON.stringify(value))
}

function auditData(meta, action, resource, resourceId, previousValue, newValue) {
  return {
    userId: meta.userId,
    tenantId: meta.tenantId || null,
    action,
    resource,
    resourceId,
    previousValue: jsonValue(previousValue),
    newValue: jsonValue(newValue),
    ipAddress: meta.ipAddress || null,
  }
}

async function create(input, meta) {
  return getPrisma().$transaction(async (transaction) => {
    const modules = await transaction.module.findMany({ select: { id: true, key: true } })
    const tenant = await transaction.tenant.create({
      data: {
        name: input.name,
        slug: input.slug,
        description: input.description,
        isActive: input.isActive,
        whiteLabelEnabled: input.whiteLabelEnabled,
        branding: { create: brandingData(input) },
        modules: {
          create: modules.map((module) => ({ moduleId: module.id, isEnabled: input.moduleKeys.includes(module.key) })),
        },
      },
      include: { branding: true },
    })
    await transaction.auditLog.create({ data: auditData({ ...meta, tenantId: tenant.id }, 'tenant.create', 'tenant', tenant.id, null, { name: tenant.name, slug: tenant.slug }) })
    return tenant
  })
}

async function update(id, input, meta) {
  return getPrisma().$transaction(async (transaction) => {
    const previous = await transaction.tenant.findUnique({ where: { id }, include: { branding: true } })
    if (!previous) return null
    const modules = await transaction.module.findMany({ select: { id: true, key: true } })
    const tenant = await transaction.tenant.update({
      where: { id },
      data: {
        name: input.name,
        slug: input.slug,
        description: input.description,
        isActive: previous.isDefault ? true : input.isActive,
        whiteLabelEnabled: previous.isDefault ? false : input.whiteLabelEnabled,
        branding: { upsert: { create: brandingData(input), update: brandingData(input) } },
      },
      include: { branding: true },
    })
    for (const module of modules) {
      await transaction.tenantModule.upsert({
        where: { tenantId_moduleId: { tenantId: id, moduleId: module.id } },
        create: { tenantId: id, moduleId: module.id, isEnabled: input.moduleKeys.includes(module.key) },
        update: { isEnabled: input.moduleKeys.includes(module.key) },
      })
    }
    await transaction.auditLog.create({ data: auditData({ ...meta, tenantId: id }, 'tenant.update', 'tenant', id, previous, tenant) })
    return tenant
  })
}

async function linkUser(tenantId, input, meta) {
  const prisma = getPrisma()
  const user = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true, name: true, email: true } })
  if (!user) return null
  const membership = await prisma.tenantUser.upsert({
    where: { tenantId_userId: { tenantId, userId: user.id } },
    create: { tenantId, userId: user.id, role: input.role, isActive: true },
    update: { role: input.role, isActive: true },
  })
  await prisma.auditLog.create({ data: auditData({ ...meta, tenantId }, 'tenant.user.link', 'tenantUser', membership.id, null, { userId: user.id, role: input.role }) })
  return { membership, user }
}

async function linkProduct(tenantId, listingId, meta) {
  const prisma = getPrisma()
  const listing = await prisma.listing.findFirst({ where: { id: listingId, kind: 'PRODUCT', deletedAt: null }, select: { id: true, title: true } })
  if (!listing) return null
  const product = await prisma.tenantProduct.upsert({
    where: { tenantId_listingId: { tenantId, listingId } },
    create: { tenantId, listingId, isActive: true },
    update: { isActive: true },
  })
  await prisma.auditLog.create({ data: auditData({ ...meta, tenantId }, 'tenant.product.link', 'tenantProduct', product.id, null, { listingId }) })
  return product
}

async function authorizeProductUser(tenantId, tenantProductId, email, meta) {
  const prisma = getPrisma()
  const [product, user] = await Promise.all([
    prisma.tenantProduct.findFirst({ where: { id: tenantProductId, tenantId, isActive: true }, select: { id: true } }),
    prisma.user.findUnique({ where: { email }, select: { id: true, email: true } }),
  ])
  if (!product || !user) return null
  const access = await prisma.tenantProductUser.upsert({
    where: { tenantProductId_userId: { tenantProductId, userId: user.id } },
    create: { tenantProductId, userId: user.id, isActive: true },
    update: { isActive: true },
  })
  await prisma.auditLog.create({ data: auditData({ ...meta, tenantId }, 'tenant.product.user.authorize', 'tenantProductUser', access.id, null, { userId: user.id }) })
  return access
}

async function toggleUser(tenantId, membershipId, meta, actorTenantRole = 'ADMIN') {
  const prisma = getPrisma()
  const current = await prisma.tenantUser.findFirst({ where: { id: membershipId, tenantId } })
  if (!current) return null
  if (actorTenantRole !== 'ADMIN' && current.role === 'ADMIN') {
    throw new AppError('Seu perfil não pode alterar um administrador do tenant.', 403, 'ROLE_ESCALATION_FORBIDDEN')
  }
  const membership = await prisma.tenantUser.update({ where: { id: current.id }, data: { isActive: !current.isActive } })
  await prisma.auditLog.create({ data: auditData({ ...meta, tenantId }, 'tenant.user.status', 'tenantUser', current.id, { isActive: current.isActive }, { isActive: membership.isActive }) })
  return membership
}

async function toggleProduct(tenantId, productId, meta) {
  const prisma = getPrisma()
  const current = await prisma.tenantProduct.findFirst({ where: { id: productId, tenantId } })
  if (!current) return null
  const product = await prisma.tenantProduct.update({ where: { id: current.id }, data: { isActive: !current.isActive } })
  await prisma.auditLog.create({ data: auditData({ ...meta, tenantId }, 'tenant.product.status', 'tenantProduct', current.id, { isActive: current.isActive }, { isActive: product.isActive }) })
  return product
}

function listProductCandidates() {
  return getPrisma().listing.findMany({
    where: { kind: 'PRODUCT', deletedAt: null },
    select: { id: true, title: true, tenant: { select: { name: true } } },
    orderBy: { title: 'asc' },
  })
}

module.exports = { create, update, linkUser, linkProduct, authorizeProductUser, toggleUser, toggleProduct, listProductCandidates }
