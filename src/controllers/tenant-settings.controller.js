const tenants = require('../repositories/tenant.repository')
const adminRepository = require('../repositories/tenant-admin.repository')
const { tenantUserSchema, productUserSchema } = require('../validators/tenant.validator')
const { firstError } = require('../validators/auth.validator')

function meta(req) {
  return { userId: req.session.user.id, tenantId: req.tenantId, ipAddress: req.ip }
}

async function show(req, res, next) {
  try {
    const tenant = await tenants.findAdminDetail(req.tenantId)
    if (!tenant) return next()
    res.render('tenants/settings', { pageTitle: 'Configurações da organização', description: `Usuários e produtos de ${tenant.name}.`, managedTenant: tenant })
  } catch (error) { next(error) }
}

async function linkUser(req, res, next) {
  const result = tenantUserSchema.safeParse(req.body)
  if (!result.success) {
    req.session.flash = { type: 'error', title: 'Usuário inválido.', message: firstError(result) }
    return res.redirect(303, '/configuracoes/organizacao')
  }
  const currentRole = req.tenantContext.membership?.role
  if (currentRole !== 'ADMIN' && result.data.role === 'ADMIN') {
    req.session.flash = { type: 'error', title: 'Perfil não permitido.', message: 'Somente um administrador do tenant pode conceder esse mesmo perfil.' }
    return res.redirect(303, '/configuracoes/organizacao')
  }
  try {
    const linked = await adminRepository.linkUser(req.tenantId, result.data, meta(req))
    req.session.flash = linked
      ? { type: 'success', title: 'Usuário vinculado.', message: `${linked.user.email} recebeu acesso à organização.` }
      : { type: 'error', title: 'Usuário não encontrado.', message: 'A conta precisa existir antes do vínculo.' }
    res.redirect(303, '/configuracoes/organizacao')
  } catch (error) { next(error) }
}

async function toggleUser(req, res, next) {
  try {
    const membership = await adminRepository.toggleUser(req.tenantId, req.params.membershipId, meta(req), req.tenantContext.membership?.role)
    if (!membership) return next()
    req.session.flash = { type: 'success', title: 'Acesso atualizado.', message: membership.isActive ? 'Vínculo reativado.' : 'Vínculo desativado.' }
    res.redirect(303, '/configuracoes/organizacao')
  } catch (error) { next(error) }
}

async function authorizeProductUser(req, res, next) {
  const result = productUserSchema.safeParse(req.body)
  if (!result.success) {
    req.session.flash = { type: 'error', title: 'Usuário inválido.', message: firstError(result) }
    return res.redirect(303, '/configuracoes/organizacao')
  }
  try {
    const access = await adminRepository.authorizeProductUser(req.tenantId, req.params.productId, result.data.email, meta(req))
    req.session.flash = access
      ? { type: 'success', title: 'Consumidor autorizado.', message: 'O contexto ficará disponível para esse usuário.' }
      : { type: 'error', title: 'Não foi possível autorizar.', message: 'Verifique o usuário e o produto.' }
    res.redirect(303, '/configuracoes/organizacao')
  } catch (error) { next(error) }
}

module.exports = { show, linkUser, toggleUser, authorizeProductUser }
