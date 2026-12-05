# Phase · dashboard para iPad mini 3

Relógio flip inspirado no Braun Phase 2, clima do Open-Meteo e controle do Spotify pela Web API. Funciona no Safari 12 (iOS 12.5), sem servidor e sem dependências.

## Arquivos

`index.html`, `style.css` e `app.js` formam o app. A pasta `assets/` tem o logo, usado como máscara para mudar de cor em cada tema, e o ícone da Tela de Início.

## 1. Publicar no GitHub Pages

1. Crie um repositório público, por exemplo `phase`, e suba todo o conteúdo desta pasta na raiz.
2. Em Settings › Pages, escolha a branch `main` e a pasta `/ (root)`.
3. O endereço será `https://SEU-USUARIO.github.io/phase/`. O HTTPS é obrigatório para o login do Spotify.

Para testar sem Spotify, abra `https://SEU-USUARIO.github.io/phase/?demo=1`.

## 2. Criar o app no Spotify

1. Entre em developer.spotify.com/dashboard com a conta Premium e clique em Create app.
2. Em Redirect URIs, cadastre exatamente `https://SEU-USUARIO.github.io/phase/`, com a barra final. A tela de Ajustes do dashboard mostra o endereço certo para copiar.
3. Marque Web API e salve. Copie o Client ID.
4. Em User Management, adicione o e-mail da conta Spotify que vai usar o iPad, caso seja diferente da conta dona do app. O modo de desenvolvimento aceita até 5 usuários.

## 3. Configurar no iPad

1. Abra o endereço no Safari, toque na engrenagem, cole o Client ID e toque em Conectar.
2. Depois do login, toque em Compartilhar › Adicionar à Tela de Início e abra pelo ícone. Ele roda em tela cheia, sem barras.
3. Se o app da Tela de Início abrir desconectado (no iOS 12 ele não compartilha dados com o Safari), conecte pelo próprio app. Se o login não voltar para ele, use Ajustes › Transferir conexão: no Safari, toque em Mostrar chave e copie; no app, cole e toque em Usar chave colada.
4. Ajustes do iOS: Tela e Brilho › Bloqueio Automático › Nunca. Para travar o iPad no dashboard, ative Acessibilidade › Acesso Guiado e clique três vezes no botão de início com o app aberto.

## Como funciona

Depois do tempo definido nos ajustes (20 s por padrão), os controles somem e o relógio cresce. Um toque em qualquer ponto traz tudo de volta. Entre o pôr e o nascer do sol, o tema escuro vira o modo ambiente: dígitos âmbar, brilho noturno separado do diurno e um leve deslocamento a cada 90 s para não marcar a tela.

O tambor à direita do relógio controla o brilho. Arraste para cima ou para baixo. Uma página web não muda o brilho real da tela, então o app escurece a imagem por cima. Para economizar energia, deixe o brilho do iOS em torno de 50% e ajuste o resto pelo tambor.

Grupos do Google Home só aparecem na lista de saídas depois de iniciados uma vez pelo app do Spotify no celular. É uma limitação da Web API com dispositivos Cast. Depois disso, o dashboard controla a reprodução normalmente.

O brilho automático pela câmera é opcional e no iOS 12 só funciona no Safari em aba, porque o app da Tela de Início não tem acesso à câmera.

## Parâmetros de teste na URL

`?demo=1` ativa o player de demonstração, `?night=1` ou `?night=0` força noite ou dia, `?state=rest` abre em repouso, `?theme=light` abre no tema claro e `?time=21:48` fixa a hora exibida.
