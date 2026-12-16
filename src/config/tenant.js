const DEFAULT_TENANT_ID = '00000000-0000-4000-8000-000000000001'

const DEFAULT_BRANDING = Object.freeze({
  applicationName: 'vemDeco',
  shortName: 'vemDeco',
  logoUrl: '/img/vemdeco-plataforma-digital-logo.png',
  logoDarkUrl: '/img/vem-deco-plataforma-digital-logo.png',
  faviconUrl: '/img/favicon.ico',
  primaryColor: '#0b2b40',
  secondaryColor: '#163f55',
  accentColor: '#f5a623',
  backgroundColor: '#ffffff',
  surfaceColor: '#f3f7f8',
  textColor: '#102f41',
  sidebarBackgroundColor: '#0b2b40',
  sidebarTextColor: '#ffffff',
  loginBackgroundUrl: null,
  supportEmail: 'atendimento@vemdeco.com.br',
  supportPhone: null,
  websiteUrl: null,
})

const MODULE_REGISTRY = Object.freeze({
  dashboard: { name: 'Painel', permission: 'dashboard.read', paths: ['/dashboard'] },
  listings: { name: 'Anúncios', permission: 'listings.read', paths: ['/meus-anuncios', '/anuncios/novo'] },
  interests: { name: 'Interesses', permission: 'interests.read', paths: ['/interesses'] },
  orders: { name: 'Pedidos', permission: 'orders.read', paths: ['/minhas-compras'] },
})

const ROLE_PERMISSIONS = Object.freeze({
  MEMBER: [
    'dashboard.read',
    'listings.read', 'listings.create', 'listings.update', 'listings.delete',
    'interests.read', 'interests.create',
    'orders.read', 'orders.create',
  ],
  MANAGER: [
    'dashboard.read',
    'listings.read', 'listings.create', 'listings.update', 'listings.delete',
    'interests.read', 'interests.create', 'interests.manage',
    'orders.read', 'orders.create', 'orders.manage',
    'tenant.users.read', 'tenant.users.manage', 'tenant.products.manage',
  ],
  ADMIN: ['*'],
})

module.exports = { DEFAULT_TENANT_ID, DEFAULT_BRANDING, MODULE_REGISTRY, ROLE_PERMISSIONS }
