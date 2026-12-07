# Vogel Assessoria — site + Trabalhe Conosco + Painel RH

| Rota | O que é |
|---|---|
| `/` | Site institucional |
| `/trabalhe-conosco` | Formulário de candidatura (nome, celular, e-mail, currículo PDF, Cloudflare Turnstile), seguido do teste DISC passo a passo em um modal |
| `/admin` | Mini ERP de RH: candidatos, currículos com pré-visualização, teste DISC, avaliação, SWOT, comparativos, relatórios, usuários |
| `/admin/relatorio.html?id=N` | Relatório gerencial completo (ou `&tipo=devolutiva`) pronto para salvar em PDF |

## Metodologia (Padrão Vogel DISC v1.0)

- Há 16 perguntas com gabarito fixo. Cada resposta vale 1 ponto (6,25%).
- **Matheus (CD)** e **Monica (DSC)** são a base fixa de comparação de todo relatório. Junto deles entram a média da gestão, a referência ilustrativa da vaga e os demais candidatos (aderência, percentil e ranking).
- O código das regras fica em `js/disc-core.js`, compartilhado entre o navegador e o servidor. As análises (pontos fortes, SWOT, sinergias, liderança, treinamento) ficam em `admin/js/analysis.js`.

## Estrutura

```
index.html, trabalhe-conosco.html, css/, js/, assets/   → páginas públicas
admin/                                                 → painel (SPA em JS puro) + relatório
server/                                                → API Node/Express (knex: PostgreSQL ou MySQL)
Dockerfile, docker-compose.yml, .env.example            → execução e deploy
DEPLOY_DOKPLOY.md                                      → prompt para publicar no Dokploy via MCP
```

## Rodar localmente

Com Docker:

```bash
docker compose up --build
```

Acesse http://localhost:3000. No painel, entre em `/admin` com `admin@local.test` / `admin-local-123`.

Sem Docker (precisa de PostgreSQL ou MySQL):

```bash
cd server && npm install
```

```bash
DATABASE_URL=postgres://usuario:senha@localhost:5432/vogel_rh ADMIN_EMAIL=voce@exemplo.com ADMIN_PASSWORD=uma-senha-forte TURNSTILE_BYPASS_DEV=true npm run dev
```

As variáveis estão documentadas em `.env.example`. Sem as chaves do Turnstile, o sistema usa as chaves de teste da Cloudflare e mostra um aviso no log.

## Deploy

- **Site estático (Vercel, branch `main`)**: `/`, `/trabalhe-conosco`. O `vercel.json` redireciona `/admin` para o backend, e o `.vercelignore` impede que `server/` e `admin/` sejam publicados.
- **Backend (Dokploy, `rh.vogelassessoriacontabil.com`)**: API, painel e relatórios. O formulário da Vercel chama a API por CORS (`ALLOWED_ORIGINS`).

O passo a passo e o prompt para a IA com MCP do Dokploy estão em **[DEPLOY_DOKPLOY.md](DEPLOY_DOKPLOY.md)**.

## Segurança

- **Sessão do painel**: cookie httpOnly com SameSite=strict, mais o cabeçalho anti-CSRF `X-Vogel-Admin`. Trocar a senha invalida as sessões antigas.
- **Uploads**: só PDF (assinatura `%PDF-` verificada no servidor), até `MAX_UPLOAD_MB`, armazenado no banco.
- **Formulário público**: Turnstile validado no servidor, honeypot e limite de 12 envios por hora por IP.
- **Arquivos servidos**: o servidor publica só uma lista fixa de pastas. `server/`, `.env` etc. nunca são expostos.
