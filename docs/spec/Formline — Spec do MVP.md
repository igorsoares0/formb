# Formline — Spec do MVP

Dec 4, 2026 · @igor

## Visão geral

O Formline é um form builder web, para todos os públicos, com formulários bonitos por padrão e respostas ilimitadas em todos os planos. O MVP entrega o ciclo completo: criar, publicar, responder e usar as respostas.

- **Público:** horizontal: criadores, pequenos negócios, agências, times de produto, pesquisadores.
- **Mercado:** global, com o produto em inglês desde o primeiro dia.
- **Posicionamento:** a estética do Typeform e do Flodesk com a simplicidade e a generosidade da Tally e da Youform.
- **Promessa:** qualquer formulário fica lindo em 5 minutos, sem mexer em design.

**Princípios de produto**

1. **Bonito por padrão.** Temas curados tornam difícil deixar um formulário feio.
2. **Começo fácil, do jeito que a pessoa preferir.** Ao criar um formulário, a pessoa escolhe entre template, IA, perguntas coladas ou em branco, todos com o mesmo destaque. Quem começa do zero abre o editor direto, com uma primeira pergunta pronta para editar.
3. **Nunca cobrar por resposta.** O pagamento vem de marca, domínio e recursos avançados.
4. **Rápido para quem responde.** A página pública carrega em menos de 1 s num celular 4G.
5. **O formulário é um JSON.** Um único schema serve o editor, o renderer, a API e a IA.

## Escopo do MVP

O MVP lança com os planos Free e Pro. O Business entra quando white-label e múltiplos workspaces estiverem prontos.

| Área | Dentro do MVP | Fora do MVP (depois) |
| --- | --- | --- |
| Conta | Login por link mágico e Google, workspace pessoal, convite de até 3 membros | Vários workspaces, SSO, 2FA |
| Criação | Editor visual, 14 tipos de campo, \~20 templates, gerar com IA, colar perguntas | Importar de Typeform/Google Forms, edição por chat com IA |
| Lógica | Pular perguntas, vários finais, variáveis e cálculos, recall, campos ocultos | Mapa visual de fluxo |
| Design | 8 temas curados (4 no Free), modos conversacional e clássico, imagem por pergunta | Tema a partir da URL da marca, CSS customizado |
| Publicação | Link público, embed inline, popup, QR code, abrir/fechar por data, limite de respostas | Domínio próprio, senha, slider lateral |
| Respostas | Tabela, detalhe, filtros simples, export CSV, exclusão, respostas parciais e funil (Pro) | Gráficos por pergunta, resumo com IA, tags |
| Notificações | E-mail ao dono por resposta, confirmação ao respondente (Pro) | Resumo diário, Slack |
| Integrações | Webhook assinado | Google Sheets, Notion, Slack, Mailchimp, HubSpot, Zapier/Make, API pública |
| Cobrança | Paddle: Free e Pro, mensal e anual, preço de fundador | Plano Business |
| Idioma | App em inglês; interface do respondente em inglês, português e espanhol | Formulários multi-idioma, app traduzido |

Ficam fora do MVP também: pagamentos no formulário, assinatura, agendamento, matriz, ranking, teste A/B e white-label.

## Usuários e fluxos principais

São três papéis e cinco fluxos. A meta do onboarding é o primeiro formulário publicado com uma resposta.

| Papel | Quem é | O que faz |
| --- | --- | --- |
| Dono | Quem cria a conta e paga | Tudo, inclusive cobrança e membros |
| Membro | Convidado pelo dono (Pro) | Cria, edita e publica forms, vê respostas; sem acesso à cobrança |
| Respondente | Qualquer pessoa com o link, sem conta | Preenche e envia o formulário |

**1. Onboarding**

