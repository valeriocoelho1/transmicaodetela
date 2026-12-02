# Changelog

Versões seguem [SemVer](https://semver.org/lang/pt-BR/). Cada versão é uma tag `vX.Y.Z` na `main`.

## Não lançado (previsto: 0.2.0)

### Interface

- O site passa a se chamar Transmitir tela (domínio `transmitirtela.com.br`).
- Salas com até 10 espectadores por padrão (`MAX_VIEWERS_PER_ROOM`), no lugar de 5.
- Landing page nova em pixel art, com "Como funciona", perguntas frequentes e "Quer contribuir?".
- Sala do anfitrião, espectador e 404 no mesmo visual, com lugares ocupados.
- Em janelas largas, o vão entre a tela e o quadro ao lado fica pequeno (no máximo 4rem), e a sobra de largura vai para a esquerda.
- Na página do anfitrião, a coluna ao lado mostra primeiro os espectadores, depois o link da sala e, por último, os avisos.
- Borda da tela fina e quadro do anfitrião e dos espectadores em vidro translúcido com desfoque, sobre um brilho suave no fundo da sala; a coluna lateral rola sem barra visível. Botões embaixo da tela com cantos arredondados.
- Fontes Tiny5 e Rubik servidas pelo próprio site.
- Nome na sala: cada pessoa começa com um nome aleatório, que pode trocar no topo da página, com um avatar da inicial.
- Lista de espectadores com os nomes no lugar dos lugares ocupados; o espectador vê o nome do anfitrião.
- Foto de perfil: a inicial do nome por padrão ou, se a pessoa quiser, um GIF escolhido pelo lápis entre quatro presets (Apontando, Gatinho, Dancinha e Linguinha). Mini perfil ao passar o mouse sobre uma pessoa, com a foto grande e o nome inteiro.
- Tela cheia no celular, inclusive no iPhone, girando para deitado ou em pé conforme o formato da tela transmitida.
- Carregamento com um círculo girando suave no lugar do quadrado.
- O espectador também vê a lista de espectadores, com o próprio nome marcado como "você".
- Vídeo maior: sala mais larga, sem o título "Sua sala", com o status na barra do topo.
- Botões principais da sala no vermelho da landing, no lugar do amarelo.
- Controles do vídeo (som e tela cheia) dentro da imagem, que somem quando o mouse fica parado, como num player de vídeo.
- A sala ocupa exatamente a janela, sem rolagem: o vídeo se ajusta ao espaço e a coluna lateral rola por dentro.
- O anfitrião não fica mais preso em "Reconectando…" quando a sala deixou de existir, e os dois lados voltam a conectar sozinhos depois que o servidor os desconecta por limite.
- O vídeo não cai mais quando só a conexão com o servidor cai: o espectador retoma a mesma vaga com uma chave de retomada (guardada por 20 segundos, `VIEWER_GRACE_MS`), e os espectadores seguem assistindo enquanto o anfitrião reconecta.
- Troca de rede (Wi-Fi para 4G, por exemplo) se resolve com um ICE restart na mesma conexão; só se isso não funcionar a conexão é refeita.

- Reações: quem assiste abre os emojis num botão pequeno embaixo do vídeo, toca num dos cinco (❤️ 😂 😮 👏 🔥) e a reação sobe pela tela, balançando, para o anfitrião e todos os espectadores, e some em poucos segundos.
- No espectador, o anfitrião sai da barra do topo ("Transmissão de …") e aparece no quadro dos espectadores, com a foto e o nome, sob o título "Anfitrião".

### Transmissão

- Corrigido: quando a sessão do anfitrião reiniciava (outra sala ou uma atualização do código em desenvolvimento), a prévia ficava preta, "Parar transmissão" não fazia nada e os espectadores ficavam esperando. Agora a página volta para "Compartilhar novamente".
- Captura limitada a 1920×1080: telas Retina e 4K deixam de derrubar o FPS e de pesar na CPU do anfitrião.
- VP9 preferido no vídeo (melhor para texto e telas), com os outros codecs como reserva.
- O anfitrião recria sozinho a conexão de um espectador que falha ou fica desconectado, até 3 vezes seguidas.
- Se o navegador recusar o pedido de áudio, a tela é compartilhada só com vídeo em vez de falhar, e o aviso explica como incluir o som.
- Enquanto a janela de compartilhamento não responde, dá para cancelar; depois de 8 segundos aparece um aviso explicando como liberar a permissão no Mac.
- Som do sistema no Mac a partir do Chrome ou Edge 141 com macOS 14.2: em tela inteira ou janela, a apresentação leva o som do computador. Sem a permissão de áudio do sistema no macOS, o aviso explica onde liberar.
- Ao compartilhar só uma janela (PowerPoint, Keynote), o navegador também oferece o som do sistema, no Windows e no Mac.
- Som em estéreo e com qualidade de música (Opus até 96 kbps), sem cancelamento de eco nem supressão de ruído, que distorciam música e vídeo.

### Segurança e operação

- `Content-Security-Policy` e `Strict-Transport-Security` no Caddy.
- Cache: `index.html` sem cache, `/assets/*` imutável.
- Limite de sockets simultâneos por endereço (`MAX_SOCKETS_PER_IP`, padrão 20).
- Reações limitadas a 5 por segundo por espectador; o excesso é descartado.
- Limite de criação de salas configurável (`ROOM_CREATE_LIMIT_PER_MINUTE`, padrão 10 por minuto por IP).
- coturn sem relay TCP, com banda limitada por sessão e faixas IPv6 privadas negadas.
- `multer` forçado para 2.5.0 ou mais (GHSA-q7qp-rjg7-q26m).
- Imagens Docker com a tag `APP_VERSION`, para rollback sem rebuild.
- Deploy automático com a tag do commit nas imagens: espera a API responder ao healthcheck e, se a versão nova não subir, volta sozinho para a anterior e não tenta o mesmo commit de novo. As 3 imagens mais recentes ficam guardadas para rollback manual.
- Dependências atualizadas: NestJS 12.6, `engine.io` 6.6.13, `ws` 8.23 (forçado por override) e React Router 8.5.3, corrigindo os alertas de segurança de produção do `pnpm audit`.
- `www.$DOMAIN` redireciona (301) para `https://$DOMAIN`, mantendo caminho e parâmetros.
- CI no GitHub Actions e deploy automático: cada push na `main` que passa nas verificações vai para a branch `production`, que a VM publica sozinha em até 2 minutos.

## 0.1.0

- MVP: criar sala, compartilhar a tela, assistir pelo link, P2P com STUN/TURN próprio, deploy com Docker Compose.
