const express = require('express')
const context = require('../controllers/tenant-context.controller')
const { requireAuth } = require('../middlewares/auth.middleware')

const router = express.Router()

router.get('/theme.css', context.theme)
router.get('/api/me/context', requireAuth, context.apiContext)
router.get('/contexto/selecionar', requireAuth, context.selection)
router.post('/contexto/tenant', requireAuth, context.switchTenant)

module.exports = router