1. A pessoa entra com Google ou link mágico e o workspace pessoal é criado automaticamente.
2. Responde uma pergunta opcional: para que vai usar o Formline. A resposta ordena os templates sugeridos.
3. Escolhe como começar: template, descrever para a IA, colar perguntas ou em branco.
4. Cai no editor com o formulário já montado.

**2. Criar e publicar**

1. Edita as perguntas direto no canvas e adiciona blocos com `/` ou com o botão +.
2. Escolhe um tema e o modo (conversacional ou clássico).
3. Configura a lógica nas perguntas que precisam.
4. Testa no preview (desktop e mobile).
5. Clica em Publicar: nasce uma versão congelada e o link fica ativo.
6. Copia o link, o código de embed ou o QR code.

**3. Responder**

1. O respondente abre o link e vê a tela de boas-vindas, se houver.
2. Responde pergunta a pergunta; a lógica decide a próxima.
3. Cada passo salva uma resposta parcial.
4. Ao chegar a um final, a resposta é enviada, validada no servidor e o final é exibido (ou redireciona).

**4. Ver e usar as respostas**

1. O dono recebe um e-mail por resposta (pode desligar).
2. Abre a aba Respostas: tabela, detalhe de cada resposta, filtros por data e status.
3. Exporta CSV ou recebe tudo via webhook.

**5. Upgrade**

1. A pessoa esbarra num recurso Pro (remover selo, tema premium, parciais, membros) e vê o aviso com o benefício.
2. Abre o checkout do Paddle (overlay), mensal ou anual.
3. O webhook do Paddle ativa o plano; o recurso libera na hora, sem recarregar.

## Funcionalidades

Cada área abaixo descreve o comportamento esperado no MVP. O que é exclusivo do Pro está marcado.

### Conta e workspace

- Login por link mágico (Resend) e Google OAuth. Sem senha no MVP.
- Cada conta nasce com um workspace pessoal; todos os dados pertencem ao workspace.
- **Pro:** convidar até 3 membros por e-mail; papéis Dono e Membro.
- Configurações: nome do workspace, e-mail de notificação, exclusão da conta (apaga forms e respostas em até 30 dias).

### Painel

- Lista de formulários com nome, status (rascunho, publicado, fechado), número de respostas e última resposta.
- Ações: criar, duplicar, renomear, mover para lixeira (restaurável por 30 dias), abrir respostas.
- Busca por nome e ordenação por data.

### Editor

- Canvas que mostra o formulário real; o texto é editado clicando nele.
- Barra lateral esquerda com a lista de blocos (arrastar para reordenar); painel direito com as propriedades do bloco selecionado.
- Inserir bloco com `/` ou botão +; duplicar e excluir com atalhos.
- Salvamento automático a cada alteração (debounce de 1 s) e desfazer/refazer ilimitado na sessão.
- Rascunho separado da versão publicada; o botão Publicar mostra se há alterações não publicadas.
- Preview desktop/mobile e modo "testar como respondente" (não conta nas respostas).
- Configurações do form: modo, barra de progresso, botão voltar, idioma da interface, data de fechamento, limite de respostas, mensagem de formulário fechado.

### Tipos de campo

| Tipo | Resposta salva | Opções principais | Validação |
| --- | --- | --- | --- |
| Texto curto | texto | placeholder, mín./máx. de caracteres | obrigatório, tamanho |
| Texto longo | texto | placeholder, máx. de caracteres | obrigatório, tamanho |
| E-mail | texto | placeholder | formato |
| Telefone | texto | placeholder | formato internacional |
| Número | número | mín., máx. | numérico, faixa |
| URL | texto | placeholder | http/https |
| Múltipla escolha | id(s) da opção | uma ou várias, imagem por opção, ordem aleatória, mín./máx. de seleções | opção existente, contagem |
| Dropdown | id da opção | busca embutida | opção existente |
| Sim/Não | booleano | — | — |
| Avaliação | inteiro 1–N | 3 a 10 passos, ícone estrela/coração/polegar | faixa |
| Escala / NPS | inteiro | início 0 ou 1, fim 2–10, rótulos das pontas | faixa |
| Data | AAAA-MM-DD | — | data válida |
| Upload de arquivo | id do arquivo | tipos aceitos, tamanho máx. (10 MB Free, 1 GB Pro) | tipo e tamanho |
| Bloco de texto | — | texto do botão, imagem ou vídeo | — |

