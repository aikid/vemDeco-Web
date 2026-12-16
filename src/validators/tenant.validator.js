const { z } = require('zod')

const color = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, 'Use uma cor hexadecimal no formato #RRGGBB.')
const optionalColor = z.union([color, z.literal('')]).transform((value) => value || null)
const optionalText = (max) => z.string().trim().max(max).optional().default('').transform((value) => value || null)
const optionalAsset = z.string().trim().max(1000).optional().default('').refine(
  (value) => !value || value.startsWith('/') || /^https:\/\//i.test(value),
  'Use um caminho interno ou uma URL HTTPS.',
).transform((value) => value || null)

const tenantSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().toLowerCase().min(2).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use letras minúsculas, números e hífens.'),
  description: optionalText(500),
  isActive: z.union([z.literal('on'), z.literal('true')]).optional().transform(Boolean),
  whiteLabelEnabled: z.union([z.literal('on'), z.literal('true')]).optional().transform(Boolean),
  applicationName: optionalText(120),
  shortName: optionalText(40),
  logoUrl: optionalAsset,
  logoDarkUrl: optionalAsset,
  faviconUrl: optionalAsset,
  primaryColor: optionalColor,
  secondaryColor: optionalColor,
  accentColor: optionalColor,
  backgroundColor: optionalColor,
  surfaceColor: optionalColor,
  textColor: optionalColor,
  sidebarBackgroundColor: optionalColor,
  sidebarTextColor: optionalColor,
  supportEmail: z.union([z.string().trim().email().max(254), z.literal('')]).optional().default('').transform((value) => value || null),
  supportPhone: optionalText(30),
  websiteUrl: z.union([z.string().trim().url().max(1000), z.literal('')]).optional().default('').transform((value) => value || null),
  moduleKeys: z.union([z.array(z.string()), z.string().transform((value) => [value])]).optional().default([]),
})

const tenantUserSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  role: z.enum(['MEMBER', 'MANAGER', 'ADMIN']),
})

const tenantProductSchema = z.object({ listingId: z.string().uuid() })
const productUserSchema = z.object({ email: z.string().trim().toLowerCase().email().max(254) })

module.exports = { tenantSchema, tenantUserSchema, tenantProductSchema, productUserSchema }
