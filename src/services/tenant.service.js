const AppError = require('../errors/app-error')
const tenants = require('../repositories/tenant.repository')
const { DEFAULT_TENANT_ID, DEFAULT_BRANDING, MODULE_REGISTRY, ROLE_PERMISSIONS } = require('../config/tenant')

function mergeBranding(branding = null) {
  const sanitized = Object.fromEntries(Object.entries(branding || {}).filter(([, value]) => value !== null && value !== ''))
  const merged = { ...DEFAULT_BRANDING, ...sanitized }
  const colorFields = ['primaryColor', 'secondaryColor', 'accentColor', 'backgroundColor', 'surfaceColor', 'textColor', 'sidebarBackgroundColor', 'sidebarTextColor']
  for (const field of colorFields) {
    if (!/^#[0-9a-f]{6}$/i.test(merged[field])) merged[field] = DEFAULT_BRANDING[field]
  }
  for (const field of ['logoUrl', 'logoDarkUrl', 'faviconUrl', 'loginBackgroundUrl']) {
    if (merged[field] && !merged[field].startsWith('/') && !/^https:\/\//i.test(merged[field])) merged[field] = DEFAULT_BRANDING[field]
  }
  return merged
}

function legacyContext() {
  return {
    tenant: { id: DEFAULT_TENANT_ID, name: 'vemDeco', slug: 'vemdeco', isDefault: true, whiteLabelEnabled: false },
    branding: mergeBranding(),
    enabledModules: Object.keys(MODULE_REGISTRY),
    permissions: ['*'],
    availableTenants: [],
    membership: null,
  }
}

function permissionsFor(membership, globalRole) {
  if (globalRole === 'ADMIN') return ['*']
  if (!membership) return ROLE_PERMISSIONS.MEMBER
  return [...new Set([...(ROLE_PERMISSIONS[membership.role] || []), ...(membership.permissions || [])])]
}

function toContext(tenant, availableTenants, globalRole) {
  const membership = tenant.users?.[0] || null
  return {
    tenant: {
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      isDefault: tenant.isDefault,
      whiteLabelEnabled: tenant.whiteLabelEnabled,
    },
    branding: mergeBranding(tenant.whiteLabelEnabled ? tenant.branding : null),
    enabledModules: tenant.modules.map(({ module }) => module.key),
    permissions: permissionsFor(membership, globalRole),
    membership,
    availableTenants: availableTenants.map(({ id, name, slug, isDefault }) => ({ id, name, slug, isDefault })),
  }
}

async function resolvePublic() {
  const tenant = await tenants.findDefault()
  if (!tenant) return legacyContext()
  tenant.users = []
  return toContext(tenant, [tenant], null)
}

async function resolveForUser(user, requestedTenantId = null) {
  const available = await tenants.findAvailableForUser(user.id, user.role)
  if (!available.length) throw new AppError('Sua conta não possui um contexto empresarial ativo.', 403, 'TENANT_UNAVAILABLE')

  let active = requestedTenantId ? available.find(({ id }) => id === requestedTenantId) : null
  if (requestedTenantId && !active) throw new AppError('Você não possui acesso ao contexto selecionado.', 403, 'TENANT_FORBIDDEN')
  active ||= available.find(({ users }) => users[0]?.isDefault)
  active ||= available.find(({ isDefault }) => isDefault)
  active ||= available.length === 1 ? available[0] : null

  if (!active) {
    return { selectionRequired: true, availableTenants: available.map(({ id, name, slug, isDefault }) => ({ id, name, slug, isDefault })) }
  }
  return toContext(active, available, user.role)
}

function hasPermission(context, permission) {
  return context?.permissions?.includes('*') || context?.permissions?.includes(permission)
}

function isModuleEnabled(context, moduleKey) {
  return Boolean(context?.enabledModules?.includes(moduleKey))
}

function canAccessModule(context, moduleKey, permission = MODULE_REGISTRY[moduleKey]?.permission) {
  return isModuleEnabled(context, moduleKey) && (!permission || hasPermission(context, permission))
}

module.exports = { resolvePublic, resolveForUser, legacyContext, mergeBranding, hasPermission, isModuleEnabled, canAccessModule }