Todo bloco tem título com recall, descrição opcional, obrigatório sim/não e mídia opcional (imagem ou vídeo).

### Lógica

- Regras por bloco, avaliadas ao sair dele: condições (todas ou qualquer uma) e, se baterem, ações em variáveis e/ou um pulo.
- Operadores: igual, diferente, contém, não contém, maior, maior ou igual, menor, menor ou igual, vazio, preenchido.
- Pulos só para a frente (para um bloco ou um final); loops são recusados ao salvar.
- Variáveis numéricas com ações somar, subtrair e definir: servem para quiz e orçamento.
- Vários finais; sem regra, segue para o próximo bloco e, depois do último, para o primeiro final.
- Recall no texto: `{{field:id}}`, `{{var:id}}`, `{{hidden:nome}}`.
- Campos ocultos lidos da URL (ex.: `utm_source`, `email`) e salvos com a resposta.
- No editor, cada regra aparece como frase: "Se **Orçamento** for **menor que 1000**, pular para **Obrigado**".

### Temas e design

- Um tema define: fonte de título e de texto, 6 cores (fundo, texto, secundário, destaque, texto do destaque, superfície), raio dos cantos, estilo dos campos (sublinhado, contorno, preenchido), fundo (cor, gradiente ou imagem com sobreposição) e posição da mídia (acima, à esquerda, à direita).
- 8 temas curados no lançamento: 4 no Free e 8 no Pro.
- Ajustes livres no Pro: trocar cores, fontes (lista curada de \~12) e imagem de fundo; logo no topo do formulário.
- Fontes auto-hospedadas; nenhuma chamada ao Google Fonts.

### Publicação

- URL pública: `formline.to/<slug>` (domínio separado do app, ainda a definir; o slug é aleatório e pode ser editado).
- Embed inline (iframe que ajusta a altura sozinho) e popup acionado por botão, ambos por um script leve.
- QR code em PNG/SVG para download.
- Agendamento de fechamento por data e limite total de respostas.
- Despublicar tira o link do ar sem apagar as respostas.

### Experiência do respondente

- **Conversacional:** uma pergunta por tela, transição vertical suave, barra de progresso, botões voltar/avançar.
- **Clássico:** todas as perguntas numa página, com a lógica mostrando e escondendo blocos.
- Teclado: Enter avança, Shift+Enter quebra linha, letras A–Z escolhem opção, números escolhem nota, S/N no sim/não.
- Escolha única, sim/não, avaliação e escala avançam sozinhas após 0,4 s.
- Erros aparecem embaixo do campo com mensagem clara, no idioma do formulário.
- Selo "Made with Formline" no rodapé (removível no Pro).
- Formulário fechado ou acima do limite mostra a mensagem configurada.

### Respostas

- Tabela com uma coluna por pergunta, paginada (50 por página), ordenada da mais recente.
- Detalhe da resposta: respostas, final atingido, variáveis, campos ocultos, data, duração, dispositivo.
- Filtros: período, status (completa/parcial) e texto.
- Export CSV de todas as respostas ou do filtro atual.
- Excluir respostas individuais ou em lote.
- **Pro:** respostas parciais visíveis e funil de abandono por pergunta (visitas → início → cada pergunta → envio).

### Notificações

- E-mail ao dono a cada resposta completa (liga/desliga por formulário).
- **Pro:** e-mail de confirmação ao respondente com cópia das respostas, quando o form tem um campo de e-mail.
- Remetente `notifications@formline.app` via Resend; o reply-to aponta para o e-mail do dono.

