const test = require('node:test')
const assert = require('node:assert/strict')
const database = require('../src/database/prisma')

const TENANT_A = '00000000-0000-4000-8000-00000000000a'
const TENANT_B_RESOURCE = '00000000-0000-4000-8000-00000000000b'

function loadRepository(path, prisma) {
  const original = database.getPrisma
  database.getPrisma = () => prisma
  delete require.cache[require.resolve(path)]
  const repository = require(path)
  database.getPrisma = original
  return repository
}

test('consulta e edição de anúncio sempre carregam o tenant autorizado no filtro', async () => {
  const calls = []
  const prisma = { listing: { findFirst: async (args) => { calls.push(args); return null } } }
  const listings = loadRepository('../src/repositories/listing.repository', prisma)

  await listings.findOwnedById(TENANT_A, TENANT_B_RESOURCE, 'user-a')
  assert.deepEqual(calls[0].where, { id: TENANT_B_RESOURCE, tenantId: TENANT_A, ownerId: 'user-a', deletedAt: null })
})

test('pedido de outro tenant não é retornado mesmo com UUID conhecido', async () => {
  let where
  const prisma = { checkoutOrder: { findFirst: async (args) => { where = args.where; return null } } }
  const orders = loadRepository('../src/repositories/checkout.repository', prisma)

  const result = await orders.findBuyerOrder(TENANT_A, TENANT_B_RESOURCE, 'buyer-a')
  assert.equal(result, null)
  assert.deepEqual(where, { id: TENANT_B_RESOURCE, tenantId: TENANT_A, buyerId: 'buyer-a' })
})

test('interesse enviado exige simultaneamente tenant e usuário', async () => {
  let where
  const prisma = { listingInterest: { findFirst: async (args) => { where = args.where; return null } } }
  const interests = loadRepository('../src/repositories/interest.repository', prisma)

  await interests.findSentByUser(TENANT_A, TENANT_B_RESOURCE, 'user-a')
  assert.deepEqual(where, { id: TENANT_B_RESOURCE, tenantId: TENANT_A, userId: 'user-a' })
})

test('produto compartilhado só é visível através de associação ativa do tenant', async () => {
  let where
  const prisma = { listing: { findMany: async (args) => { where = args.where; return [] } } }
  const listings = loadRepository('../src/repositories/listing.repository', prisma)

  await listings.findPublished(TENANT_A)
  assert.deepEqual(where.OR, [
    { tenantId: TENANT_A },
    { kind: 'PRODUCT', tenantProducts: { some: { tenantId: TENANT_A, isActive: true } } },
  ])
})

test('guard bloqueia acesso direto quando módulo está desabilitado', async () => {
  const { requireModule } = require('../src/middlewares/tenant.middleware')
  const guard = requireModule('orders', 'orders.read')
  const req = { method: 'GET', originalUrl: '/minhas-compras', tenantContext: { enabledModules: ['dashboard'], permissions: ['*'] } }
  let error
  guard(req, { redirect: () => assert.fail('não deve redirecionar quando há contexto') }, (value) => { error = value })
  assert.equal(error.status, 403)
  assert.equal(error.code, 'MODULE_FORBIDDEN')
})
