const AppError = require('../errors/app-error')
const tenantService = require('../services/tenant.service')
const { demoMode } = require('../config/env')

async function resolveTenant(req, res, next) {
  try {
    let context
    if (demoMode) {
      context = tenantService.legacyContext()
    } else if (req.session.user) {
      try {
        context = await tenantService.resolveForUser(req.session.user, req.session.activeTenantId)
      } catch (error) {
        if (error.code !== 'TENANT_FORBIDDEN' || !req.session.activeTenantId) throw error
        delete req.session.activeTenantId
        const available = await tenantService.resolveForUser(req.session.user)
        context = {
          selectionRequired: true,
          availableTenants: available.availableTenants || [available.tenant],
        }
      }
    } else {
      context = await tenantService.resolvePublic()
    }

    if (context.selectionRequired) {
      req.tenantContext = context
      res.locals.tenantSelectionRequired = true
      res.locals.availableTenants = context.availableTenants
      const selectionPaths = ['/contexto/selecionar', '/api/me/context', '/theme.css']
      if (req.session.user && req.method === 'GET' && !selectionPaths.includes(req.path)) {
        return res.redirect(303, `/contexto/selecionar?returnTo=${encodeURIComponent(req.originalUrl)}`)
      }
      return next()
    }

    req.tenantContext = context
    req.tenantId = context.tenant.id
    res.locals.tenantContext = context
    res.locals.tenant = context.tenant
    res.locals.branding = context.branding
    res.locals.appName = context.branding.applicationName
    res.locals.availableTenants = context.availableTenants
    res.locals.isModuleEnabled = (key) => tenantService.isModuleEnabled(context, key)
    res.locals.hasPermission = (permission) => tenantService.hasPermission(context, permission)
    return next()
  } catch (error) {
    return next(error)
  }
}

function requireTenant(req, res, next) {
  if (req.tenantId) return next()
  if (req.method === 'GET') return res.redirect(303, `/contexto/selecionar?returnTo=${encodeURIComponent(req.originalUrl)}`)
  return next(new AppError('Selecione um contexto para continuar.', 409, 'TENANT_SELECTION_REQUIRED'))
}

function requireModule(moduleKey, permission) {
  return (req, res, next) => {
    if (!req.tenantContext || req.tenantContext.selectionRequired) {
      if (req.method === 'GET') return res.redirect(303, `/contexto/selecionar?returnTo=${encodeURIComponent(req.originalUrl)}`)
      return next(new AppError('Selecione um contexto para continuar.', 409, 'TENANT_SELECTION_REQUIRED'))
    }
    if (tenantService.canAccessModule(req.tenantContext, moduleKey, permission)) return next()
    return next(new AppError('Este módulo não está disponível para seu contexto ou perfil.', 403, 'MODULE_FORBIDDEN'))
  }
}

function requireGlobalAdmin(req, _res, next) {
  if (req.session.user?.role === 'ADMIN') return next()
  return next(new AppError('Esta área é exclusiva para administradores globais.', 403, 'GLOBAL_ADMIN_REQUIRED'))
}

function requirePermission(permission) {
  return (req, _res, next) => {
    if (tenantService.hasPermission(req.tenantContext, permission)) return next()
    return next(new AppError('Seu perfil não possui permissão para esta operação.', 403, 'PERMISSION_FORBIDDEN'))
  }
}

module.exports = { resolveTenant, requireTenant, requireModule, requireGlobalAdmin, requirePermission }
