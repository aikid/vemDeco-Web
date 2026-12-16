function notFound(req, res) {
  res.status(404).render('errors/404', {
    pageTitle: 'Página não encontrada',
    description: 'O endereço informado não existe ou foi movido.',
  })
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error)
  if (!error.status || error.status >= 500) console.error(error)

  res.locals.currentPath = req.path || '/'
  res.locals.currentYear ||= new Date().getFullYear()

  const status = error.status || 500
  const view = status === 403 ? 'errors/403' : status === 404 ? 'errors/404' : 'errors/500'
  return res.status(status).render(view, {
    pageTitle: status === 403 ? 'Acesso não autorizado' : status === 404 ? 'Página não encontrada' : 'Não foi possível concluir',
    description: status < 500 && error.message ? error.message : 'Ocorreu um erro inesperado. Tente novamente em alguns instantes.',
  })
}

module.exports = { notFound, errorHandler }
