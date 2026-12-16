# Arquitetura White Label Multi-Tenant

## Visão geral

A aplicação usa uma única base de código, um único deployment e um banco PostgreSQL compartilhado com isolamento lógico por `tenantId`. O tenant ativo é resolvido no backend em todas as requisições e nunca é aceito diretamente como prova de autorização.

O contexto efetivo contém:

- tenant ativo;
- identidade visual com fallback seguro;
- módulos globais ativos e habilitados para o tenant;
- permissões derivadas do papel no tenant;
- tenants que o usuário está autorizado a selecionar.

## Relacionamentos

```mermaid
erDiagram
  User ||--o{ TenantUser : memberships
  Tenant ||--o{ TenantUser : users
  Tenant ||--|| TenantBranding : branding
  Tenant ||--o{ TenantModule : enables
  Module ||--o{ TenantModule : catalog
  Tenant ||--o{ Listing : owns
  Tenant ||--o{ ListingInterest : scopes
  Tenant ||--o{ CheckoutOrder : scopes
  Tenant ||--o{ TenantProduct : offers
  Listing ||--o{ TenantProduct : availability
  TenantProduct ||--o{ TenantProductUser : authorizes
  User ||--o{ TenantProductUser : consumes
  Tenant ||--o{ AuditLog : audits
  User ||--o{ AuditLog : performs
```

`Listing.tenantId` representa propriedade. `TenantProduct` representa disponibilidade em outro contexto. `TenantProductUser` representa autorização individual de consumo. Uma associação de produto não concede administração do tenant.

## Resolução de contexto

1. A sessão identifica o usuário.
2. `resolveTenant` consulta vínculos ativos e autorizações de produto.
3. Um vínculo marcado como padrão é priorizado.
4. Com um único contexto, ele é selecionado automaticamente.
5. Com múltiplos contextos sem padrão, o usuário deve selecionar um.
6. A seleção enviada é novamente validada no backend e persistida na sessão.
7. Tenant ou vínculo desativado deixa de ser aceito na requisição seguinte.

Endpoint de contexto: `GET /api/me/context`.

Troca validada: `POST /contexto/tenant`.

## Módulos e permissões

Módulos reais cadastrados:

- `dashboard`;
- `listings`;
- `interests`;
- `orders`.

O acesso exige tenant ativo, módulo global ativo, módulo habilitado no tenant e permissão efetiva. Os mesmos guards protegem o menu e as rotas do backend.

Papéis no tenant:

- `MEMBER`: uso normal, anúncios próprios, interesses e pedidos;
- `MANAGER`: permissões operacionais e gestão de usuários permitida;
- `ADMIN`: todas as permissões do tenant;
- `User.role = ADMIN`: administrador global da plataforma.

## Identidade visual

O branding é carregado antes da renderização EJS. `/theme.css` entrega design tokens específicos da sessão sem cache compartilhado. Valores ausentes ou inválidos usam os tokens originais da vemDeco. URLs aceitas devem ser caminhos internos ou HTTPS; CSS, HTML e JavaScript arbitrários não são armazenados.

## Administração global

Área: `/admin/tenants`.

Permite:

- cadastrar e editar tenants;
- ativar/desativar tenant e White Label;
- configurar nome, logo, favicon, cores e contato;
- habilitar/desabilitar módulos;
- vincular e desativar usuários;
- definir papel por tenant;
- associar e desativar produtos;
- autorizar consumidores por produto.

Alterações administrativas e trocas de contexto geram `AuditLog` sem senhas ou tokens.

Administradores e gestores do próprio tenant usam `/configuracoes/organizacao`. Eles podem gerenciar vínculos e consumidores dentro do tenant ativo, mas não podem liberar módulos, editar outros tenants ou alterar configurações globais.

## Migration

Migration criada:

`prisma/migrations/20261216120000_add_multitenancy_white_label/migration.sql`

Ela é aditiva, cria o tenant padrão, habilita os módulos atuais, vincula usuários existentes e faz backfill de anúncios, interesses e pedidos. Nenhum registro existente é excluído.

Antes de aplicar:

1. faça backup do banco;
2. valide que o ambiente não é produção ou siga a janela de mudança aprovada;
3. execute `npm run db:deploy`;
4. execute `npm run db:seed` somente em desenvolvimento/teste;
5. reinicie a aplicação.

Rollback: restaurar o backup é a estratégia recomendada após haver escrita multi-tenant. Remover somente as tabelas/colunas novas descartaria associações e auditoria criadas após a migração.

## Dados de demonstração

O seed cria:

- sistema padrão vemDeco;
- Empresa Azul, com marca azul e módulos `dashboard`, `listings`, `orders`;
- Empresa Verde, com marca verde e módulos `dashboard`, `listings`, `interests`.

Credenciais exclusivas para desenvolvimento/teste, todas com a senha `VemDeco@2026`:

- administrador global: `admin@vemdeco.test`;
- administrador Empresa Azul: `admin.azul@vemdeco.test`;
- administrador Empresa Verde: `admin.verde@vemdeco.test`;
- consumidor com acesso por produto a dois tenants: `consumidor.multi@vemdeco.test`.

Nunca execute o seed de demonstração como estratégia de provisionamento de produção.

## Provisionar um novo cliente

1. Entre com um administrador global.
2. Acesse `/admin/tenants` e selecione **Novo cliente**.
3. Defina slug, identidade e módulos liberados.
4. Vincule contas existentes e escolha seus papéis.
5. Associe produtos e, quando necessário, autorize consumidores individualmente.
6. Teste o login e o acesso direto às rotas antes da liberação.

Não é necessário alterar código ou realizar novo deploy para essas operações.

## Segurança e limitações conhecidas

- O isolamento principal é aplicado nos repositories e guards. Row-Level Security do PostgreSQL ainda não foi ativado; pode ser adotado como defesa adicional.
- O logo é selecionado por caminho interno ou URL HTTPS. Upload dedicado de ativos de marca para armazenamento privado ainda não foi implementado.
- Não há cache de configuração em memória. O banco é consultado a cada requisição autenticada para refletir desativações imediatamente.
- Domínios, subdomínios, assinatura, limites, e-mails e integrações específicas por tenant permanecem fora desta fase.
