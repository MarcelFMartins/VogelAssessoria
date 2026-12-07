# Deploy: backend no Dokploy + site na Vercel

## Arquitetura

```
Vercel  (vogelassessoriacontabil.com, branch main)
 ├─ /                    site institucional (estático)
 ├─ /trabalhe-conosco    formulário + teste DISC → chama a API em rh.vogelassessoriacontabil.com (CORS)
 └─ /admin               redireciona para https://rh.vogelassessoriacontabil.com/admin/

Dokploy (rh.vogelassessoriacontabil.com, container Node a partir do Dockerfile)
 ├─ /api/public/*        recebe candidaturas, currículos e respostas do DISC
 ├─ /api/admin/*         API do painel (cookie de sessão, mesmo domínio do painel)
 ├─ /admin               painel de RH + relatórios
 └─ banco                compose PostgreSQL/MySQL já existente no projeto (banco "vogel_rh")
```

- **Vercel**: publica só os arquivos estáticos. O `.vercelignore` tira `server/`, `admin/` e os arquivos de deploy, e o `vercel.json` cuida das URLs limpas e do redirecionamento de `/admin`.
- **Endereço da API**: o subdomínio `rh.vogelassessoriacontabil.com` está definido em dois lugares. Um é a meta `vogel-api` em `trabalhe-conosco.html`, o outro é o `vercel.json`. Se quiser outro subdomínio, troque nos dois.

## O que você faz antes (fora do Dokploy)

1. **DNS do subdomínio** (Cloudflare ou onde estiver o DNS): crie um registro `A` para `rh` apontando para o IP da VPS. Se usar o proxy laranja da Cloudflare, deixe o SSL em *Full (strict)*.
2. **Cloudflare Turnstile**: em dash.cloudflare.com, vá em **Turnstile → Add widget**, modo *Managed*. Em hostnames, coloque `vogelassessoriacontabil.com`, `www.vogelassessoriacontabil.com` e `rh.vogelassessoriacontabil.com`. Guarde a Site Key e a Secret Key.
3. **Vercel**: confira se a *Production Branch* do projeto é `main`. Ela já publica sozinha a cada push.

## Prompt para a IA com o MCP do Dokploy

Copie o bloco abaixo e cole numa sessão do Claude com o MCP do Dokploy conectado. Antes, preencha os campos `⟨…⟩`.

> Não cole senhas no chat. O agente gera a senha do banco, o `JWT_SECRET` e a senha inicial do admin. As chaves do Turnstile, informe só quando ele pedir.

