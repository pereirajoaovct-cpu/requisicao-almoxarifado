# Requisição de materiais: Almoxarifado Sede

Site para os gestores de unidade da Fundação Rio das Ostras de Cultura pedirem materiais ao almoxarifado. Funciona no celular e no computador.

**Como usar**
1. Escolha a unidade solicitante.
2. Busque os itens pelo código ou pela descrição e escolha as quantidades.
3. Toque em **Finalizar e gerar PDF**.

O PDF traz a data, a unidade solicitante, o código, a descrição, a unidade de medida (unidade, peça, resma, litro, galão ou quilo) e a quantidade pedida, uma coluna em branco para a quantidade enviada, um espaço para o número da requisição e as assinaturas do requisitante e do responsável pelo almoxarifado. Cada página ocupa só a metade de cima da folha A4. Pedidos maiores continuam nas páginas seguintes, que repetem o cabeçalho e as assinaturas.

O site lista os materiais do Almoxarifado Sede liberados para pedido (limpeza, escritório/papelaria, copa e pneus), com o código e a descrição de cada um. O saldo não aparece.

Tudo fica no arquivo `index.html`: a lista de itens, o logo e a biblioteca que gera o PDF (jsPDF).

## Outras pastas

- `painel/`: o **Painel do Almoxarifado**, aplicativo para Windows que recebe as requisições, avisa quando chega uma nova, imprime e marca entregas. Ele vem com o serviço da planilha do Google (`painel/apps-script/Code.gs`). Veja como instalar em `painel/COMO-INSTALAR.md`.
- `fonte-site/`: o modelo e a lista de itens do site. Para gerar o `index.html`, rode `python3 fonte-site/construir.py`.
