const express = require('express')
const admin = require('../controllers/tenant-admin.controller')
const { requireAuth } = require('../middlewares/auth.middleware')
const { requireGlobalAdmin } = require('../middlewares/tenant.middleware')

const router = express.Router()
router.use('/admin', requireAuth, requireGlobalAdmin)
router.get('/admin/tenants', admin.index)
router.get('/admin/tenants/novo', admin.newForm)
router.post('/admin/tenants', admin.create)
router.get('/admin/tenants/:id', admin.detail)
router.post('/admin/tenants/:id', admin.update)
router.post('/admin/tenants/:id/usuarios', admin.linkUser)
router.post('/admin/tenants/:id/usuarios/:membershipId/status', admin.toggleUser)
router.post('/admin/tenants/:id/produtos', admin.linkProduct)
router.post('/admin/tenants/:id/produtos/:productId/status', admin.toggleProduct)
router.post('/admin/tenants/:id/produtos/:productId/usuarios', admin.authorizeProductUser)

module.exports = router