```text
Você vai publicar o BACKEND do sistema "Vogel RH" (API + painel administrativo de RH) na minha VPS
usando as ferramentas do MCP do Dokploy. O site público já está na Vercel e vai chamar essa API.
Trabalhe de forma autônoma, mas siga as REGRAS DE SEGURANÇA do fim.

DADOS
- Repositório GitHub: MarcelFMartins/VogelAssessoria — branch: main
- Domínio do backend (API + painel): rh.vogelassessoriacontabil.com
- Site público (Vercel): https://vogelassessoriacontabil.com e https://www.vogelassessoriacontabil.com
- Projeto do Dokploy onde está o banco (um serviço compose): ⟨nome do projeto⟩
- Primeiro usuário master do painel: nome ⟨Marcel⟩, e-mail ⟨email⟩
- Chaves do Cloudflare Turnstile: peça para mim quando chegar o momento

SOBRE A APLICAÇÃO
- Um único container Node 22, construído pelo "Dockerfile" na raiz do repositório (contexto ".").
- Porta 3000. Health check: GET /api/health → {"ok":true} (também testa o banco).
- Currículos em PDF ficam DENTRO do banco: a aplicação não precisa de volume.
- Na primeira subida cria as tabelas sozinha. Se o banco "vogel_rh" não existir, tenta criá-lo
  (CREATE DATABASE) com o usuário informado na URL.
- Aceita PostgreSQL (postgres://…) ou MySQL/MariaDB (mysql://…). O driver é escolhido pelo
  prefixo da DATABASE_URL.

VARIÁVEIS DE AMBIENTE DA APLICAÇÃO
  NODE_ENV=production
  PORT=3000
  TRUST_PROXY=1
  PUBLIC_URL=https://vogelassessoriacontabil.com
  ALLOWED_ORIGINS=https://vogelassessoriacontabil.com,https://www.vogelassessoriacontabil.com,https://*.vercel.app
  DATABASE_URL=⟨montada no passo 3⟩
  JWT_SECRET=⟨96 caracteres hexadecimais aleatórios gerados por você⟩
  ADMIN_NAME=⟨nome⟩
  ADMIN_EMAIL=⟨email⟩
  ADMIN_PASSWORD=⟨senha forte gerada por você, mínimo 16 caracteres⟩
  TURNSTILE_SITE_KEY=⟨pedir ao usuário⟩
  TURNSTILE_SECRET_KEY=⟨pedir ao usuário⟩
  JOB_TITLE=Auxiliar Administrativo
  MAX_UPLOAD_MB=10
  (PUBLIC_URL é o site da Vercel: é usado nos links do teste DISC enviados aos candidatos.
   ALLOWED_ORIGINS libera o CORS só para o site e para os previews da Vercel.
   Opcionais: DB_SSL=true se o banco exigir SSL; DB_AUTO_CREATE=false para não criar o banco.)

PASSO A PASSO

1) Reconhecimento (somente leitura)
   - Liste as ferramentas do MCP. Depois liste os projetos e abra o projeto informado.
   - Liste os serviços do projeto (applications, compose, databases), com nome, appName e status.
   - Verifique se já existe algum serviço usando o domínio rh.vogelassessoriacontabil.com.

2) Inspecionar o banco (compose dentro do projeto)
   - Leia o docker-compose YAML e as variáveis/.env do compose. Identifique:
     a) o motor e a versão (postgres, mysql ou mariadb);
     b) o nome do serviço do banco no YAML;
     c) o usuário, a senha e o banco padrão (POSTGRES_USER/POSTGRES_PASSWORD/POSTGRES_DB ou
        MYSQL_ROOT_PASSWORD/MYSQL_USER/MYSQL_PASSWORD);
     d) as redes do serviço e se o compose usa "Isolated Deployment".
   - Se, em vez de compose, for um serviço "Database" do Dokploy: o host interno é o appName dele.
   - Me mostre um resumo SEM exibir senhas.

3) Conectividade e DATABASE_URL
   - As Applications do Dokploy ficam na rede overlay "dokploy-network". O banco precisa estar
     nessa rede para ser alcançado.
   - Se o serviço do banco JÁ estiver em "dokploy-network": o host é o nome do container
     (geralmente "<appName-do-compose>-<serviço>-1"; confirme nos detalhes). Prefira esse nome a
     um nome genérico como "db", para evitar colisão com outros projetos.
   - Se NÃO estiver: proponha adicionar ao serviço do banco
         networks: [dokploy-network]
     e, no fim do YAML,
         networks:
           dokploy-network:
             external: true
     Mantenha as redes que ele já tem. Isso exige reimplantar o compose do banco: PEÇA MINHA
     CONFIRMAÇÃO antes. Preserve os volumes: nada de "down -v", de remover volumes ou de
     renomear volumes.
   - Banco e usuário dedicados (preferível): se houver como executar SQL no container do banco,
     crie o usuário "vogel_rh" com senha forte gerada por você e o banco "vogel_rh" pertencente a ele.
       Postgres:
         CREATE USER vogel_rh WITH PASSWORD '…';
         CREATE DATABASE vogel_rh OWNER vogel_rh;
       MySQL:
         CREATE DATABASE vogel_rh CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
         CREATE USER 'vogel_rh'@'%' IDENTIFIED BY '…';
         GRANT ALL ON vogel_rh.* TO 'vogel_rh'@'%';
     Se não houver como executar SQL, use o usuário administrador do compose apontando para o banco
     "vogel_rh" (a aplicação o cria). NUNCA aponte para um banco com dados de outro sistema.
   - URL, com percent-encoding nos caracteres especiais da senha:
       postgres://USUARIO:SENHA@HOST:5432/vogel_rh   ou   mysql://USUARIO:SENHA@HOST:3306/vogel_rh

4) Criar a aplicação
   - No mesmo projeto, crie a Application "vogel-rh".
   - Fonte: GitHub, MarcelFMartins/VogelAssessoria, branch main, build path "/".
   - Build type: Dockerfile; Dockerfile path "Dockerfile"; Docker context ".".
   - Ative o auto deploy a cada push, se existir.
   - Salve todas as variáveis de ambiente listadas acima. Peça as chaves do Turnstile. Se eu ainda
     não as tiver, deixe-as vazias: o sistema sobe em modo de teste. Avise que isso é provisório.

5) Domínio
   - Adicione rh.vogelassessoriacontabil.com à aplicação: porta 3000, path "/", HTTPS, Let's Encrypt.
   - Lembre-me de que o registro DNS "rh" (tipo A) precisa apontar para o IP da VPS. Se o
     certificado falhar por falta de DNS, me avise e continue o resto.

6) Deploy e verificação
   - Faça o deploy e acompanhe os logs até o fim. O esperado é ver:
       "[vogel] Servidor ouvindo na porta 3000 (pg|mysql2)"
       "[vogel] Usuário master inicial criado: …"
     Linhas "[vogel] AVISO:" indicam configuração faltando.
     Se aparecer "Banco indisponível", revise host, credenciais e rede (passo 3) e reimplante.
   - Teste:
       https://rh.vogelassessoriacontabil.com/api/health        → {"ok":true}
       https://rh.vogelassessoriacontabil.com/api/public/config → turnstileTestMode false (com as chaves reais)
       https://rh.vogelassessoriacontabil.com/admin/            → tela de login
     E o CORS do site da Vercel:
       curl -s -D - -o /dev/null -H "Origin: https://vogelassessoriacontabil.com" https://rh.vogelassessoriacontabil.com/api/public/config
       → deve conter "Access-Control-Allow-Origin: https://vogelassessoriacontabil.com"

7) Backup
   - Configure um backup diário do banco "vogel_rh" (backups do Dokploy para destino S3, ou um
     agendamento com pg_dump/mysqldump). Os currículos estão no banco, então esse backup cobre tudo.

8) Relatório final
   - Informe:
     • URLs: painel https://rh.vogelassessoriacontabil.com/admin e atalho https://vogelassessoriacontabil.com/admin;
     • e-mail do master e senha inicial gerada (só nesta mensagem final; recomende trocar em
       "Minha conta");
     • host e banco usados, sem a senha;
     • o que mudou no compose do banco, se mudou algo;
     • resultado dos testes;
     • pendências (DNS, chaves do Turnstile).

REGRAS DE SEGURANÇA
- Nada destrutivo sem minha confirmação explícita: não apague serviços, bancos, volumes ou domínios,
  e não reimplante o compose do banco sem eu aprovar.
- Não exiba senhas nem a DATABASE_URL completa nos resumos intermediários.
- Use sempre um banco próprio ("vogel_rh"). As tabelas users, candidates, files, notes e activity
  podem colidir com outro sistema.
- Se as ferramentas do MCP tiverem outros nomes ou a versão do Dokploy for diferente, use as
  equivalentes e explique a decisão.
```

## Depois do deploy

- **Testar o fluxo**: abra `https://vogelassessoriacontabil.com/trabalhe-conosco`, envie uma candidatura de teste e veja-a aparecer no painel.
- **Usuários**: em `/admin` → **Usuários** você cria os outros acessos. Todos são master.
- **Senha esquecida**: no terminal do container rode `cd server && npm run create-admin -- "Nome" email@dominio "nova-senha"`.
- **Atualizações**: um push na `main` publica o site na Vercel e, com o auto deploy ligado, o backend no Dokploy.