### Integrações

- Webhook por formulário: POST com JSON a cada resposta completa, assinado com HMAC-SHA256 no cabeçalho `Formline-Signature`.
- 5 tentativas com espera crescente (1 min, 5 min, 30 min, 2 h, 12 h) e histórico de entregas visível.
- Botão "enviar teste".

### IA

- Gerar formulário a partir de uma descrição ou de perguntas coladas; o resultado é um JSON validado pelo schema antes de abrir no editor.
- Cotas por mês: Free 5 gerações, Pro 50.
- O usuário sempre revisa no editor; nada é publicado automaticamente.

## Planos, limites e cobrança

O Pro custa $25/mês ou $19/mês no plano anual. Respostas são ilimitadas em todos os planos, e a cobrança é por workspace.

| Recurso | Free | Pro | Business (pós-MVP) |
| --- | --- | --- | --- |
| Preço mensal | $0 | $25 | $69 |
| Preço anual (por mês) | $0 | $19 | $55 |
| Forms e respostas | ilimitados (uso justo) | ilimitados | ilimitados |
| Membros | 1 | até 3 | ilimitados |
| Selo "Made with Formline" | sim | removível | removível |
| Temas | 4 curados | 8 curados + ajustes livres + logo | igual ao Pro |
| Upload por arquivo | 10 MB | 1 GB | 1 GB |
| Armazenamento total | 1 GB | 50 GB | 200 GB |
| Respostas parciais e funil | — | sim | sim |
| Confirmação ao respondente | — | sim | sim |
| Gerações com IA por mês | 5 | 50 | 200 |
| Domínio próprio | — | 1 (quando lançar) | vários |
| White-label total, vários workspaces | — | — | sim |

**Uso justo no Free:** até 60 envios por minuto por formulário e alerta interno acima de 10 mil respostas/mês por workspace, para revisão manual.

**Preço de fundador:** os primeiros 200 assinantes pagam $15/mês no Pro enquanto a assinatura estiver ativa.

**Integração com o Paddle**

- Checkout em overlay (Paddle.js) com `customData.workspaceId`.
- Webhooks verificados por assinatura: `subscription.created`, `subscription.updated`, `subscription.canceled`, `subscription.past_due`, `transaction.completed`.
- A tabela `Subscription` é a única fonte de verdade do plano dentro do app; o app nunca consulta o Paddle na hora de liberar recurso.
- Cancelamento mantém o Pro até o fim do período pago; depois o workspace volta ao Free sem perder dados (o selo volta e os temas Pro viram o tema padrão).
- Portal do cliente do Paddle para trocar cartão, ver faturas e cancelar.
- Antes de pedir aprovação ao Paddle: landing, página de preços, termos, privacidade e política de reembolso publicados.

## Requisitos não funcionais

A página pública do formulário é o ponto mais sensível: ela precisa ser rápida, acessível e resistente a abuso.

| Requisito | Meta no MVP |
| --- | --- |
| Carregamento da página pública | LCP < 1,5 s em celular 4G; JS inicial < 90 KB gzip |
| Resposta do envio | < 300 ms no p95 |
| Salvamento do editor | percebido como instantâneo; nunca perder mais de 1 s de edição |
| Disponibilidade | 99,5% por mês (permite uma VPS única) |
| Backup do banco | diário para o R2, retenção de 30 dias, restauração testada antes do lançamento |
| Acessibilidade | WCAG 2.2 AA na página pública e no editor |
| Navegadores | duas últimas versões de Chrome, Safari, Firefox e Edge; iOS 16+ e Android 10+ |

**Segurança**

