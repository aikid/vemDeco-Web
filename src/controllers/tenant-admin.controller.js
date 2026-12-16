const tenantRepository = require('../repositories/tenant.repository')
const adminRepository = require('../repositories/tenant-admin.repository')
const { tenantSchema, tenantUserSchema, tenantProductSchema, productUserSchema } = require('../validators/tenant.validator')
const { firstError } = require('../validators/auth.validator')

function auditMeta(req, tenantId = null) {
  return { userId: req.session.user.id, tenantId, ipAddress: req.ip }
}

async function index(_req, res, next) {
  try {
    const tenants = await tenantRepository.listAll()
    res.render('admin/tenants/index', { pageTitle: 'Clientes White Label', description: 'Gerencie os contextos empresariais da plataforma.', tenants })
  } catch (error) { next(error) }
}

async function newForm(_req, res, next) {
  try {
    const modules = await tenantRepository.listModules()
    res.render('admin/tenants/form', { pageTitle: 'Novo cliente', description: 'Cadastre um novo contexto White Label.', values: { isActive: true, moduleKeys: [] }, modules, isEditing: false })
  } catch (error) { next(error) }
}

async function create(req, res, next) {
  const result = tenantSchema.safeParse(req.body)
  if (!result.success) {
    const modules = await tenantRepository.listModules()
    return res.status(422).render('admin/tenants/form', { pageTitle: 'Novo cliente', description: 'Cadastre um novo contexto White Label.', values: req.body, modules, isEditing: false, flash: { type: 'error', title: 'Revise os dados.', message: firstError(result) } })
  }
  try {
    const tenant = await adminRepository.create(result.data, auditMeta(req))
    req.session.flash = { type: 'success', title: 'Cliente criado.', message: 'O novo contexto já pode receber usuários, produtos e configurações.' }
    res.redirect(303, `/admin/tenants/${tenant.id}`)
  } catch (error) {
    if (error.code === 'P2002') {
      req.session.flash = { type: 'error', title: 'Slug indisponível.', message: 'Já existe um cliente com este identificador.' }
      return res.redirect(303, '/admin/tenants/novo')
    }
    next(error)
  }
}

async function detail(req, res, next) {
  try {
    const [tenant, modules, products] = await Promise.all([
      tenantRepository.findAdminDetail(req.params.id),
      tenantRepository.listModules(),
      adminRepository.listProductCandidates(),
    ])
    if (!tenant) return next()
    const values = {
      ...tenant,
      ...(tenant.branding || {}),
      moduleKeys: tenant.modules.filter((item) => item.isEnabled).map((item) => item.module.key),
    }
    res.render('admin/tenants/detail', { pageTitle: tenant.name, description: `Configurações do cliente ${tenant.name}.`, tenant, values, modules, products })
  } catch (error) { next(error) }
}

async function update(req, res, next) {
  const result = tenantSchema.safeParse(req.body)
  if (!result.success) {
    req.session.flash = { type: 'error', title: 'Revise os dados.', message: firstError(result) }
    return res.redirect(303, `/admin/tenants/${req.params.id}`)
  }
  try {
    const tenant = await adminRepository.update(req.params.id, result.data, auditMeta(req, req.params.id))
    if (!tenant) return next()
    req.session.flash = { type: 'success', title: 'Configurações salvas.', message: 'Marca, módulos e disponibilidade foram atualizados.' }
    res.redirect(303, `/admin/tenants/${tenant.id}`)
  } catch (error) { next(error) }
}

async function linkUser(req, res, next) {
  const result = tenantUserSchema.safeParse(req.body)
  if (!result.success) {
    req.session.flash = { type: 'error', title: 'Usuário inválido.', message: firstError(result) }
    return res.redirect(303, `/admin/tenants/${req.params.id}`)
  }
  try {
    const linked = await adminRepository.linkUser(req.params.id, result.data, auditMeta(req, req.params.id))
    req.session.flash = linked
      ? { type: 'success', title: 'Usuário vinculado.', message: `${linked.user.email} agora possui acesso a este contexto.` }
      : { type: 'error', title: 'Usuário não encontrado.', message: 'Cadastre a conta antes de vinculá-la ao cliente.' }
    res.redirect(303, `/admin/tenants/${req.params.id}`)
  } catch (error) { next(error) }
}

async function linkProduct(req, res, next) {
  const result = tenantProductSchema.safeParse(req.body)
  if (!result.success) {
    req.session.flash = { type: 'error', title: 'Produto inválido.', message: firstError(result) }
    return res.redirect(303, `/admin/tenants/${req.params.id}`)
  }
  try {
    const linked = await adminRepository.linkProduct(req.params.id, result.data.listingId, auditMeta(req, req.params.id))
    req.session.flash = linked
      ? { type: 'success', title: 'Produto associado.', message: 'O produto está disponível para configuração neste cliente.' }
      : { type: 'error', title: 'Produto não encontrado.', message: 'Selecione um produto ativo da plataforma.' }
    res.redirect(303, `/admin/tenants/${req.params.id}`)
  } catch (error) { next(error) }
}

async function authorizeProductUser(req, res, next) {
  const result = productUserSchema.safeParse(req.body)
  if (!result.success) {
    req.session.flash = { type: 'error', title: 'Usuário inválido.', message: firstError(result) }
    return res.redirect(303, `/admin/tenants/${req.params.id}`)
  }
  try {
    const access = await adminRepository.authorizeProductUser(req.params.id, req.params.productId, result.data.email, auditMeta(req, req.params.id))
    req.session.flash = access
      ? { type: 'success', title: 'Acesso autorizado.', message: 'O usuário poderá resolver este contexto através do produto.' }
      : { type: 'error', title: 'Não foi possível autorizar.', message: 'Verifique o usuário e a associação do produto.' }
    res.redirect(303, `/admin/tenants/${req.params.id}`)
  } catch (error) { next(error) }
}

async function toggleUser(req, res, next) {
  try {
    const membership = await adminRepository.toggleUser(req.params.id, req.params.membershipId, auditMeta(req, req.params.id))
    if (!membership) return next()
    req.session.flash = { type: 'success', title: 'Vínculo atualizado.', message: membership.isActive ? 'O acesso foi reativado.' : 'O acesso foi desativado imediatamente.' }
    res.redirect(303, `/admin/tenants/${req.params.id}`)
  } catch (error) { next(error) }
}

async function toggleProduct(req, res, next) {
  try {
    const product = await adminRepository.toggleProduct(req.params.id, req.params.productId, auditMeta(req, req.params.id))
    if (!product) return next()
    req.session.flash = { type: 'success', title: 'Produto atualizado.', message: product.isActive ? 'A associação foi reativada.' : 'A associação foi desativada sem excluir o histórico.' }
    res.redirect(303, `/admin/tenants/${req.params.id}`)
  } catch (error) { next(error) }
}

module.exports = { index, newForm, create, detail, update, linkUser, linkProduct, authorizeProductUser, toggleUser, toggleProduct }
