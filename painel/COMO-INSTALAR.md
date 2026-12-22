# Painel do Almoxarifado: como instalar

São três partes, feitas uma vez só:

1. **A planilha do Google**, que recebe as requisições do site e guarda o histórico.
2. **O site**, que passa a enviar cada requisição para essa planilha. Essa parte é com o Claude: é só mandar para ele o endereço do passo 1.
3. **O Painel no seu computador**, que avisa quando chega requisição nova, mostra as unidades, imprime e marca as entregas.

---

## 1. Criar a planilha e o serviço que recebe as requisições

1. No Google Drive, crie uma planilha nova. Dê o nome **Requisições do almoxarifado**.
2. Na planilha, abra o menu **Extensões > Apps Script**.
3. Apague todo o código que aparece no editor e cole o conteúdo do arquivo `apps-script/Code.gs`.
4. Clique em **Salvar projeto** (o ícone de disquete).
5. Clique no botão azul **Implantar > Nova implantação**.
6. Em **Selecionar tipo** (a engrenagem), escolha **App da Web** e preencha assim:
   - Descrição: `Requisições`
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
7. Clique em **Implantar** e depois em **Autorizar acesso**. Escolha a sua conta do Google.
   - Se aparecer o aviso "O Google não verificou este app", clique em **Avançado** e depois em **Acessar Requisições (não seguro)**. O aviso aparece porque o programa foi criado por você e não passou pela revisão do Google.
   - Clique em **Permitir**.
8. Copie o **URL do app da Web**. Ele começa com `https://script.google.com/macros/s/` e termina com `/exec`.

Guarde esse endereço: ele é usado nas partes 2 e 3.

> "Qualquer pessoa" significa que qualquer um com o endereço pode **enviar** uma requisição, que é o que o site faz. Só o seu computador consegue **ler** as requisições e marcar entregas.

## 2. Ligar o site à planilha

Mande o endereço do passo 1.8 para o Claude. Ele coloca o endereço no site e publica a versão nova.

Depois disso, o botão do site passa a se chamar **"Finalizar e enviar pedido"**. O gestor continua recebendo o PDF no aparelho.

## 3. Instalar o Painel no computador

1. Baixe o instalador por este link: https://github.com/pereirajoaovct-cpu/requisicao-almoxarifado/releases/latest/download/Instalar-Painel-do-Almoxarifado.exe
   Depois abra o arquivo **Instalar-Painel-do-Almoxarifado.exe**, que fica na pasta Downloads.
2. O Windows pode mostrar "O Windows protegeu o computador". Isso acontece porque o programa não tem assinatura digital paga. Clique em **Mais informações** e depois em **Executar assim mesmo**.
3. Siga o instalador. No final, o Painel abre sozinho.
4. Cole o endereço do passo 1.8 e clique em **Conectar**.

Pronto. A partir daí:

- O Painel abre junto com o Windows e fica no **ícone da estrela, ao lado do relógio**. Fechar a janela não fecha o programa. Para sair de verdade, clique com o botão direito no ícone e escolha **Sair**.
- A cada 30 segundos ele confere se chegou requisição nova. Quando chega, aparece um **aviso do Windows**. Clique no aviso para abrir a requisição.
- Na coluna da esquerda ficam **todas as unidades**, com o número de requisições pendentes de cada uma.
- Na requisição aberta você pode **Imprimir** (abre a janela de impressão do Windows), **Salvar PDF** e **Marcar como entregue**. Uma entrega marcada por engano volta com **Voltar para pendente**.
- Se a internet cair, as entregas marcadas ficam guardadas e vão para a planilha quando a conexão voltar.

## Perguntas comuns

**O aviso não aparece.** Confira, em Configurações do Windows > Sistema > Notificações, se as notificações estão ligadas e se o "Não incomodar" está desligado. O Painel precisa estar aberto, no ícone ao lado do relógio.

**Quero usar o Painel em outro computador.** Por segurança, a planilha só aceita um computador. Para trocar:
1. No Apps Script da planilha, escolha a função **liberarComputador** na lista ao lado do botão **Executar** e clique em **Executar**.
2. No computador novo, instale o Painel e conecte com o mesmo endereço.

**Mudei o código do Apps Script.** Para o endereço continuar o mesmo, use **Implantar > Gerenciar implantações**, clique no lápis, escolha **Versão: Nova versão** e clique em **Implantar**. Não crie uma implantação nova.

**Onde fica o histórico?** Na própria planilha, na aba **Requisicoes**: uma linha por requisição, com a data, a unidade, os itens, a situação e a data da entrega.

---

## Para quem for mexer no código

- `apps-script/Code.gs`: o serviço que fica na planilha.
- `app/`: o Painel (Electron). Para testar, rode `npm install` e depois `npm start`.
- O instalador é gerado sozinho pelo GitHub (Actions, "Instalador do Painel") sempre que o código em `app/` muda, e fica na página de Releases. Para gerar no seu computador, rode `npm run dist` no Windows ou `npm run dist-linux` no Linux (este não precisa do Wine).
- Ao mudar o aplicativo, aumente a versão em `app/package.json` para ela sair como uma versão nova.
- `app/src/pdf-requisicao.js` monta o PDF. O mesmo arquivo é usado pelo site, para os dois saírem iguais.
