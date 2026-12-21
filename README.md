# Requisição de materiais: Almoxarifado Sede

Site para os gestores de unidade da Fundação Rio das Ostras de Cultura pedirem materiais ao almoxarifado. Funciona no celular e no computador.

**Como usar**
1. Escolha a unidade solicitante. Informar o nome de quem pede é opcional.
2. Busque os itens pelo código ou pela descrição e escolha as quantidades.
3. Toque em **Finalizar e gerar PDF**.

O PDF traz a data, a unidade, o código, a descrição e a quantidade pedida, uma coluna em branco para a quantidade enviada, um espaço para o número da requisição e as assinaturas de quem pediu e de quem enviou.

O site mostra só o código e a descrição de cada item. O saldo não aparece.

Tudo fica no arquivo `index.html`: a lista de itens, o logo e a biblioteca que gera o PDF (jsPDF).
