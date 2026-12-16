const express = require('express')
const settings = require('../controllers/tenant-settings.controller')
const { requireAuth } = require('../middlewares/auth.middleware')
const { requireTenant, requirePermission } = require('../middlewares/tenant.middleware')

const router = express.Router()
router.use('/configuracoes/organizacao', requireAuth, requireTenant)
router.get('/configuracoes/organizacao', requirePermission('tenant.users.read'), settings.show)
router.post('/configuracoes/organizacao/usuarios', requirePermission('tenant.users.manage'), settings.linkUser)
router.post('/configuracoes/organizacao/usuarios/:membershipId/status', requirePermission('tenant.users.manage'), settings.toggleUser)
router.post('/configuracoes/organizacao/produtos/:productId/usuarios', requirePermission('tenant.products.manage'), settings.authorizeProductUser)

module.exports = router
