const express = require('express')
const listings = require('../controllers/demo-listing.controller')
const { requireAuth } = require('../middlewares/auth.middleware')
const { requireModule } = require('../middlewares/tenant.middleware')

const router = express.Router()

router.get('/meus-anuncios', requireAuth, requireModule('listings', 'listings.read'), listings.index)
router.get('/anuncios/novo', requireAuth, requireModule('listings', 'listings.create'), listings.newForm)
router.post('/anuncios', requireAuth, requireModule('listings', 'listings.create'), listings.create)
router.get('/anuncios/:id/editar', requireAuth, requireModule('listings', 'listings.update'), listings.editForm)
router.post('/anuncios/:id/editar', requireAuth, requireModule('listings', 'listings.update'), listings.update)
router.post('/anuncios/:id/excluir', requireAuth, requireModule('listings', 'listings.delete'), listings.remove)
router.get('/anuncios/demo/:id', listings.details)

module.exports = router
