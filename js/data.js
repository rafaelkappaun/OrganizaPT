window.OrganizaPT = window.OrganizaPT || {};

window.OrganizaPT.Data = (() => {
  const CURRENT_YEAR = new Date().getFullYear();

  const ART53_LIMIT = 15000; // Limite anual de isenção do Art. 53.º do CIVA (€15.000)

  const GLOSSARY = {
    'Portal das Finanças': {
      pt: 'Portal das Finanças (AT — Autoridade Tributária)',
      br: 'Equivalente ao e-CAC da Receita Federal',
      desc: 'Plataforma oficial do governo português para consultar faturas, emitir Recibos Verdes, entregar IRS, IVA e pagar impostos.',
      url: 'https://www.portaldasfinancas.gov.pt'
    },
    'NIF': {
      pt: 'NIF (Número de Identificação Fiscal)',
      br: 'Equivalente ao CPF no Brasil',
      desc: 'Número único de 9 dígitos usado para identificar qualquer cidadão ou empresa perante as Finanças em Portugal. Pedido em quase toda compra (comércio, saúde, aluguel).'
    },
    'e-Fatura': {
      pt: 'e-Fatura (Portal de Faturas)',
      br: 'Semelhante à Nota Fiscal Paulista / controle de deduções do IRPF',
      desc: 'Área onde ficam registradas as compras feitas com o NIF do cliente. É preciso validar e classificar os setores (Saúde, Educação, Habitação, Atividade) até ~25 de fevereiro para aumentar o reembolso do IRS.',
      url: 'https://faturas.portaldasfinancas.gov.pt'
    },
    'IRS': {
      pt: 'IRS (Imposto sobre o Rendimento das Pessoas Singulares)',
      br: 'Equivalente ao IRPF (Imposto de Renda Pessoa Física)',
      desc: 'Declaração anual de rendimentos de pessoas físicas em Portugal. O prazo oficial de entrega é de 1 de abril a 30 de junho.'
    },
    'Modelo 3': {
      pt: 'Modelo 3 do IRS',
      br: 'Equivalente ao formulário principal da Declaração de IRPF',
      desc: 'É o nome oficial da declaração anual de IRS entregue no Portal das Finanças, composta pela folha de rosto e pelos Anexos (A, B, J, H, etc.).'
    },
    'Anexo A': {
      pt: 'Anexo A (Trabalho Dependente e Pensões)',
      br: 'Equivalente a Rendimentos Tributáveis Recebidos de PJ (CLT)',
      desc: 'Usado por trabalhadores assalariados (por conta de outrem) e pensionistas. Normalmente já vem pré-preenchido no Portal das Finanças.'
    },
    'Anexo B': {
      pt: 'Anexo B (Rendimentos Empresariais e Profissionais)',
      br: 'Equivalente ao Carnê-Leão / Livro Caixa de Autônomos',
      desc: 'Obrigatório para Trabalhadores Independentes (Recibos Verdes) no regime simplificado. Declara o faturamento anual e despesas da atividade.'
    },
    'Anexo J': {
      pt: 'Anexo J (Rendimentos Obtidos no Estrangeiro)',
      br: 'Equivalente à declaração de rendimentos e contas no exterior',
      desc: 'Usado por residentes fiscais em Portugal que receberam rendimentos fora de Portugal (ex.: salário, dividendos ou aluguel no Brasil) ou possuem contas bancárias estrangeiras (IBAN).'
    },
    'IVA': {
      pt: 'IVA (Imposto sobre o Valor Acrescentado)',
      br: 'Equivalente ao ICMS / ISS / IBS (imposto sobre consumo)',
      desc: 'Imposto cobrado sobre vendas e prestação de serviços (taxa normal em Portugal Continental: 23%). Trabalhadores fora da isenção devem entregar a Declaração Periódica de IVA (trimestral ou mensal).'
    },
    'Art. 53': {
      pt: 'Art. 53.º do CIVA (Regime de Isenção de IVA)',
      br: 'Conceito próximo ao teto de isenção/simplificação do MEI',
      desc: 'Isenta o trabalhador independente de cobrar IVA nas faturas se o faturamento anual não ultrapassar €15.000 e se não tiver contabilidade organizada nem importar/exportar bens. Atenção redobrada ao se aproximar do limite!'
    },
    'SSD': {
      pt: 'SSD (Segurança Social Direta)',
      br: 'Equivalente ao Meu INSS no Brasil',
      desc: 'Portal da Previdência portuguesa. Trabalhadores independentes precisam enviar a Declaração Trimestral em Janeiro, Abril, Julho e Outubro para calcular a contribuição mensal.',
      url: 'https://app.seg-social.pt'
    },
    'Recibo Verde': {
      pt: 'Recibo Verde (Fatura-Recibo Eletrônica)',
      br: 'Equivalente ao RPA ou Nota Fiscal de Serviço (NFS-e) de autônomo',
      desc: 'Documento fiscal emitido diretamente no Portal das Finanças por Trabalhadores Independentes ao receber por um serviço prestado.'
    },
    'Subutilizador': {
      pt: 'Subutilizador (Gestão de Utilizadores nas Finanças)',
      br: 'Equivalente à Procuração Eletrônica limitada no e-CAC',
      desc: 'Funcionalidade do Portal das Finanças que permite ao cliente criar um acesso secundário com permissões restritas (ex.: só consultar e-Fatura), sem precisar entregar a senha principal.'
    },
    'RGPD': {
      pt: 'RGPD (Regulamento Geral sobre a Proteção de Dados)',
      br: 'Equivalente à LGPD no Brasil',
      desc: 'Lei europeia de privacidade e proteção de dados pessoais. O Termo de Confidencialidade assinado protege o cliente e o assistente.'
    },
    'PPR': {
      pt: 'PPR (Plano de Poupança Reforma)',
      br: 'Equivalente à Previdência Privada PGBL no Brasil',
      desc: 'Aplicação financeira de longo prazo em Portugal que permite deduzir 20% do valor aplicado diretamente no IRS (até €300–€400 conforme a idade).'
    },
    'Elisão Fiscal': {
      pt: 'Elisão Fiscal (Planejamento Tributário Legal)',
      br: 'Mesmo conceito no Brasil: pagar o mínimo de imposto dentro da lei',
      desc: 'Uso 100% legal das deduções, benefícios fiscais e enquadramentos previstos no Código do IRS e CIVA para reduzir o imposto a pagar ou aumentar o reembolso — diferente de evasão fiscal (ilegal).'
    },
    'Dedução à Coleta': {
      pt: 'Dedução à Coleta do IRS',
      br: 'Semelhante às deduções do IRPF, mas abatida direto do imposto apurado',
      desc: 'Valor que desconta diretamente do imposto a pagar (ou aumenta o reembolso) com base nas faturas com NIF validadas no e-Fatura, PPR e donativos, respeitando os tetos legais.'
    },
    'OCC': {
      pt: 'OCC (Ordem dos Contabilistas Certificados)',
      br: 'Equivalente ao CRC (Conselho Regional de Contabilidade)',
      desc: 'Entidade que regula os Contabilistas Certificados em Portugal. Um assistente financeiro brasileiro apoia na organização, mas pareceres técnicos e contabilidade organizada exigem um CC inscrito na OCC.'
    }
  };

  // Valores de referência editáveis para Deduções à Coleta do IRS em Portugal
  const DEFAULT_IRS_CAPS = {
    despesasGerais: { label: 'Despesas Gerais Familiares', rate: 0.35, maxDeduction: 250 },
    saude: { label: 'Saúde', rate: 0.15, maxDeduction: 1000 },
    educacao: { label: 'Educação', rate: 0.30, maxDeduction: 800 },
    habitacao: { label: 'Habitação / Renda', rate: 0.15, maxDeduction: 700 },
    lares: { label: 'Lares', rate: 0.25, maxDeduction: 403.75 },
    ivaExigencia: { label: 'Benefício IVA (Restauração, Oficina, Cabeleireiro, Passes, Ginásios)', rate: 0.15, maxDeduction: 250 },
    ppr: { label: 'PPR (Plano de Poupança Reforma)', rate: 0.20, maxDeduction: 400 },
    donativos: { label: 'Donativos (Mecenato)', rate: 0.25, maxDeduction: 500 },
    art53Limit: 15000,
    anexoBExpenseRate: 0.15,
    anexoBAutomaticDeduction: 4104
  };

  function createDefaultFiscalProfile(overrides = {}) {
    return {
      grossAnnualIncomeEur: 0,
      efatura: {
        despesasGerais: 0,
        saude: 0,
        educacao: 0,
        habitacao: 0,
        lares: 0,
        ivaExigencia: 0,
        ginasios: 0
      },
      extras: {
        ppr: 0,
        donativos: 0
      },
      activityExpensesEur: 0,
      ssdPaidAnnualEur: 0,
      ...overrides
    };
  }

  const CLIENT_TYPES = {
    particular: {
      id: 'particular',
      label: 'Particular / Assalariado',
      shortLabel: 'Particular',
      badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
      description: 'Pessoa Física com contrato de trabalho (Anexo A) ou rendimentos simples.'
    },
    independente_isento: {
      id: 'independente_isento',
      label: 'Independente Isento (Art. 53)',
      shortLabel: 'Indep. Isento Art. 53',
      badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
      description: 'Trabalhador Independente (Recibos Verdes) isento de IVA até o limite do Art. 53.º (€15.000/ano).'
    },
    independente_iva: {
      id: 'independente_iva',
      label: 'Independente com IVA',
      shortLabel: 'Indep. com IVA',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      description: 'Trabalhador Independente sujeito a Declaração Periódica de IVA (trimestral/mensal) + SSD + IRS Anexo B.'
    }
  };

  const ACCESS_STATUS = {
    subutilizador: {
      id: 'subutilizador',
      label: 'Subutilizador criado',
      semaforo: 'verde'
    },
    acesso_ok: {
      id: 'acesso_ok',
      label: 'Acesso ok',
      semaforo: 'verde'
    },
    senha_pendente: {
      id: 'senha_pendente',
      label: 'Senha principal pendente',
      semaforo: 'vermelho'
    }
  };

  const DEFAULT_SERVICES = [
    {
      id: 'srv_irs_simples',
      name: 'IRS Simples',
      category: 'pontual',
      priceEur: 35,
      description: 'Organização e apoio no preenchimento do Modelo 3 (Anexo A — trabalho dependente) + conferência de deduções.'
    },
    {
      id: 'srv_irs_autonomo',
      name: 'IRS Autônomo/Exterior',
      category: 'pontual',
      priceEur: 65,
      description: 'Apoio completo no Modelo 3 com Anexo B (Recibos Verdes) e/ou Anexo J (rendimentos e contas no exterior).'
    },
    {
      id: 'srv_limpeza_efatura',
      name: 'Limpeza Anual e-Fatura',
      category: 'pontual',
      priceEur: 20,
      description: 'Revisão e classificação de todas as faturas pendentes no e-Fatura (Saúde, Educação, Habitação, Despesas Gerais).'
    },
    {
      id: 'srv_mensal_basico',
      name: 'Plano Mensal Básico - Organização',
      category: 'mensal',
      priceEur: 30,
      description: 'Classificação mensal do e-Fatura, monitoramento de alertas no Portal das Finanças e lembrete de prazos.'
    },
    {
      id: 'srv_mensal_indep_isento',
      name: 'Plano Mensal Independente - Isento IVA',
      category: 'mensal',
      priceEur: 50,
      description: 'Organização de Recibos Verdes, e-Fatura (Atividade), controle do teto Art. 53 e Declaração Trimestral SSD.'
    },
    {
      id: 'srv_mensal_indep_iva',
      name: 'Plano Mensal Independente - Com IVA',
      category: 'mensal',
      priceEur: 80,
      description: 'Gestão completa de organização: Recibos Verdes, e-Fatura, conferência de IVA trimestral/mensal e SSD.'
    }
  ];

  // Step-by-step templates with rich mini-tutorials per client type
  const CHECKLIST_TEMPLATES = {
    particular: [
      {
        id: 'p_1',
        title: 'Conferir se há faturas pendentes no e-Fatura',
        category: 'e-Fatura',
        tutorial: {
          portalName: 'Portal e-Fatura',
          portalUrl: 'https://faturas.portaldasfinancas.gov.pt',
          steps: [
            'Acesse faturas.portaldasfinancas.gov.pt e clique em "Faturas" → "Consumidor".',
            'Faça login com o NIF e senha (ou Subutilizador autorizado) do cliente.',
            'No painel inicial, verifique o card laranja/vermelho "Tem faturas pendentes para complementar".',
            'Clique em "Complementar Informação Faturas" para listar todas que precisam de categoria.'
          ],
          tips: [
            'Peça ao cliente para sempre informar o NIF nas compras de farmácia, consultas médicas e supermercado.',
            'Lembre-se do prazo anual: validar tudo até ~25 de fevereiro do ano seguinte.'
          ]
        }
      },
      {
        id: 'p_2',
        title: 'Classificar faturas por setor (Saúde, Educação, Habitação, Despesas Gerais)',
        category: 'e-Fatura',
        tutorial: {
          portalName: 'Portal e-Fatura',
          portalUrl: 'https://faturas.portaldasfinancas.gov.pt',
          steps: [
            'Em cada fatura pendente, clique no ícone correspondente ao setor (Saúde, Educação, Imóveis/Habitação, Lares, Reparação Auto, Restauração, Transportes ou Outros).',
            'Se houver receita médica para despesas de saúde com IVA a 23%, assinale "Sim" em "Tenho receita médica".',
            'Ao finalizar cada fatura, clique no botão azul "Guardar".'
          ],
          tips: [
            'Atenção: despesas de supermercado com produtos de farmácia só vão para "Saúde" se tiverem receita médica.',
            'Se o cliente paga aluguel com contrato registrado, confira se os recibos de renda aparecem no Portal das Finanças.'
          ]
        }
      },
      {
        id: 'p_3',
        title: 'Verificar situação fiscal, IBAN e Agregado Familiar no Portal das Finanças',
        category: 'IRS / Cadastro',
        tutorial: {
          portalName: 'Portal das Finanças',
          portalUrl: 'https://www.portaldasfinancas.gov.pt',
          steps: [
            'Acesse portaldasfinancas.gov.pt e faça login.',
            'Na barra de busca do topo, digite "IBAN" → "Consultar / Alterar IBAN" e confirme se a conta bancária portuguesa/europeia está ativa para reembolso do IRS.',
            'Busque por "Agregado Familiar" e confira se dependentes/cônjuge estão corretos (prazo de atualização até ~15 de fevereiro).',
            'Verifique em "Situação Fiscal Integrada" se não há dívidas ou multas (coimas) abertas.'
          ],
          tips: [
            'Sem IBAN validado, o reembolso do IRS atrasa ou é enviado por cheque.',
            'Se o cliente mudou de endereço em Portugal, a morada fiscal precisa estar atualizada.'
          ]
        }
      },
      {
        id: 'p_4',
        title: 'Preparar / conferir entrega do IRS (Modelo 3 — Anexo A e Anexo J se houver exterior)',
        category: 'IRS',
        tutorial: {
          portalName: 'Portal das Finanças — IRS',
          portalUrl: 'https://www.portaldasfinancas.gov.pt',
          steps: [
            'No período de 1 de abril a 30 de junho, acesse Portal das Finanças → Pesquisar "Entregar Declaração de IRS".',
            'Verifique se o cliente é elegível ao "IRS Automático" (só use se NÃO houver rendimentos/contas no Brasil ou exterior!).',
            'Caso tenha contas bancárias no Brasil ou rendimentos no exterior, abra a declaração manual (Modelo 3), confira o Anexo A pré-preenchido e adicione o Anexo J.',
            'Clique em "Simular" antes de submeter para conferir se há reembolso ou imposto a pagar.'
          ],
          tips: [
            'Nunca entregue o IRS Automático sem confirmar se o cliente possui conta bancária estrangeira (IBAN/Brasil) que exija Anexo J.',
            'Atue sempre conferindo os dados junto com o cliente antes da submissão final.'
          ]
        }
      },
      {
        id: 'p_5',
        title: 'Salvar comprovativo e enviar resumo organizado ao cliente',
        category: 'Entrega',
        tutorial: {
          portalName: 'Portal das Finanças — Comprovativos',
          portalUrl: 'https://www.portaldasfinancas.gov.pt',
          steps: [
            'Após concluir a validação ou submissão, baixe o PDF do comprovativo oficial ("Obter Comprovativo").',
            'Organize na pasta do cliente no Google Drive/computador com padrão: AAAA-MM_Tipo_NomeCliente.pdf.',
            'Envie no WhatsApp um resumo claro em português simples explicando o que foi feito e qual o próximo prazo.'
          ],
          tips: [
            'Um resumo claro gera muita confiança e reduz perguntas repetidas do cliente.',
            'Guarde comprovativos por pelo menos 4 anos (prazo de caducidade fiscal em Portugal).'
          ]
        }
      }
    ],

    independente_isento: [
      {
        id: 'ii_1',
        title: 'Conferir Recibos Verdes emitidos e faturas pendentes no e-Fatura',
        category: 'e-Fatura / Recibos',
        tutorial: {
          portalName: 'Portal das Finanças + e-Fatura',
          portalUrl: 'https://faturas.portaldasfinancas.gov.pt',
          steps: [
            'No Portal das Finanças, pesquise por "Faturas e Recibos Verdes" → "Consultar" e verifique todos os Recibos Verdes emitidos no mês.',
            'Confirme se a menção de isenção está correta: "IVA - regime de isenção [Art. 53.º]".',
            'Acesse faturas.portaldasfinancas.gov.pt → "Consumidor" e verifique se há faturas pendentes.'
          ],
          tips: [
            'Confira se nenhum recibo foi emitido com retenção na fonte ou IVA indevido.',
            'Se o cliente presta serviços para fora de Portugal (UE ou Brasil), valide as regras de localização do IVA.'
          ]
        }
      },
      {
        id: 'ii_2',
        title: 'Classificar despesas no e-Fatura (Pessoal vs. Atividade Profissional)',
        category: 'e-Fatura',
        tutorial: {
          portalName: 'Portal e-Fatura',
          portalUrl: 'https://faturas.portaldasfinancas.gov.pt',
          steps: [
            'Em faturas.portaldasfinancas.gov.pt, abra "Complementar Informação Faturas".',
            'Para cada despesa, indique primeiro se foi realizada "No âmbito da atividade profissional?" → Sim, Parcialmente ou Não.',
            'Se for despesa pessoal, classifique normalmente (Saúde, Educação, Habitação, Outros).',
            'Se for despesa da atividade (internet, equipamento, coworking, software), marque "Sim" ou "Parcialmente" e clique em "Guardar".'
          ],
          tips: [
            'Separar corretamente despesas da atividade ajuda a justificar deduções no Anexo B do IRS!',
            'Atenção: despesas pessoais nunca devem ser marcadas como 100% atividade profissional.'
          ]
        }
      },
      {
        id: 'ii_3',
        title: 'Verificar soma de faturamento acumulado (Alerta limite Art. 53.º — €15.000)',
        category: 'Art. 53 / Controle',
        tutorial: {
          portalName: 'Portal das Finanças — Consulta de Rendimentos',
          portalUrl: 'https://www.portaldasfinancas.gov.pt',
          steps: [
            'No Portal das Finanças, vá em "Faturas e Recibos Verdes" → "Consultar" e filtre de 01/01 até a data atual.',
            'Some o valor bruto de todos os Recibos Verdes emitidos no ano civil.',
            'Atualize o campo "Faturamento Acumulado no Ano (€)" aqui no OrganizaPT para monitorar o termômetro do Art. 53.º.',
            'Se passar de 80% do limite (€12.000), avise o cliente com antecedência sobre o planejamento para possível entrada no regime de IVA.'
          ],
          tips: [
            'Se ultrapassar €15.000 no ano, o cliente perde a isenção do Art. 53.º e precisa entregar Declaração de Alterações em janeiro do ano seguinte (ou de imediato se ultrapassar o limite agravado).',
            'Em caso de enquadramento complexo de IVA, oriente o cliente a consultar um Contabilista Certificado.'
          ]
        }
      },
      {
        id: 'ii_4',
        title: 'Conferir / apoiar Declaração Trimestral da Segurança Social Direta (SSD)',
        category: 'SSD (INSS PT)',
        tutorial: {
          portalName: 'Segurança Social Direta (SSD)',
          portalUrl: 'https://app.seg-social.pt',
          steps: [
            'Nos meses de Janeiro, Abril, Julho e Outubro (até o último dia do mês), acesse app.seg-social.pt.',
            'Faça login com NISS e senha do cliente.',
            'No menu lateral, clique em "Trabalho" → "Trabalhadores Independentes" → "Regime Declaração Trimestral".',
            'Informe os valores recebidos em cada um dos 3 meses do trimestre anterior (separando prestação de serviços vs. vendas).',
            'Confira a taxa de variação (-25% a +25% opcional), submeta e confira o documento de pagamento em "Conta Corrente".'
          ],
          tips: [
            'Mesmo que o cliente tenha faturado €0 no trimestre, a Declaração Trimestral É OBRIGATÓRIA para evitar multas!',
            'Se o cliente está no 1.º ano de atividade independente (isenção de 12 meses), confirme na SSD se a isenção está ativa.'
          ]
        }
      },
      {
        id: 'ii_5',
        title: 'Salvar comprovativos (e-Fatura / SSD / IRS Anexo B) e enviar resumo ao cliente',
        category: 'Entrega',
        tutorial: {
          portalName: 'Pasta do Cliente & WhatsApp',
          portalUrl: 'https://www.portaldasfinancas.gov.pt',
          steps: [
            'Salve o PDF da Declaração Trimestral da SSD e a guia de pagamento (se aplicável, vencimento geralmente dia 20 do mês seguinte).',
            'Salve o resumo de faturamento acumulado do ano e o percentual usado do teto do Art. 53.º.',
            'Envie a mensagem de fechamento mensal pelo WhatsApp com o status verde e próximo compromisso.'
          ],
          tips: [
            'Informe claramente o valor exato e a data limite de pagamento da Segurança Social para o cliente não pagar juros.'
          ]
        }
      }
    ],

    independente_iva: [
      {
        id: 'iv_1',
        title: 'Conferir Recibos Verdes emitidos com IVA e faturas pendentes no e-Fatura',
        category: 'Recibos / IVA',
        tutorial: {
          portalName: 'Portal das Finanças — Faturas e Recibos Verdes',
          portalUrl: 'https://www.portaldasfinancas.gov.pt',
          steps: [
            'Acesse portaldasfinancas.gov.pt → "Faturas e Recibos Verdes" → "Consultar".',
            'Confira se todos os recibos emitidos no mês têm a taxa de IVA correta (ex.: 23% Continente, ou regra de autoliquidação / isenção para UE/exportação).',
            'Acesse faturas.portaldasfinancas.gov.pt e verifique todas as faturas de compras com IVA dedutível da atividade.'
          ],
          tips: [
            'Separe em uma planilha: IVA Liquidado (cobrado dos clientes) vs. IVA Dedutível (pago em despesas da atividade).',
            'Verifique se o cliente tem despesas de atividade com faturas emitidas corretamente com o NIF dele.'
          ]
        }
      },
      {
        id: 'iv_2',
        title: 'Classificar faturas no e-Fatura separando Atividade (IVA dedutível) e Pessoal',
        category: 'e-Fatura',
        tutorial: {
          portalName: 'Portal e-Fatura',
          portalUrl: 'https://faturas.portaldasfinancas.gov.pt',
          steps: [
            'Entre em faturas.portaldasfinancas.gov.pt → "Consumidor" → "Complementar Informação Faturas".',
            'Para despesas ligadas à atividade profissional, assinale "Sim" ou "Parcialmente" no campo de atividade.',
            'Para despesas pessoais (Saúde, Educação, Habitação), assinale "Não" na atividade e escolha a categoria pessoal.',
            'Clique em "Guardar" em cada item.'
          ],
          tips: [
            'Atenção às regras de dedutibilidade do IVA (ex.: combustível gasolina normalmente não deduz IVA; gasóleo deduz 50% em casos específicos).'
          ]
        }
      },
      {
        id: 'iv_3',
        title: 'Preparar conferência da Declaração Periódica de IVA (Trimestral/Mensal)',
        category: 'IVA',
        tutorial: {
          portalName: 'Portal das Finanças — IVA',
          portalUrl: 'https://www.portaldasfinancas.gov.pt',
          steps: [
            'No Portal das Finanças, pesquise por "Entregar Declaração Periódica de IVA".',
            'Prazos do regime trimestral: entrega até dia 20 de Fevereiro (4º tri), Maio (1º tri), Agosto (2º tri) e Novembro (3º tri); pagamento até dia 25.',
            'Confira o total da base tributável e do IVA liquidado (Campo 3 e 4 para taxa normal 23%) e o IVA dedutível das despesas da atividade.',
            'Verifique se há operações intracomunitárias (clientes na UE exigem Declaração Recapitulativa de IVA).'
          ],
          tips: [
            'Importante: como assistente financeiro sem registro de Contabilista Certificado, organize todos os valores e rascunhos, mas em casos de IVA complexo ou contabilidade organizada recomende validação por um CC.',
            'Nunca deixe passar o dia 20 do mês de entrega do IVA!'
          ]
        }
      },
      {
        id: 'iv_4',
        title: 'Conferir / entregar Declaração Trimestral da Segurança Social Direta (SSD)',
        category: 'SSD (INSS PT)',
        tutorial: {
          portalName: 'Segurança Social Direta (SSD)',
          portalUrl: 'https://app.seg-social.pt',
          steps: [
            'Em Janeiro, Abril, Julho e Outubro, acesse app.seg-social.pt.',
            'Vá em "Trabalho" → "Trabalhadores Independentes" → "Regime Declaração Trimestral".',
            'Preencha os rendimentos SEM IVA de cada mês do trimestre anterior.',
            'Submeta e baixe o comprovativo + referência Multibanco para pagamento mensal.'
          ],
          tips: [
            'Atenção: na Segurança Social informa-se o valor BASE (sem o IVA cobrado do cliente)!'
          ]
        }
      },
      {
        id: 'iv_5',
        title: 'Salvar comprovativos (IVA, SSD, e-Fatura) e enviar resumo com guias ao cliente',
        category: 'Entrega',
        tutorial: {
          portalName: 'Portal das Finanças — Pagamentos',
          portalUrl: 'https://www.portaldasfinancas.gov.pt',
          steps: [
            'Baixe o documento de pagamento do IVA (DUC / Referência Multibanco) se houver imposto a pagar.',
            'Salve todos os PDFs (Recibos, Declaração de IVA, Declaração SSD) na pasta do mês do cliente.',
            'Envie mensagem ao cliente destacando: 1) Valor a pagar de IVA + vencimento; 2) Valor a pagar de SSD + vencimento; 3) Próximos passos.'
          ],
          tips: [
            'Sempre peça confirmação de pagamento das guias ao cliente antes do vencimento.'
          ]
        }
      }
    ]
  };

  // Portugal official fiscal deadlines
  const FISCAL_DEADLINES = [
    {
      id: 'dl_efatura',
      title: 'Validação anual do e-Fatura',
      termKey: 'e-Fatura',
      appliesTo: ['particular', 'independente_isento', 'independente_iva'],
      periodLabel: 'Até 25 de Fevereiro',
      description: 'Validar e classificar todas as faturas pendentes do ano anterior no portal faturas.portaldasfinancas.gov.pt.',
      getNextDate(now) {
        const y = now.getFullYear();
        let d = new Date(y, 1, 25, 23, 59, 59); // Feb 25
        if (now > d) d = new Date(y + 1, 1, 25, 23, 59, 59);
        return d;
      }
    },
    {
      id: 'dl_irs',
      title: 'Entrega do IRS (Modelo 3)',
      termKey: 'IRS',
      appliesTo: ['particular', 'independente_isento', 'independente_iva'],
      periodLabel: '1 de Abril a 30 de Junho',
      description: 'Submissão da declaração anual de IRS (Anexo A, Anexo B para independentes, Anexo J para rendimentos/contas no exterior).',
      getNextDate(now) {
        const y = now.getFullYear();
        let end = new Date(y, 5, 30, 23, 59, 59); // Jun 30
        if (now > end) end = new Date(y + 1, 5, 30, 23, 59, 59);
        return end;
      },
      isActiveWindow(now) {
        const m = now.getMonth(); // 3 = Apr, 4 = May, 5 = Jun
        return m >= 3 && m <= 5;
      }
    },
    {
      id: 'dl_ssd',
      title: 'Declaração Trimestral da Segurança Social Direta (SSD)',
      termKey: 'SSD',
      appliesTo: ['independente_isento', 'independente_iva'],
      periodLabel: 'Jan, Abr, Jul e Out (até último dia do mês)',
      description: 'Declaração obrigatória dos rendimentos do trimestre anterior para Trabalhadores Independentes em seg-social.pt.',
      getNextDate(now) {
        const y = now.getFullYear();
        const months = [0, 3, 6, 9]; // Jan, Apr, Jul, Oct
        for (const m of months) {
          const lastDay = new Date(y, m + 1, 0, 23, 59, 59);
          if (now <= lastDay) return lastDay;
        }
        return new Date(y + 1, 0, 31, 23, 59, 59);
      },
      isActiveWindow(now) {
        return [0, 3, 6, 9].includes(now.getMonth());
      }
    },
    {
      id: 'dl_iva',
      title: 'Declaração Periódica de IVA (Trimestral / Mensal)',
      termKey: 'IVA',
      appliesTo: ['independente_iva'],
      periodLabel: 'Trimestral: até dia 20 de Fev, Mai, Ago e Nov',
      description: 'Entrega da Declaração Periódica de IVA no Portal das Finanças (pagamento até dia 25). Regime mensal: até dia 20 de cada mês.',
      getNextDate(now) {
        const y = now.getFullYear();
        const months = [1, 4, 7, 10]; // Feb, May, Aug, Nov
        for (const m of months) {
          const due = new Date(y, m, 20, 23, 59, 59);
          if (now <= due) return due;
        }
        return new Date(y + 1, 1, 20, 23, 59, 59);
      },
      isActiveWindow(now) {
        return [1, 4, 7, 10].includes(now.getMonth());
      }
    }
  ];

  // Helper to clone checklist with initial demo statuses
  function buildChecklist(type, completedIds = []) {
    const todayIso = new Date().toISOString().slice(0, 10);
    return (CHECKLIST_TEMPLATES[type] || []).map((step) => {
      const done = completedIds.includes(step.id);
      return {
        id: step.id,
        title: step.title,
        category: step.category,
        completed: done,
        completedAt: done ? todayIso : null,
        tutorial: step.tutorial
      };
    });
  }

  // 3 Pre-registered realistic fictional clients
  const DEFAULT_CLIENTS = [
    {
      id: 'cli_mariana',
      name: 'Mariana Silva Costa',
      nif: '284910372',
      phone: '+351 912 345 678',
      email: 'mariana.costa@exemplo.pt',
      type: 'particular',
      rgpdSigned: true,
      accessStatus: 'subutilizador',
      planId: 'srv_mensal_basico',
      customMonthlyEur: null,
      extraServices: [
        { serviceId: 'srv_irs_simples', name: 'IRS Simples', priceEur: 35 }
      ],
      annualRevenueEur: 24500,
      fiscalProfile: createDefaultFiscalProfile({
        grossAnnualIncomeEur: 24500,
        efatura: {
          despesasGerais: 850,
          saude: 1450,
          educacao: 420,
          habitacao: 5400,
          lares: 0,
          ivaExigencia: 380,
          ginasios: 240
        },
        extras: { ppr: 0, donativos: 50 },
        activityExpensesEur: 0,
        ssdPaidAnnualEur: 0
      }),
      notes: 'Residente em Lisboa. Contrato por conta de outrem (Anexo A). Tem conta no Brasil — conferir Anexo J no IRS.',
      checklist: buildChecklist('particular', ['p_1', 'p_2', 'p_3']),
      createdAt: `${CURRENT_YEAR}-01-10`
    },
    {
      id: 'cli_rafael',
      name: 'Rafael Oliveira Mendes',
      nif: '291847563',
      phone: '+351 934 567 890',
      email: 'rafael.mendes@exemplo.pt',
      type: 'independente_isento',
      rgpdSigned: true,
      accessStatus: 'acesso_ok',
      planId: 'srv_mensal_indep_isento',
      customMonthlyEur: null,
      extraServices: [
        { serviceId: 'srv_irs_autonomo', name: 'IRS Autônomo/Exterior', priceEur: 65 }
      ],
      annualRevenueEur: 13200, // Próximo do limite de €15.000 do Art. 53 -> gera alerta amarelo/vermelho!
      fiscalProfile: createDefaultFiscalProfile({
        grossAnnualIncomeEur: 13200,
        efatura: {
          despesasGerais: 520,
          saude: 380,
          educacao: 0,
          habitacao: 3600,
          lares: 0,
          ivaExigencia: 120,
          ginasios: 0
        },
        extras: { ppr: 500, donativos: 0 },
        activityExpensesEur: 640,
        ssdPaidAnnualEur: 1850
      }),
      notes: 'Designer freelancer no Porto (Recibos Verdes - Art. 53). Atenção: faturamento acumulado já passou de €13.000!',
      checklist: buildChecklist('independente_isento', ['ii_1', 'ii_2']),
      createdAt: `${CURRENT_YEAR}-01-15`
    },
    {
      id: 'cli_camila',
      name: 'Camila Ferreira Santos',
      nif: '276543219',
      phone: '+351 965 432 109',
      email: 'camila.santos@exemplo.pt',
      type: 'independente_iva',
      rgpdSigned: false, // Pendente -> gera alerta de segurança!
      accessStatus: 'senha_pendente', // Pendente -> gera alerta vermelho!
      planId: 'srv_mensal_indep_iva',
      customMonthlyEur: 95, // Valor personalizado em Euros
      extraServices: [],
      annualRevenueEur: 34800,
      fiscalProfile: createDefaultFiscalProfile({
        grossAnnualIncomeEur: 34800,
        efatura: {
          despesasGerais: 920,
          saude: 900,
          educacao: 1100,
          habitacao: 4200,
          lares: 0,
          ivaExigencia: 210,
          ginasios: 180
        },
        extras: { ppr: 0, donativos: 0 },
        activityExpensesEur: 650, // Abaixo do necessário para justificar os 15% do regime simplificado!
        ssdPaidAnnualEur: 2900
      }),
      notes: 'Consultora de marketing em Braga. Regime trimestral de IVA. Aguardando assinatura do Termo RGPD e criação do Subutilizador.',
      checklist: buildChecklist('independente_iva', ['iv_1']),
      createdAt: `${CURRENT_YEAR}-02-02`
    }
  ];

  // Helper to generate realistic demo payments for current year
  function buildDefaultPayments() {
    const now = new Date();
    const curMonth = now.getMonth() + 1; // 1..12
    const pad = (n) => String(n).padStart(2, '0');
    const payments = [];
    let seq = 1;

    // Generate last 4 months up to current month (bounded within current year)
    const startMonth = Math.max(1, curMonth - 3);
    for (let m = startMonth; m <= curMonth; m++) {
      const isCurrent = m === curMonth;
      const rate = Number((6.10 + (m % 4) * 0.06).toFixed(2));

      payments.push({
        id: `pay_${seq++}`,
        date: `${CURRENT_YEAR}-${pad(m)}-05`,
        clientId: 'cli_mariana',
        serviceName: 'Plano Mensal Básico - Organização',
        amountEur: 30,
        eurRate: rate,
        amountBrl: Number((30 * rate).toFixed(2)),
        status: 'pago'
      });

      payments.push({
        id: `pay_${seq++}`,
        date: `${CURRENT_YEAR}-${pad(m)}-10`,
        clientId: 'cli_rafael',
        serviceName: 'Plano Mensal Independente - Isento IVA',
        amountEur: 50,
        eurRate: rate,
        amountBrl: Number((50 * rate).toFixed(2)),
        status: isCurrent ? 'previsto' : 'pago'
      });

      payments.push({
        id: `pay_${seq++}`,
        date: `${CURRENT_YEAR}-${pad(m)}-15`,
        clientId: 'cli_camila',
        serviceName: 'Plano Mensal Independente - Com IVA (Personalizado)',
        amountEur: 95,
        eurRate: rate,
        amountBrl: Number((95 * rate).toFixed(2)),
        status: isCurrent ? 'previsto' : 'pago'
      });
    }

    // Add a couple of one-off services (IRS / e-Fatura)
    payments.push({
      id: `pay_${seq++}`,
      date: `${CURRENT_YEAR}-${pad(Math.max(1, curMonth - 1))}-18`,
      clientId: 'cli_mariana',
      serviceName: 'Limpeza Anual e-Fatura',
      amountEur: 20,
      eurRate: 6.18,
      amountBrl: Number((20 * 6.18).toFixed(2)),
      status: 'pago'
    });

    payments.push({
      id: `pay_${seq++}`,
      date: `${CURRENT_YEAR}-${pad(curMonth)}-22`,
      clientId: 'cli_rafael',
      serviceName: 'IRS Autônomo/Exterior',
      amountEur: 65,
      eurRate: 6.20,
      amountBrl: Number((65 * 6.20).toFixed(2)),
      status: 'previsto'
    });

    return payments;
  }

  return {
    CURRENT_YEAR,
    ART53_LIMIT,
    GLOSSARY,
    DEFAULT_IRS_CAPS,
    createDefaultFiscalProfile,
    CLIENT_TYPES,
    ACCESS_STATUS,
    DEFAULT_SERVICES,
    CHECKLIST_TEMPLATES,
    FISCAL_DEADLINES,
    DEFAULT_CLIENTS,
    buildChecklist,
    buildDefaultPayments
  };
})();