- Isolamento por workspace: toda consulta passa por uma Prisma Client Extension que injeta o `workspaceId`; testes automáticos tentam ler dados de outro workspace.
- Sessões em cookie `HttpOnly`, `Secure`, `SameSite=Lax`; proteção CSRF nas mutações.
- Todo texto do usuário renderizado como texto, nunca HTML; links do formulário sempre com `rel="noopener"`.
- Uploads direto para o R2 com URL pré-assinada de 10 minutos; arquivos privados, servidos por link temporário só para membros do workspace.
- Rate limit por IP e por formulário no envio de respostas e no login.
- Segredos só em variáveis de ambiente do Coolify.

**Privacidade (GDPR e LGPD)**

- O Formline é operador dos dados dos respondentes; o cliente é o controlador.
- Publicados no lançamento: termos de uso, política de privacidade, política de reembolso, política de uso aceitável, DPA e lista de subprocessadores (Hetzner, Cloudflare, Resend, Paddle, provedor de IA).
- Exclusão de conta apaga dados em até 30 dias, inclusive dos backups ao fim da retenção.
- IP do respondente guardado só como hash, para rate limit e anti-spam.

**Anti-abuso**

- Formulários públicos num domínio separado do app (`formline.to` ou similar), para que uma denúncia de phishing não derrube o app.
- No Free, campos com rótulos como senha, CVV ou número de cartão são bloqueados.
- Fila de revisão automática: conta nova com muito tráfego, nomes de marcas conhecidas no título, muitos forms parecidos.
- Botão "Denunciar este formulário" no rodapé da página pública.
- Cloudflare Turnstile invisível e honeypot contra spam nos envios.

## Arquitetura técnica

Tudo roda numa VPS Hetzner CX33 gerenciada pelo Coolify. São dois processos do mesmo código (app e worker) mais o Postgres, com arquivos no Cloudflare R2.

&#91;embedded content: arquitetura do Formline · VPS única com Coolify\]

Toda requisição passa pelo Cloudflare e pelo proxy até o app; o worker consome a fila no próprio Postgres e fala com Resend e webhooks; os backups e uploads ficam no R2, fora da VPS.

| Camada | Escolha | Motivo |
| --- | --- | --- |
| Framework | Next.js (App Router) + TypeScript, `output: "standalone"` | app, API e páginas públicas num só projeto |
| Banco | PostgreSQL 17 | `jsonb` para schemas e respostas |
| ORM | Prisma | escolha do projeto; `$queryRaw` para filtros dentro de `jsonb` |
| Validação | Zod | um schema compartilhado por editor, renderer, API e IA |
| Autenticação | Better Auth (link mágico + Google) | dados no próprio Postgres |
| UI | Tailwind CSS + Motion | animações do respondente e do editor |
| Editor | dnd-kit, Zustand + Immer (patches para desfazer/refazer) |  |
| Fila | pg-boss | fila no Postgres, sem Redis |
| E-mail | Resend | link mágico, notificações, confirmações |
| Arquivos | Cloudflare R2 | uploads e backups fora da VPS |
| Cobrança | Paddle Billing | merchant of record, impostos globais |
| Anti-spam | Cloudflare Turnstile |  |
| Monitoramento | Sentry, Uptime Kuma (no Coolify) | erros e queda do site |

**Organização do código (monorepo pnpm)**

- `apps/web`: Next.js com landing, app logado, páginas públicas dos formulários e API.
- `apps/worker`: processo Node que consome a fila pg-boss.
- `packages/form-core`: schema Zod, motor de lógica, validação e recall. Sem dependência de React; roda no navegador e no servidor.
- `packages/renderer`: componentes React do formulário, usados na página pública e no preview do editor.
- `packages/embed`: script de embed (< 5 KB) publicado com versão própria.
- `packages/db`: schema Prisma, migrations e a extensão de isolamento por workspace.

**Domínios**

- `formline.app`: landing e página de preços.
- `app.formline.app`: app logado e API.
- Domínio separado para formulários públicos (a definir), atendido pelo mesmo app via hostname.

**Infraestrutura no Coolify**

