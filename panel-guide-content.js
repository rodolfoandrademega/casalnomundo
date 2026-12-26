(() => {
  const step = (title, text, target, fields, open) => ({title, text, target, fields, open});
  const collection = (example, extra = []) => [
    step('Encontre ou crie um item', 'Use a busca e a ordenação para encontrar cadastros. Arraste os cartões ou use as setas para mudar a ordem na MegaBio. Abra Editar em um item ou comece um novo.', '[data-record-search]', '.collection-toolbar'),
    step('Preencha o cadastro', example, '[data-record-add]', null, true),
    ...extra,
    step('Revise e salve', 'Confira o destino do botão e a visibilidade. Salvar item atualiza a MegaBio. Use Ocultar para retirar temporariamente ou Excluir para mover à lixeira.', '[data-record-edit], [data-record-add]')
  ];
  const sections = {
    overview: [
      step('Escolha o período', 'Selecione o intervalo antes de comparar resultados. A Visão geral e os relatórios usam o mesmo período, com dados do Site e da MegaBio separados.', '#analytics-period', '.dashboard-filters'),
      step('Leia os indicadores', 'Visitas são acessos à página, exibições indicam contatos com as divulgações e cliques mostram interesse no destino. Um clique não representa uma compra.', '#total-visits'),
      step('Decida o que revisar', 'Consulte o ranking e o assistente para identificar itens que merecem revisão. Compare períodos equivalentes e considere o volume antes de tirar conclusões.', '#promotion-ranking')
    ],
    'reports-general': [
      step('Compare os dois canais', 'Selecione um período e compare visitas e cliques em cartões separados. Use Abrir relatório para investigar um canal.', '[data-report-filters] select', '[data-report-filters]')
    ],
    'reports-site': [
      step('Veja quais páginas atraem visitas', 'As visitas começam a ser medidas a partir desta atualização. Troque o período para comparar resultados.', '[data-report-filters] select', '[data-report-filters]'),
      step('Confira os destinos dos cliques', 'A tabela mostra em quais botões e links os visitantes clicaram. Um clique não representa uma reserva ou venda.', '#site-click-table')
    ],
    reports: [
      step('Atualize o relatório', 'O intervalo é compartilhado com os demais relatórios. Atualize para buscar os dados mais recentes e confira se o período está correto antes de comparar.', '#refresh-report'),
      step('Compare cliques e seções', 'Veja quais links e áreas receberam interação. As regiões mostram apenas dados compartilhados e não representam todos os visitantes.', '#click-table, #heatmap'),
      step('Cuide do histórico', 'Se sua conta tem acesso nativo conectado, Zerar relatórios apaga o histórico de todos os períodos após confirmação. Use apenas quando quiser começar uma nova medição.', '[data-reset-reports]')
    ],
    profile: [
      step('Identifique sua marca', 'Preencha as informações que aparecem na MegaBio e confira como ficam na prévia.', '#profile-fields', '#profile-fields'),
      step('Escolha a capa', 'Use uma foto ou um vídeo. No modo vídeo, a foto continua aparecendo antes do play e serve de alternativa se o vídeo falhar.', '.cover-options', '.cover-options, [data-video-field], [data-image-editor="profile.image"]'),
      step('Ajuste a paleta', 'Escolha uma combinação pronta ou personalize cada cor. Confira o contraste entre texto e fundo e a leitura dos botões.', '[data-color-preset]', '.color-fields'),
      step('Organize as seções', 'Escolha o que aparece e personalize os títulos. Oculte seções que não estão prontas e confira a prévia.', '[data-path^="profile.sections."]', '[data-path^="profile.sections."]'),
      step('Publique as alterações', 'Revise nome, título da aba, capa e seções antes de clicar em Salvar alterações. Abra a MegaBio para verificar a versão publicada.', '#save-button')
    ],
    stay: collection('Descreva uma estadia real. Exemplo: Pousada Mar Azul, em João Pessoa – PB, com café da manhã e estacionamento. Use o anúncio oficial ou o WhatsApp de reservas.'),
    destinations: collection('Escolha um lugar real e explique por que vale conhecer. Exemplo: Praia do Coqueirinho, com acesso pela PB-008. Use um guia atualizado ou o mapa.'),
    products: collection('Identifique o produto e explique para quem ele serve. Exemplo: mochila de 30 L para viagens curtas. O link direto é opcional.', [
      step('Cadastre as lojas', 'No editor, use Adicionar loja quando houver mais de uma opção de compra. Cada loja precisa de nome e link ou WhatsApp válido. As mudanças entram ao salvar o produto.', '[data-record-edit], [data-record-add]')
    ]),
    highlights: collection('Escolha uma campanha ou indicação que mereça atenção. Use uma chamada curta, título claro e destino que corresponda à promessa.', [
      step('Personalize o cartão', 'Abra um destaque e use a seção de aparência para escolher fundo, texto, borda e efeito. Veja a prévia e priorize a leitura.', '[data-record-edit], [data-record-add]')
    ]),
    socials: collection('Cadastre o nome, escolha o ícone e use a URL do perfil oficial. Para atendimento direto, escolha WhatsApp e confira o número.', [
      step('Configure o contato comercial', 'Esse botão é independente da lista de redes. Confira o texto e teste o link antes de ativar. As mudanças no contato entram em Salvar alterações.', '#contact-fields', '#contact-fields')
    ]),
    website: [
      step('Abra a configuração guiada', 'Use o guia do editor para criar ou preparar seu site em sete etapas. Ele organiza os formulários e verifica o preenchimento dos pontos principais.', '[data-website-tutorial]'),
      step('Preencha cada bloco', 'Configure sua marca, capa, categorias, indicações e contato. Abra uma categoria ou indicação para incluir seus campos na sequência abaixo.', '[data-tutorial-panel="identity"], [data-website-create]', '[data-website-path], [data-image-editor], .website-section-add'),
      step('Confira e publique', 'Teste a prévia interativa, incluindo busca, filtros, detalhes, favoritos, contatos e a versão móvel. Salvar site publica quando a opção Publicar o site em /site está ativa.', '[data-website-preview], [data-tutorial-preview]')
    ],
    media: [
      step('Prepare um original', 'Escolha um arquivo que você tem direito de usar. A prévia é reduzida e recebe marca d’água. O original fica em armazenamento privado.', '#premium-original', '#premium-form'),
      step('Revise a vitrine', 'A MegaBio e o Site têm vitrines separadas: cada conteúdo aparece só onde estiver marcado. No Site, o acervo também depende de “Exibir catálogo de prévias”. O público vê apenas prévias com marca d’água; o pedido chega pelo WhatsApp com o código do item.', '#premium-content')
    ],
    users: [
      step('Cadastre a pessoa', 'Use um e-mail que a pessoa controla e defina uma senha inicial exclusiva. Selecione as seções necessárias ao trabalho dela antes de criar.', '#member-name', '#create-member-form'),
      step('Revise os acessos existentes', 'Acesso nativo pode editar permissões ou desativar membros. Quem só tem Criar usuários pode conceder seções do próprio acesso, sem delegar a criação de usuários. Se a pessoa esquecer a senha, oriente a usar Esqueci minha senha na tela de login.', '#member-list', '#member-list')
    ],
    trash: [
      step('Encontre o conteúdo', 'Use Status para alternar entre itens na lixeira e já recuperados. Abra Ver informações para conferir os dados, a origem e a data.', '#trash-status', '.native-toolbar'),
      step('Confira antes de recuperar', 'Verifique o item e sua divulgação. Recuperar recoloca o conteúdo no sistema. Confira a visibilidade antes de voltar a divulgá-lo.', '[data-restore-item], #trash-records')
    ],
    activity: [
      step('Filtre o histórico', 'Escolha os tipos de atividade que deseja acompanhar, como acessos, edições, cadastros ou alterações de permissões.', '#activity-filter', '.native-toolbar'),
      step('Leia os registros', 'Confira data, responsável e ação. O histórico começa após a ativação do recurso. Use Carregar mais para consultar registros anteriores.', '#activity-records')
    ]
  };

  const url = 'Use um endereço público com https:// e teste o clique. Exemplo: https://exemplo.com/guia.';
  const phone = 'Informe DDD e número. Para números internacionais, inclua + e o código do país. Teste a conversa antes de publicar.';
  const colors = 'Use o seletor ou um código hexadecimal, como #F36B35. Confira o contraste na prévia.';
  const visible = 'Marque para exibir. Desmarcar preserva o cadastro e oculta o conteúdo.';
  const fields = {
    'profile.name': 'Nome que aparece no topo da MegaBio. Exemplo: Casal no Mundo.',
    'profile.siteTitle': 'Título exibido na aba do navegador. Use uma versão curta e reconhecível da sua marca.',
    'profile.eyebrow': 'Linha acima do nome. Use para indicar um tema ou região, como Viagens pelo Nordeste.',
    'profile.subtitle': 'Resuma o que o público encontra na página. Exemplo: Hospedagens, roteiros e achados de viagem.',
    'profile.heroType': 'Escolha imagem ou vídeo. Se escolher vídeo, mantenha também uma imagem de capa.',
    'contact.label': 'Diga o que acontece ao clicar. Exemplo: Fale com a gente.',
    'contact.url': 'Informe o endereço do canal comercial. Para WhatsApp, use um link wa.me com país, DDD e número.',
    'contact.active': visible,
    'member-name': 'Nome para identificar a pessoa na lista de acessos. Até 100 caracteres.',
    'member-email': 'E-mail individual usado para entrar e recuperar a conta. Use um endereço que a pessoa possa verificar.',
    'member-password': 'Senha inicial de 12 a 128 caracteres. Use uma senha exclusiva para este cadastro.',
    'permission': 'Selecione as seções que a conta precisa operar. Um cadastro novo precisa de pelo menos uma permissão.',
    'active': 'Desativar impede o acesso pelo painel. Reative apenas quando a pessoa precisar voltar a trabalhar.',
    'analytics-period': 'Escolha 7, 30, 90 dias ou todo o histórico. Compare intervalos equivalentes.',
    'trash-status': 'Na lixeira lista itens disponíveis para recuperação. Recuperados lista os itens já restaurados.',
    'activity-filter': 'Filtre pelo tipo de ação para encontrar registros mais rápido.',
    'premium-original': 'Use JPG, PNG, WebP, MP4 ou WebM, até 50 MB. Revise a prévia protegida antes de enviar.',
    'premium-title': 'Identifique a mídia pela cena ou composição. Exemplo: Litoral de João Pessoa ao amanhecer.',
    'premium-location': 'Informe a região retratada quando puder divulgá-la.',
    'premium-price': 'Valor planejado em reais. Use 0 quando ainda não tiver um valor definido.',
    'premium-description': 'Informe o que a imagem ou o vídeo mostra e os detalhes que ajudam a avaliar o material.',
    'premium-license': 'Descreva usos permitidos, limitações e atribuição. Informe apenas condições que pode conceder.',
    'website-new-section': 'Escolha o assunto da seção. Ele ajuda visitantes a localizar o conteúdo. O título pode ser ajustado depois.',
    search: 'Digite parte do nome ou da descrição para localizar um item.',
    sort: 'Escolha ordem na MegaBio ou Nome A–Z para navegar na lista.',
    colors,
    sectionTitle: 'Título público da seção. Deixe vazio para usar o nome padrão.',
    sectionEnabled: visible,
    image: 'Escolha uma foto representativa. JPG, PNG, WebP, HEIC ou GIF de até 40 MB, ou um link direto da imagem. A foto é otimizada automaticamente no tamanho ideal; confira o recorte na prévia.',
    video: 'Use um MP4 ou WebM de até 25 MB ou um link direto de vídeo compatível. A foto serve de capa e alternativa.',
    'record.active': visible,
    'record.title': 'Informe o nome específico do item. Esse texto identifica o cadastro e aparece no cartão.',
    'record.label': 'Use um texto curto. Para hospedagens, informe a localização. Para destaques, escreva a chamada. Para redes, informe o nome da rede.',
    'record.description': 'Ajude o visitante a decidir com detalhes concretos e atuais. Exemplo: inclui café da manhã e fica a 300 m da praia.',
    'record.url': url,
    'record.linkLabel': 'Nome do atalho para o visitante. Exemplo: Ver guia ou Abrir mapa.',
    'record.facts': 'Separe os diferenciais por vírgula. Exemplo: piscina, café da manhã, estacionamento.',
    'record.icon': 'Escolha o símbolo da rede para facilitar o reconhecimento no botão.',
    'record.phone': phone,
    'record.linkType': 'Selecione Link externo para abrir uma página ou WhatsApp para iniciar uma conversa.',
    'shop.label': 'Nome da loja, marketplace ou vendedor. Exemplo: Loja oficial.',
    'shop.url': url,
    'shop.phone': phone,
    'shop.linkType': 'Escolha link de compra ou WhatsApp de atendimento para esta loja.',
    'shop.active': visible,
    'card.customColors': 'Ative para aplicar os ajustes de aparência apenas a este destaque.',
    'card.background': colors, 'card.text': colors, 'card.border': colors,
    'card.animation': 'Escolha um efeito visual moderado ou desative para manter o cartão estático.',
    'card.speed': 'Ajuste o ritmo do efeito e veja se a chamada continua fácil de ler.'
  };

  const site = {
    enabled: 'Ative para exibir em /site depois de clicar em Salvar site. Desmarque para ocultar o site sem perder dados.',
    portalEnabled: 'Ative para mostrar a navegação completa do portal. Confira o resultado na prévia.',
    name: 'Nome público do site. Exemplo: Casal no Mundo.',
    siteTitle: 'Título exibido na aba do navegador. Use o nome e uma descrição curta se fizer sentido.',
    tagline: 'Chamada breve sobre o que o visitante vai encontrar. Exemplo: Roteiros e hospedagens pelo Nordeste.',
    theme: 'Escolha a aparência clara ou escura e confira a legibilidade na prévia.',
    accent: colors, background: colors, textColor: colors, surface: colors, galleryBackground: colors,
    typeface: 'Escolha o estilo das fontes dos títulos. Confira a leitura no celular.',
    heroLayout: 'Escolha entre fotografia panorâmica ou texto e imagem lado a lado.',
    heroHeight: 'Use uma capa ampla se a foto fizer parte da apresentação. A versão compacta mostra o conteúdo mais cedo.',
    heroTitle: 'Abra com uma chamada clara sobre o benefício. Exemplo: Explore o litoral da Paraíba.',
    heroDescription: 'Apresente o que o site oferece e para quem. Use frases curtas.',
    aboutTitle: 'Dê um título para o bloco sobre o projeto. Exemplo: Quem faz o Casal no Mundo.',
    about: 'Conte brevemente quem produz as indicações e como seleciona o conteúdo.',
    contactTitle: 'Identifique o bloco de atendimento. Exemplo: Planeje sua próxima viagem.',
    contactText: 'Explique que tipo de mensagem o visitante pode enviar. Exemplo: conte o destino e a data da viagem.',
    contactLabel: 'Dê um nome ao botão. Exemplo: Conversar no WhatsApp.',
    contactUrl: url,
    footer: 'Texto curto de encerramento ou crédito público do projeto.',
    galleryEnabled: 'Ative para listar as prévias visíveis do acervo. Os originais continuam privados.',
    galleryTitle: 'Nome da vitrine de fotos e vídeos. Exemplo: Imagens do Nordeste.',
    galleryDescription: 'Explique o que está disponível para visualizar. As vendas estão desativadas.',
    title: 'Nome claro da seção, indicação ou prévia. Exemplo: Passeios no litoral sul.',
    location: 'Informe cidade, região ou local. Exemplo: Conde – PB.',
    description: 'Explique o que o visitante vai encontrar e o que torna o conteúdo relevante.',
    mediaType: 'Escolha fotografia ou vídeo demonstrativo. Use apenas mídia pública nesta vitrine.',
    video: 'Cole o link público de um vídeo demonstrativo. Originais privados devem ir no Acervo autoral.',
    active: visible,
    featured: 'Ative para sinalizar uma indicação prioritária no site.',
    demo: 'Marque exemplos fictícios ou demonstrativos para o visitante distinguir de ofertas reais.',
    body: 'Escreva o artigo completo. Separe os parágrafos com uma linha em branco.',
    itinerary: 'Escreva o título de cada dia e, na linha seguinte, a atividade. Separe os dias por uma linha em branco.',
    sourceLabel: 'Nome da fonte consultada. Exemplo: Secretaria de Turismo do Conde.',
    partner: 'Nome do estabelecimento ou prestador responsável. Confirme antes de divulgar.',
    duration: 'Tempo aproximado da experiência. Exemplo: 3 horas.',
    groupSize: 'Quantidade de pessoas atendidas. Exemplo: até 6 pessoas.',
    meetingPoint: 'Indique onde começa a atividade. Use um local fácil de identificar.',
    included: 'Liste os serviços ou itens incluídos, como transporte e café da manhã.',
    tips: 'Informe cuidados práticos, documentos, horários ou condições de acesso.',
    mapUrl: 'Cole o link direto do ponto no mapa e confira se abre no local correto.',
    phone, url,
    linkType: 'Escolha Link externo ou WhatsApp. Preencha o destino correspondente.',
    buttonLabel: 'Use um verbo que descreva a ação. Exemplo: Reservar passeio.',
    price: 'Informe o valor ou uma faixa realista. Exemplo: A partir de R$ 350. Campo opcional.',
    priceNote: 'Indique unidade e condições. Exemplo: por diária, para duas pessoas.',
    badge: 'Selo curto e factual. Exemplo: Fim de semana, quando essa condição se aplica.',
    features: 'Separe os diferenciais por vírgula. Exemplo: guia local, transporte, almoço.',
    startsAt: 'Opcional. A indicação fica oculta antes desta data no horário de Recife.',
    endsAt: 'Opcional. A indicação é ocultada após esta data. Escolha uma data igual ou posterior ao início.',
    sectionEnabled: visible
  };
  window.CNM_GUIDE_CONTENT = {sections, fields, site};
})();
