# Deploy no Dokploy — prompt para o agente

Copie **tudo o que está dentro do bloco abaixo** e cole numa sessão do Claude que tenha o **MCP do Dokploy** conectado.
Antes, preencha os campos marcados com `⟨…⟩` (ou deixe-os em branco: o agente perguntará).

> Não cole senhas no chat. O agente gera o `JWT_SECRET` e a senha do banco sozinho. Informe só o e-mail do admin. A senha inicial do admin pode ser gerada pelo agente; troque-a depois em **Minha conta**.

---

```text
Você vai publicar o sistema "Vogel RH" (site institucional + página Trabalhe Conosco + teste DISC +
painel administrativo de RH) na minha VPS usando EXCLUSIVAMENTE as ferramentas do MCP do Dokploy.
Trabalhe de forma autônoma, mas siga as regras de segurança no fim deste texto.

DADOS
- Repositório GitHub: MarcelFMartins/VogelAssessoria
- Branch: ⟨main ou claude/loving-archimedes-dupn1r⟩
- Domínio público do site: ⟨vogelassessoria.com.br⟩  (pode haver também ⟨www.vogelassessoria.com.br⟩)
- Projeto do Dokploy onde está o banco: ⟨nome do projeto⟩
- E-mail do primeiro usuário master do painel: ⟨email⟩
- Nome do primeiro usuário master: ⟨Marcel⟩
- Chaves do Cloudflare Turnstile: vou informar quando você pedir (Site Key e Secret Key)

SOBRE A APLICAÇÃO (leia antes de começar)
- É um único container Node 22 construído pelo "Dockerfile" na raiz do repositório (build context ".").
- Escuta na porta 3000. Health check: GET /api/health → {"ok":true} (testa também o banco).
- Rotas: "/" (site), "/trabalhe-conosco" (formulário + teste DISC), "/admin" (painel de RH).
- Os currículos em PDF são gravados DENTRO do banco de dados: a aplicação não precisa de volume.
- Na primeira subida a aplicação cria as tabelas sozinha. Se o banco "vogel_rh" não existir, ela tenta
  criá-lo (CREATE DATABASE) com o usuário informado. Para isso o usuário precisa ter essa permissão.
- Aceita PostgreSQL (postgres://…) ou MySQL/MariaDB (mysql://…). O driver é escolhido pelo
  prefixo da DATABASE_URL.
- Variáveis de ambiente usadas:
    NODE_ENV=production
    PORT=3000
    TRUST_PROXY=1
    PUBLIC_URL=https://⟨domínio⟩
    DATABASE_URL=⟨ver passo 3⟩
    JWT_SECRET=⟨96 caracteres hexadecimais aleatórios, gerados por você⟩
    ADMIN_NAME=⟨nome⟩
    ADMIN_EMAIL=⟨email⟩
    ADMIN_PASSWORD=⟨senha forte gerada por você, mínimo 12 caracteres⟩
    TURNSTILE_SITE_KEY=⟨pedir ao usuário⟩
    TURNSTILE_SECRET_KEY=⟨pedir ao usuário⟩
    JOB_TITLE=Auxiliar Administrativo
    MAX_UPLOAD_MB=10
  Opcionais: DB_SSL=true (só se o banco exigir SSL); DB_AUTO_CREATE=false (desliga a criação
  automática do banco); SESSION_HOURS=12.

PASSO A PASSO

1) Reconhecimento (somente leitura)
   - Liste as ferramentas do MCP disponíveis. Depois liste os projetos e encontre o projeto informado.
   - Liste os serviços desse projeto (applications, compose, databases). Anote nome, appName e status.
   - Descubra também se algum serviço JÁ atende o domínio público (por exemplo, o site estático
     atual). Anote qual é. Não altere nada ainda.

2) Inspecionar o banco (um serviço "compose" dentro do projeto)
   - Abra o compose do banco e leia o docker-compose YAML e as variáveis de ambiente dele.
   - Identifique:
     a) o motor e a versão (postgres, mysql ou mariadb);
     b) o nome do serviço do banco dentro do YAML (ex.: "db", "postgres");
     c) o usuário, a senha e o banco padrão (POSTGRES_USER/POSTGRES_PASSWORD/POSTGRES_DB ou
        MYSQL_ROOT_PASSWORD/MYSQL_USER/MYSQL_PASSWORD/MYSQL_DATABASE). As senhas podem estar no
        .env do compose;
     d) as redes (networks) do serviço do banco;
     e) se o Dokploy usa "Isolated Deployment" nesse compose.
   - Se o banco for um serviço do tipo "Database" do Dokploy, e não um compose: o host interno é o
     appName do serviço, e as credenciais estão no próprio serviço.
   - Me mostre um resumo do que encontrou, SEM exibir senhas.

3) Conectividade e DATABASE_URL
   - As aplicações do Dokploy rodam na rede overlay "dokploy-network". O container da aplicação só
     enxerga o banco se o serviço do banco também estiver nessa rede (ou se o compose estiver em
     "Isolated Deployment" e a aplicação puder ser ligada à mesma rede).
   - Se o serviço do banco JÁ estiver em "dokploy-network": o host é o nome do container. Em compose
     do Dokploy normalmente é "<appName-do-compose>-<serviço>-1"; confira no YAML ou nos detalhes do
     container. Use esse nome, e não só "db", para evitar colisão com outros projetos.
   - Se NÃO estiver: proponha adicionar ao serviço do banco
         networks: [dokploy-network]
     e, no fim do YAML,
         networks:
           dokploy-network:
             external: true
     Mantenha as redes que ele já tiver. Isso exige reimplantar o compose do banco: PEÇA MINHA
     CONFIRMAÇÃO antes de salvar e reimplantar. Os volumes de dados devem ser preservados. Nunca use
     "down -v", nunca remova volumes e nunca troque nomes de volumes.
   - Banco e usuário dedicados (preferível):
       • Se você tiver uma forma de executar SQL no container do banco (terminal ou "docker exec"
         via MCP), crie um usuário "vogel_rh" com uma senha forte gerada por você e um banco
         "vogel_rh" pertencente a esse usuário.
         Postgres:
           CREATE USER vogel_rh WITH PASSWORD '…';
           CREATE DATABASE vogel_rh OWNER vogel_rh;
         MySQL:
           CREATE DATABASE vogel_rh CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
           CREATE USER 'vogel_rh'@'%' IDENTIFIED BY '…';
           GRANT ALL ON vogel_rh.* TO 'vogel_rh'@'%';
       • Se NÃO houver como executar SQL: use o usuário administrador do compose
         (postgres ou root) apontando para o banco "vogel_rh". A aplicação cria esse banco sozinha
         na primeira subida. NUNCA aponte para um banco que já tenha dados de outro sistema.
   - Monte a URL. Use percent-encoding em caracteres especiais da senha (@ : / ? # % etc.):
       Postgres: postgres://USUARIO:SENHA@HOST:5432/vogel_rh
       MySQL:    mysql://USUARIO:SENHA@HOST:3306/vogel_rh

4) Criar a aplicação
   - No mesmo projeto, crie uma Application chamada "vogel-site" (ou reaproveite o serviço que já
     atende o domínio, se for o site estático atual deste mesmo repositório. Nesse caso troque o
     tipo de build para Dockerfile em vez de criar outro).
   - Fonte: GitHub, repositório MarcelFMartins/VogelAssessoria, branch informada, build path "/".
   - Build type: Dockerfile; Dockerfile path: "Dockerfile"; Docker context path: ".".
   - Ative o auto deploy (deploy a cada push na branch), se disponível.
   - Variáveis de ambiente: todas as listadas acima. Gere JWT_SECRET e ADMIN_PASSWORD com
     aleatoriedade criptográfica. Peça as duas chaves do Turnstile ao usuário. Se ele ainda não
     tiver as chaves, deixe-as vazias (o sistema sobe em modo de teste) e avise que isso é provisório.

5) Domínio e HTTPS
   - Adicione o domínio público à aplicação: porta do container 3000, path "/", HTTPS ligado,
     certificado Let's Encrypt. Faça o mesmo para o "www", se existir.
   - Se o domínio estava em outro serviço (o site antigo), remova-o de lá SÓ DEPOIS de a nova
     aplicação estar saudável (passo 6), para não derrubar o site. Peça confirmação antes de remover.
   - Lembre o usuário de que o DNS (Cloudflare) deve apontar o domínio para o IP da VPS. Se o proxy
     laranja da Cloudflare estiver ligado, o modo SSL deve ser "Full (strict)".

6) Deploy e verificação
   - Dispare o deploy e acompanhe os logs de build e de runtime até o fim.
   - O log de runtime deve mostrar "[vogel] Servidor ouvindo na porta 3000 (pg|mysql2)" e
     "Usuário master inicial criado: …". Avisos "[vogel] AVISO:" explicam configurações faltando.
   - Se aparecer "Banco indisponível", corrija host, credenciais ou rede (passo 3) e reimplante.
   - Verifique por HTTP:
       https://⟨domínio⟩/api/health          → {"ok":true}
       https://⟨domínio⟩/                     → site
       https://⟨domínio⟩/trabalhe-conosco     → formulário com o desafio da Cloudflare
       https://⟨domínio⟩/admin/               → tela de login
       https://⟨domínio⟩/api/public/config    → "turnstileSiteKey" deve ser a chave real, não a de
                                                 teste 1x00000000000000000000AA

7) Backup
   - Garanta um backup diário do banco "vogel_rh" (backups do Dokploy para destino S3, se houver;
     senão, um agendamento com pg_dump/mysqldump). Os currículos estão dentro do banco, então o
     backup do banco cobre tudo.

8) Relatório final para mim
   - URL do site e do painel (/admin), e-mail do master, senha inicial gerada (só nesta resposta
     final, com a recomendação de trocá-la em "Minha conta"), host interno e nome do banco usados,
     o que foi alterado no compose do banco (se algo foi), status do health check, pendências
     (ex.: chaves Turnstile ou DNS).

REGRAS DE SEGURANÇA
- Nada destrutivo sem a minha confirmação explícita: não apague serviços, bancos, volumes ou
  domínios, e não reimplante o compose do banco sem eu aprovar.
- Não exiba senhas nem a DATABASE_URL completa nos resumos intermediários.
- Não use o mesmo banco de outro sistema. As tabelas desta aplicação se chamam users, candidates,
  files, notes e activity, nomes que podem colidir. Use sempre um banco próprio, "vogel_rh".
- Se algo divergir deste roteiro (outra versão do Dokploy, ferramentas com outros nomes), adapte-se
  usando as ferramentas equivalentes e me explique a decisão.
```

---

## Depois do deploy

- **Usuários**: entre em `/admin` → **Usuários** para criar os outros acessos. Todos são master.
- **Turnstile**: em dash.cloudflare.com, vá em **Turnstile → Add widget**. Hostname é o seu domínio, e o modo *Managed*. Copie a Site Key e a Secret Key para as variáveis da aplicação e reimplante.
- **Atualizações**: com o auto deploy ligado, cada push na branch publica sozinho. Sem ele, clique em *Deploy* no Dokploy.
- **Senha esquecida**: no terminal do container rode `cd server && npm run create-admin -- "Nome" email@dominio "nova-senha"`. O comando cria ou redefine o usuário.