- Recursos: `web`, `worker`, `postgres` (backup agendado para o R2) e o proxy Traefik padrão.
- Cloudflare na frente dos domínios próprios: cache de assets e das páginas públicas, proteção contra DDoS.
- Ambientes: `production` (branch `main`) e `staging` (branch `develop`), cada um com o seu banco.
- Migrations rodam com `prisma migrate deploy` no pre-deploy.
- CI no GitHub Actions: lint, typecheck, testes do `form-core` e build; o deploy no Coolify só dispara com o CI verde.
- Quando o domínio próprio entrar: troca do proxy para Caddy com on-demand TLS, liberando só domínios verificados.

## Modelo de dados, schema, API e jobs

O formulário vive como JSON em duas formas: o rascunho editável em `Form` e cópias congeladas em `FormVersion`. Cada resposta aponta para a versão que o respondente viu.

### Modelo de dados (Prisma)

| Modelo | Campos principais | Observações |
| --- | --- | --- |
| `User` | id, email, name, image, createdAt | tabelas de sessão e conta do Better Auth ao lado |
| `Workspace` | id, name, plan, createdAt | todo dado de cliente pertence a um workspace |
| `Member` | workspaceId, userId, role (OWNER, MEMBER) | único por par workspace/usuário |
| `Invite` | workspaceId, email, token, expiresAt | expira em 7 dias |
| `Form` | id, workspaceId, slug, title, draft (Json), status, publishedVersionId, closesAt, responseLimit, notifyOwner, deletedAt | `slug` único global; `deletedAt` = lixeira |
| `FormVersion` | id, formId, number, schema (Json), publishedAt | imutável |
| `Response` | id, formId, versionId, status (PARTIAL, COMPLETED), answers (Json), variables (Json), hidden (Json), endingId, startedAt, completedAt, ipHash, userAgent | índice em (formId, completedAt) |
| `File` | id, workspaceId, responseId, key, name, size, mime | objeto privado no R2 |
| `Webhook` | id, formId, url, secret, active | um por formulário no MVP |
| `WebhookDelivery` | id, webhookId, responseId, status, attempts, lastStatusCode, nextAttemptAt | histórico visível no app |
| `Subscription` | workspaceId, paddleSubscriptionId, paddleCustomerId, plan, interval, status, currentPeriodEnd, founder | fonte de verdade do plano |
| `AiUsage` | workspaceId, month, generations | controla a cota mensal |
| `AbuseReport` | formId, reason, details, createdAt, status | alimenta a revisão manual |

### Schema do formulário

O JSON abaixo resume o formato. A definição completa fica em `packages/form-core` como schema Zod, com `schemaVersion` para migrações futuras.

```json
{
  "schemaVersion": 1,
  "title": "Workshop sign-up",
  "layout": "conversational",
  "theme": { "fonts": { "display": "fraunces", "body": "inter" }, "colors": { "...": "..." }, "fieldStyle": "underline" },
  "settings": { "showProgress": true, "allowBack": true, "locale": "en" },
  "welcome": { "title": "A weekend at the wheel", "buttonLabel": "Start" },
  "blocks": [
    { "id": "name", "type": "short_text", "title": "What's your name?", "required": true },
    { "id": "friend", "type": "yes_no", "title": "Bringing a friend?" },
    { "id": "notes", "type": "long_text", "title": "Anything we should know?" }
  ],
  "logic": [
    { "id": "r1", "from": "friend", "conditions": [{ "ref": "friend", "op": "equals", "value": false }], "jumpTo": "notes" }
  ],
  "variables": [],
  "hiddenFields": ["utm_source"],
  "endings": [{ "id": "thanks", "title": "See you there, {{field:name}}!" }]
}
```

Regras do schema: ids únicos, pulos só para a frente, referências de lógica e recall precisam existir. O mesmo validador roda ao salvar, ao publicar e ao receber o JSON da IA.

### API

