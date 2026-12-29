# Toubrasa Restaurante — projeto estático para GitHub Pages

Cardápio responsivo com busca, carrinho, checkout e painel para acompanhar pedidos no próprio site. Não usa Google Maps nem exige chave de API.

## Fluxo dos pedidos

1. Adicione produtos ao carrinho e avance para o checkout.
2. Para entrega, informe endereço; o atendente pode registrar a distância manual e digita a taxa de entrega.
3. Ao registrar, o pedido é salvo neste navegador, o formulário e o carrinho são limpos, e a página do cardápio continua aberta para novos pedidos.
4. O WhatsApp abre em **outra aba** com a mensagem pronta. É necessário conferir e tocar em **Enviar** no WhatsApp.
5. Use **Acompanhar pedidos** para editar os dados e itens de pedidos em andamento, imprimir a comanda, avançar status, cancelar ou marcar como entregue. O botão **Limpar entregues** apaga somente os pedidos concluídos; pedidos abertos e cancelados ficam preservados.

## Limitações importantes

O WhatsApp `wa.me` não permite que um site estático envie mensagens silenciosamente em nome do usuário. A página pode apenas abrir uma conversa pré-preenchida; o envio final precisa ser confirmado no WhatsApp. Envio realmente automático requer WhatsApp Business Platform/Cloud API, credenciais e um backend protegido (por exemplo, uma Supabase Edge Function). Nunca coloque o token da API do WhatsApp no JavaScript público.

Os pedidos do painel ficam no `localStorage` do navegador atual. Não são sincronizados entre aparelhos, navegadores ou atendentes e podem ser apagados ao limpar os dados do navegador. Para operação compartilhada, será necessário banco/backend com autenticação. O painel não é área administrativa protegida: qualquer pessoa que abra o site nesse navegador pode alterar o status ou taxa.

## Configuração e publicação

O WhatsApp configurado em `cardapio.json` é `556599223473`. Confirme que esse número está correto. Não há processamento de pagamento; pedido e taxa devem ser confirmados pelo restaurante.

Envie os arquivos da pasta para a branch `main` do GitHub. Em **Settings → Pages**, selecione **GitHub Actions** como fonte; `.github/workflows/pages.yml` publica atualizações automaticamente. Para testar localmente, execute `python3 -m http.server 8000` nesta pasta e abra `http://localhost:8000`.
