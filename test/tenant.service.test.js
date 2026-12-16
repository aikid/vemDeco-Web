const test = require('node:test')
const assert = require('node:assert/strict')
const tenantRepository = require('../src/repositories/tenant.repository')
const tenantService = require('../src/services/tenant.service')

function tenant(overrides = {}) {
  return {
    id: overrides.id || '00000000-0000-4000-8000-000000000001',
    name: overrides.name || 'vemDeco',
    slug: overrides.slug || 'vemdeco',
    isDefault: overrides.isDefault ?? true,
    isActive: true,
    whiteLabelEnabled: overrides.whiteLabelEnabled ?? false,
    branding: overrides.branding || null,
    modules: (overrides.modules || ['dashboard', 'listings', 'interests', 'orders']).map((key) => ({ module: { key } })),
    users: overrides.users || [],
  }
}

async function withAvailable(items, callback) {
  const original = tenantRepository.findAvailableForUser
  tenantRepository.findAvailableForUser = async () => items
  try { await callback() } finally { tenantRepository.findAvailableForUser = original }
}

test('usuário convencional resolve o contexto padrão e preserva módulos atuais', async () => {
  const standard = tenant({ users: [{ role: 'MEMBER', permissions: [], isDefault: true }] })
  await withAvailable([standard], async () => {
    const context = await tenantService.resolveForUser({ id: 'user-a', role: 'USER' })
    assert.equal(context.tenant.slug, 'vemdeco')
    assert.equal(context.branding.applicationName, 'vemDeco')
    assert.equal(tenantService.canAccessModule(context, 'listings', 'listings.create'), true)
  })
})

test('administrador White Label recebe marca, módulos e permissões do vínculo', async () => {
  const blue = tenant({
    id: '00000000-0000-4000-8000-00000000000a', name: 'Empresa Azul', slug: 'empresa-azul', isDefault: false,
    whiteLabelEnabled: true, branding: { applicationName: 'Portal Azul', primaryColor: '#1746A2' }, modules: ['dashboard', 'orders'],
    users: [{ role: 'ADMIN', permissions: [], isDefault: true }],
  })
  await withAvailable([blue], async () => {
    const context = await tenantService.resolveForUser({ id: 'admin-a', role: 'USER' })
    assert.equal(context.branding.applicationName, 'Portal Azul')
    assert.deepEqual(context.enabledModules, ['dashboard', 'orders'])
    assert.equal(tenantService.hasPermission(context, 'tenant.users.manage'), true)
  })
})

test('autorização por produto resolve o tenant sem criar usuário duplicado', async () => {
  const productTenant = tenant({ id: '00000000-0000-4000-8000-00000000000b', slug: 'produto-tenant', isDefault: false, users: [] })
  await withAvailable([productTenant], async () => {
    const context = await tenantService.resolveForUser({ id: 'consumer-a', role: 'USER' })
    assert.equal(context.tenant.slug, 'produto-tenant')
    assert.equal(context.membership, null)
    assert.equal(tenantService.hasPermission(context, 'orders.create'), true)
  })
})

test('múltiplos tenants sem padrão exigem seleção explícita', async () => {
  const a = tenant({ id: '00000000-0000-4000-8000-00000000000a', slug: 'a', isDefault: false })
  const b = tenant({ id: '00000000-0000-4000-8000-00000000000b', slug: 'b', isDefault: false })
  await withAvailable([a, b], async () => {
    const context = await tenantService.resolveForUser({ id: 'multi', role: 'USER' })
    assert.equal(context.selectionRequired, true)
    assert.equal(context.availableTenants.length, 2)
  })
})

test('seleção manual de tenant não autorizado é bloqueada', async () => {
  const allowed = tenant({ id: '00000000-0000-4000-8000-00000000000a', slug: 'permitido' })
  await withAvailable([allowed], async () => {
    await assert.rejects(
      tenantService.resolveForUser({ id: 'user-a', role: 'USER' }, '00000000-0000-4000-8000-00000000000b'),
      (error) => error.status === 403 && error.code === 'TENANT_FORBIDDEN',
    )
  })
})

test('vínculo ou tenant inativo não produz contexto por fallback inseguro', async () => {
  await withAvailable([], async () => {
    await assert.rejects(
      tenantService.resolveForUser({ id: 'inactive', role: 'USER' }),
      (error) => error.status === 403 && error.code === 'TENANT_UNAVAILABLE',
    )
  })
})

test('branding inválido usa fallback seguro e módulo desabilitado permanece bloqueado', () => {
  const branding = tenantService.mergeBranding({ primaryColor: 'red;body{display:none}', logoUrl: 'javascript:alert(1)' })
  assert.equal(branding.primaryColor, '#0b2b40')
  assert.equal(branding.logoUrl, '/img/vemdeco-plataforma-digital-logo.png')
  const context = { enabledModules: ['dashboard'], permissions: ['*'] }
  assert.equal(tenantService.canAccessModule(context, 'orders', 'orders.read'), false)
})