| Método e rota | Uso | Acesso |
| --- | --- | --- |
| `GET /api/forms` | listar formulários do workspace | membro |
| `POST /api/forms` | criar (vazio, template ou JSON da IA) | membro |
| `PATCH /api/forms/:id` | salvar rascunho (autosave) | membro |
| `POST /api/forms/:id/publish` | validar e congelar uma versão | membro |
| `DELETE /api/forms/:id` | mover para a lixeira | membro |
| `GET /api/forms/:id/responses` | listar com filtros e paginação | membro |
| `GET /api/forms/:id/responses.csv` | exportar CSV | membro |
| `DELETE /api/responses` | excluir em lote | membro |
| `POST /api/ai/generate` | gerar formulário (desconta cota) | membro |
| `POST /api/public/:slug/start` | abrir uma resposta parcial, devolve o token | público |
| `PATCH /api/public/:slug/responses/:id` | salvar progresso parcial | público + token |
| `POST /api/public/:slug/responses/:id/submit` | validar no servidor e concluir | público + token + Turnstile |
| `POST /api/public/:slug/uploads` | URL pré-assinada para upload | público + token |
| `POST /api/public/:slug/report` | denunciar formulário | público |
| `POST /api/webhooks/paddle` | eventos de cobrança | assinatura do Paddle |

As mutações do app logado podem ser Server Actions; as rotas públicas e o webhook do Paddle são Route Handlers.

### Jobs (pg-boss)

| Job | Disparo | Tentativas |
| --- | --- | --- |
| `notify-owner` | resposta concluída | 3 |
| `respondent-confirmation` | resposta concluída (Pro, com e-mail) | 3 |
| `webhook-deliver` | resposta concluída | 5, espera crescente |
| `close-scheduled-forms` | a cada 5 min | — |
| `purge-deleted` | diário: lixeira com mais de 30 dias e contas excluídas | — |
| `abuse-scan` | publicação de formulário e a cada hora | — |
| `db-backup` | diário (ou pelo agendamento do Coolify) | 2 |

## Métricas, roadmap e questões em aberto

A métrica norte é o tempo entre o cadastro e o primeiro formulário publicado com pelo menos uma resposta.

| Métrica | Como medir |
| --- | --- |
| Ativação | % de cadastros com 1 form publicado + 1 resposta em 7 dias |
| Tempo até ativar | mediana entre cadastro e a primeira resposta recebida |
| Taxa de conclusão dos forms | respostas concluídas ÷ respostas iniciadas, média dos forms ativos |
| Conversão para Pro | % de workspaces ativos que assinam em 30 dias |
| Viralidade do selo | cadastros vindos do selo "Made with Formline" |
| Churn mensal | assinaturas canceladas ÷ ativas no início do mês |

**Roadmap depois do MVP (em ordem)**

1. Integrações nativas: Google Sheets, Notion, Slack.
2. Domínio próprio no Pro (Caddy com on-demand TLS).
3. Plano Business: white-label total, vários workspaces, mais membros.
4. Gráficos por pergunta e resumo das respostas com IA.
5. Tema a partir da URL da marca e edição do formulário por chat com IA.
6. Pagamentos no formulário, assinatura e agendamento.
7. Zapier/Make e API pública.

**Questões em aberto**

- [ ] Definir o domínio separado dos formulários públicos.
- [ ] Confirmar o Better Auth para login (link mágico + Google) ou outra biblioteca.
- [ ] Confirmar os números propostos nesta spec: cotas de IA (5/50/200), armazenamento (1/50/200 GB), limite de 60 envios por minuto e preço de fundador ($15 para os 200 primeiros).
- [ ] Escolher o provedor de IA para gerar formulários.
- [ ] Confirmar se o modo clássico entra no MVP ou fica para logo depois.
- [ ] Definir os 8 temas e os \~20 templates de lançamento (etapa de design).
- [ ] Redigir termos, privacidade, reembolso, uso aceitável e DPA antes de pedir aprovação ao Paddle.
