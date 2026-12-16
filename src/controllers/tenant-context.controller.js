const tenantService = require('../services/tenant.service')
const audit = require('../repositories/audit.repository')

function safeReturnTo(value) {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : '/dashboard'
}

function selection(req, res) {
  res.render('tenants/select', {
    pageTitle: 'Selecionar contexto',
    description: 'Escolha a organização que deseja acessar.',
    tenants: req.tenantContext.availableTenants || [],
    returnTo: safeReturnTo(req.query.returnTo),
  })
}

async function switchTenant(req, res, next) {
  try {
    const previousTenantId = req.session.activeTenantId || null
    const context = await tenantService.resolveForUser(req.session.user, req.body.tenantId)
    await audit.record({
      userId: req.session.user.id,
      tenantId: context.tenant.id,
      action: 'tenant.context.switch',
      resource: 'tenantContext',
      resourceId: context.tenant.id,
      previousValue: previousTenantId ? { tenantId: previousTenantId } : null,
      newValue: { tenantId: context.tenant.id },
      ipAddress: req.ip,
    })
    req.session.activeTenantId = context.tenant.id
    req.session.save((error) => {
      if (error) return next(error)
      return res.redirect(303, safeReturnTo(req.body.returnTo))
    })
  } catch (error) {
    next(error)
  }
}

function apiContext(req, res) {
  const context = req.tenantContext
  res.set('Cache-Control', 'no-store')
  return res.json({
    user: req.session.user || null,
    tenant: context?.tenant || null,
    availableTenants: context?.availableTenants || [],
    branding: context?.branding || null,
    enabledModules: context?.enabledModules || [],
    permissions: context?.permissions || [],
    selectionRequired: Boolean(context?.selectionRequired),
  })
}

function theme(req, res) {
  const brand = req.tenantContext?.branding || tenantService.legacyContext().branding
  res.type('text/css').set('Cache-Control', 'private, no-store')
  res.send(`:root {
  --color-brand: ${brand.primaryColor};
  --color-brand-hover: ${brand.secondaryColor};
  --color-accent: ${brand.accentColor};
  --color-surface: ${brand.backgroundColor};
  --color-surface-alt: ${brand.surfaceColor};
  --color-ink: ${brand.textColor};
  --tenant-sidebar-background: ${brand.sidebarBackgroundColor};
  --tenant-sidebar-text: ${brand.sidebarTextColor};
}`)
}

module.exports = { selection, switchTenant, apiContext, theme }
