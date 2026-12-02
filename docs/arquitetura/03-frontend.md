# Arquitetura, parte 3: frontend (`apps/web`)

React + Vite + TypeScript. CSS simples, sem biblioteca de componentes. Toda a mídia usa as APIs nativas do navegador.

## Rotas

| Rota | Tela |
| --- | --- |
| `/` | Início: explica em uma frase e tem o botão "Criar sala" |
| `/host/:roomId` | Anfitrião: compartilhar tela e encerrar embaixo do vídeo; ao lado, na ordem, erros (se houver), a lista de espectadores com nomes, o link da sala e, por último, os avisos (som não compartilhado, janela de compartilhamento travada) |
| `/r/:roomId` | Espectador: vídeo (com tela cheia) e os botões de reação, ou estado de espera; ao lado, o anfitrião (foto e nome) e a lista de espectadores, com o próprio nome marcado como "você" |

Nas duas telas da sala, a barra do topo mostra o status (Ao vivo, reconectando) e o nome da pessoa com um avatar da inicial. Nenhuma das duas mostra título visível ("Sua sala" e "Transmissão de {anfitrião}" ficam só para leitores de tela), para sobrar altura para o vídeo. No espectador, o anfitrião aparece no mesmo quadro dos espectadores, acima deles, com a foto, o nome e o título "Anfitrião" (e "reconectando…" quando ele cai). O perfil é o nome e, se a pessoa quiser, uma foto animada. O nome começa aleatório (animal + adjetivo) e a foto começa como a inicial do nome numa bolinha colorida; pelo lápis dá para trocar por um dos quatro GIFs (Apontando, Gatinho, Dancinha, Linguinha) ou voltar para "Inicial". Os dois ficam no `localStorage` (`display-name` e `profile-picture`, ausente quando é a inicial) e mudam pelo lápis, num editor que abre embaixo do perfil; a mudança vai para a sala por `user:profile`. As fotos são vídeos curtos em `src/assets/avatars/` (H.264 de 192 px, sem som, em loop, como um GIF bem mais leve), com uma imagem parada para quem pede menos movimento. Passar o mouse sobre uma pessoa da lista, sobre o próprio perfil ou, no espectador, sobre o anfitrião no quadro ao lado (ou focar com o teclado ou com um toque) abre um mini perfil com a foto grande, o nome inteiro e o papel na sala.

Tela cheia: com `requestFullscreen` na moldura do vídeo e, em celular, `screen.orientation.lock` para deitado ou em pé conforme o formato do vídeo recebido. No iPhone, que não tem tela cheia de elemento, usa o player nativo (`webkitEnterFullscreen`).
| `*` | Página não encontrada |

O link que o anfitrião envia é `<origem do site>/r/<roomId>`, montado com `window.location.origin`.

## Estrutura de pastas

```
apps/web/src/
  main.tsx                 App.tsx            routes.tsx
  config.ts                # constantes de captura e bitrate
  pages/                   HomePage.tsx  HostPage.tsx  ViewerPage.tsx  NotFoundPage.tsx
  components/              CopyButton.tsx  StatusPill.tsx  RemoteVideo.tsx  Layout.tsx
  hooks/                   useHostSession.ts  useViewerSession.ts
  lib/
    api.ts                 # fetch de /api (criar sala, consultar sala)
    signaling.ts           # fábrica do socket tipado
    capture.ts             # getDisplayMedia e mapeamento de erros
    host-token.ts          # leitura e escrita do hostToken no localStorage
    webrtc/
      host-broadcaster.ts  # um RTCPeerConnection por espectador
      viewer-receiver.ts   # um RTCPeerConnection que recebe
      ice-candidate-queue.ts  # fila de candidatos que chegam antes do remoteDescription
  styles.css
```

## Constantes (`config.ts`)

| Constante | Valor | Uso |
| --- | --- | --- |
| `CAPTURE_FRAME_RATE` | `30` | `frameRate` pedido ao `getDisplayMedia` |
| `CAPTURE_MAX_WIDTH` / `CAPTURE_MAX_HEIGHT` | `1920` / `1080` | Limite (`max`) da resolução de captura. Telas maiores (Retina, 4K) são reduzidas pelo navegador, o que mantém o FPS dentro dos 2 Mbps e poupa CPU, já que o anfitrião codifica uma vez por espectador |
| `VIDEO_MAX_BITRATE_BPS` | `2_000_000` | `maxBitrate` no `RTCRtpSender` |
| `VIDEO_MAX_FRAMERATE` | `30` | `maxFramerate` no `RTCRtpSender` |
| `HOST_PEER_RECOVERY_DELAY_MS` | `3_000` | Quanto tempo um peer pode ficar `disconnected` antes de o anfitrião tentar um ICE restart |
| `HOST_ICE_RESTART_TIMEOUT_MS` | `8_000` | Prazo para o ICE restart chegar a `connected` antes de o peer ser recriado |
| `HOST_PEER_MAX_RECOVERIES` | `3` | Recriações seguidas sem chegar a `connected` antes de desistir do peer |
| `VIEWER_FAILURE_TIMEOUT_MS` | `15_000` | Quanto tempo o espectador espera o vídeo voltar antes de mostrar "falhou" |

## Captura de tela (`lib/capture.ts`)

```ts
const stream = await navigator.mediaDevices.getDisplayMedia({
  video: { frameRate: { ideal: 30, max: 30 } },
  audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  selfBrowserSurface: 'exclude',
  surfaceSwitching: 'include',
  systemAudio: 'include', // tela inteira: oferece o som do computador
  windowAudio: 'system', // uma janela (PowerPoint, Keynote): oferece o som do computador
});
const [videoTrack] = stream.getVideoTracks();
videoTrack.contentHint = 'detail'; // tela com texto: prioriza nitidez
videoTrack.addEventListener('ended', onShareEnded);
```

Som:

| Onde | O que o navegador oferece |
| --- | --- |
| Uma guia, no Chrome ou no Edge (qualquer sistema) | O som da guia |
| Tela inteira ou janela, no Chrome ou no Edge do Windows | O som do sistema |
| Tela inteira ou janela, no Chrome ou no Edge do Mac | O som do sistema, a partir do Chromium 141 e do macOS 14.2, com a permissão "Gravação de Tela e Áudio do Sistema" para o navegador. Em Chromium mais antigo no Mac, `systemAudio` e `windowAudio` vão como `exclude` |
| Safari e Firefox | Nenhum som |

- O áudio vai sem cancelamento de eco, supressão de ruído e controle de ganho, que são feitos para voz e distorcem música, e com `contentHint = 'music'`.
- No Mac sem a permissão, a faixa de som pode chegar já encerrada ou encerrar logo depois. Ela é descartada e o anfitrião vê o aviso de som ausente.
- Ao receber a resposta de cada espectador, o anfitrião acrescenta `stereo=1;maxaveragebitrate=96000` à linha `fmtp` do Opus (`lib/webrtc/opus.ts`). Sem isso, o WebRTC manda o som em mono e com bitrate de voz. Custa até cerca de 96 kbps a mais de upload por espectador.

Regras:

- Só chamar a partir de um clique do usuário (o navegador exige).
- As opções além de `video` e `audio` são dicas e podem não existir em todo navegador. Se o TypeScript não conhecer alguma, faça um cast local, sem `any` espalhado.
- O áudio pode vir ausente mesmo pedido: a pessoa pode não marcar a opção de som, ou o navegador não oferecer. Depois da captura, se não houver faixa de som (ou se ela encerrar sozinha), mostre ao anfitrião o aviso de som ausente (`NO_AUDIO_SHARED_MESSAGE`), que explica a opção de som da guia e do sistema e a permissão do Mac.
- Se `navigator.mediaDevices?.getDisplayMedia` não existir, mostre a mensagem de navegador sem suporte e desabilite o botão.
- Mapeamento de erros por `error.name`:

| Erro | Mensagem (pt-BR) |
| --- | --- |
| `NotAllowedError` | Você cancelou ou não permitiu o compartilhamento. |
| `NotFoundError` | Nenhuma tela disponível para compartilhar. |
| `NotReadableError` | O sistema impediu a captura da tela. |
| outros | Não foi possível iniciar o compartilhamento. |

## `HostBroadcaster` (`lib/webrtc/host-broadcaster.ts`)

Mantém `Map<viewerId, { pc, queue }>` e o conjunto `knownViewers`. Interface:

| Método | O que faz |
| --- | --- |
| `setIceServers(list)` | Atualiza os servidores ICE usados nas próximas conexões |
| `addViewer(viewerId)` | Registra o espectador. Se há stream ativa, cria o peer |
| `removeViewer(viewerId)` | Fecha o peer e remove |
| `start(stream)` | Guarda a stream e cria um peer para cada espectador conhecido |
| `stop()` | Fecha todos os peers e esquece a stream. Mantém `knownViewers` |
| `rebuildAll()` | Fecha todos os peers e recria (usado ao começar a transmitir) |
| `resume()` | Depois de reconectar o socket: recria só os peers que não estão `connected` |
| `handleAnswer(viewerId, sdp)` | `setRemoteDescription`, depois esvazia a fila de candidatos |
| `handleIce(viewerId, candidate)` | Se já há `remoteDescription`, `addIceCandidate`; senão, enfileira |
| `dispose()` | `stop()` e remove ouvintes |

Criação de um peer, nesta ordem (validada em protótipo):

1. `new RTCPeerConnection({ iceServers })`.
2. `stream.getTracks().forEach(t => pc.addTrack(t, stream))`.
3. Preferência de codec: se o navegador consegue enviar VP9, `setCodecPreferences` no transceiver de vídeo com a lista de `RTCRtpReceiver.getCapabilities('video')` reordenada com VP9 primeiro (os outros codecs ficam, na ordem original, como reserva para quem não decodifica VP9). VP9 comprime texto e telas melhor que o VP8 padrão.
4. No sender de vídeo: `getParameters()`, garantir `encodings[0]`, definir `maxBitrate` e `maxFramerate`, `setParameters()`.
5. `pc.onicecandidate`: se `e.candidate`, emitir `signal:ice { viewerId, candidate: e.candidate.toJSON() }`.
6. `pc.onconnectionstatechange`: em `failed`, ou em `disconnected` que não volta a `connected` em `HOST_PEER_RECOVERY_DELAY_MS`, tentar primeiro um ICE restart no mesmo peer (`createOffer({ iceRestart: true })`), que resolve troca de rede (Wi-Fi para 4G) sem refazer a conexão. Se falhar de novo ou não conectar em `HOST_ICE_RESTART_TIMEOUT_MS`, recriar o peer (nova oferta). Depois de `HOST_PEER_MAX_RECOVERIES` recriações seguidas sem conexão, fechar o peer e avisar a UI (`peerFailed`); o espectador cai no estado "falhou" e pode tentar de novo. Chegar a `connected` zera a contagem. Como o espectador sempre troca o peer ao receber oferta, a recuperação mantém o anfitrião como único ofertante.
7. `createOffer()`, `setLocalDescription(offer)`, emitir `signal:offer { viewerId, sdp: pc.localDescription.toJSON() }`.

O anfitrião é sempre o ofertante. Nunca crie oferta no espectador.

## `ViewerReceiver` (`lib/webrtc/viewer-receiver.ts`)

| Método | O que faz |
| --- | --- |
| `handleOffer(sdp)` | Se a oferta tem o mesmo id de sessão (`o=`) do peer atual, é um ICE restart: responde no mesmo peer. Senão, fecha o peer anterior (se houver) e cria um novo. `pc.ontrack` entrega `e.streams[0]`. `setRemoteDescription(offer)`, esvazia a fila, `createAnswer()`, `setLocalDescription`, emite `signal:answer` |
| `handleIce(candidate)` | Mesma regra de fila do anfitrião |
| `close()` | Fecha o peer e entrega `null` ao `onStream` |

`pc.onconnectionstatechange`: `connected` leva a UI para "assistindo"; `failed` leva para "falhou" depois de `VIEWER_FAILURE_TIMEOUT_MS` sem recuperação (ou para "aguardando", se o anfitrião está fora); `disconnected` é tolerado nesse meio-tempo.

## Hooks de sessão

Ambos recebem o `roomId`, criam o socket via `lib/signaling.ts` e expõem estado pronto para a UI.

**Regra de reconexão (vale para os dois):** registre `socket.on('connect', join)`. O Socket.IO reconecta sozinho; a cada `connect` (inclusive o primeiro) o hook refaz o `join`. A queda do socket não fecha peers nem para o vídeo. No anfitrião, depois de um novo `join` bem-sucedido, chame `broadcaster.resume()` se havia stream ativa e reemita `host:live { live: true }`; sem stream, reemita `host:live { live: false }`. O espectador guarda em memória o `viewerId` e o `resumeToken` do último `ack` e manda `resume` no `join` seguinte, com `needsOffer` quando o peer dele não está `connected`. Enquanto o socket está fora, o espectador que assiste mostra "Reconectando…" na barra; se o anfitrião está fora, "Anfitrião reconectando…". Depois de uma desconexão do servidor sem `room:ended` (limite atingido), os dois reconectam sozinhos em 2 segundos. No `pagehide`, os dois fecham o socket de propósito.

### `useHostSession(roomId)`

Lê o token com `getHostToken(roomId)`. Sem token: estado `forbidden`.

| Estado | Quando |
| --- | --- |
| `connecting` | Socket conectando ou `host:join` em andamento |
| `forbidden` | Não há `hostToken` guardado para esta sala |
| `not_found` | `ack` com `ROOM_NOT_FOUND` ou `INVALID_TOKEN` |
| `ready` | Dentro da sala, sem transmitir |
| `starting` | Seletor de tela aberto |
| `live` | Transmitindo |
| `reconnecting` | Socket caiu |
| `ended` | Sala encerrada ou aberta em outra aba (`room:host-replaced`) |

Expõe: `state`, `viewerCount`, `maxViewers`, `previewStream`, `error`, `startSharing()`, `stopSharing()`, `endRoom()`.

- `startSharing()`: captura a tela, `broadcaster.start(stream)`, `host:live { live: true }`.
- `stopSharing()` e o evento `ended` da track: param as tracks, `broadcaster.stop()`, `host:live { live: false }`, volta para `ready`.
- `endRoom()`: `host:end`, limpa o token do `localStorage`, estado `ended`.
- Reações: `room:reaction` entra em `reactions`, que a prévia mostra subindo.
- Eventos: `viewer:joined` chama `addViewer`; `viewer:left` chama `removeViewer`; `signal:answer` e `signal:ice` vão para o broadcaster.

### `useViewerSession(roomId)`

| Estado | Quando |
| --- | --- |
| `connecting` | Conectando e entrando |
| `not_found` | `ack` com `ROOM_NOT_FOUND` |
| `full` | `ack` com `ROOM_FULL` |
| `waiting` | Dentro da sala e o anfitrião não está transmitindo |
| `watching` | Recebendo vídeo |
| `reconnecting` | Socket caiu |
| `failed` | Conexão WebRTC falhou |
| `ended` | `room:ended` (guarda o motivo) |

Expõe: `state`, `stream`, `hasAudio`, `endedReason`, `reactions`, `sendReaction(reaction)`, `retry()`.

- `sendReaction(reaction)`: manda `reaction:send` e mostra a reação na hora na própria tela; `room:reaction` mostra as dos outros.

- `room:status { live: false }` leva para `waiting` e fecha o receiver.
- `retry()`: desconecta e conecta o socket de novo (novo `viewer:join`).

## Componentes

- `RemoteVideo`: `<video autoPlay playsInline muted>` com `srcObject = stream`. Botão "Ativar som" / "Desativar som" (gesto do usuário) e botão "Tela cheia" (`requestFullscreen`, se existir). Se `hasAudio` for falso, mostra "Esta transmissão está sem áudio."
- Prévia local do anfitrião: `<video muted>` pequeno, só como confirmação visual.
- `CopyButton`: `navigator.clipboard.writeText` com tratamento de falha (seleciona o texto do campo como alternativa). Texto "Copiar link" e depois "Link copiado".
- `StatusPill`: rótulo curto com cor semântica e texto (não depender só de cor).
- `ReactionPicker`: embaixo do vídeo do espectador, à esquerda, um botão pequeno com um rostinho ("Abrir reações"). Ele abre uma pílula de vidro com os cinco emojis (❤️ 😂 😮 👏 🔥, lidos como "Reagir com coração" etc.), que fica aberta para mandar várias seguidas e fecha no X, com Esc ou com um clique fora. Ignora cliques a menos de 250 ms do anterior (`REACTION_SEND_INTERVAL_MS`), para ficar abaixo do limite da API.
- Vidro (`.glass`): a borda da tela (fina, de 10 px), e o quadro do anfitrião e dos espectadores são superfícies translúcidas com desfoque (`backdrop-filter`), borda clara de 1 px e cantos arredondados, sobre um brilho colorido suave que se move devagar no fundo da sala. A lista de espectadores não tem altura própria: a coluna lateral rola por dentro, sem barra de rolagem visível. Os botões embaixo da tela mantêm o visual sólido do site (cor cheia e sombra deslocada), com cantos arredondados.
- `ReactionLayer`: camada sobre o vídeo (também na tela cheia e na prévia do anfitrião), abaixo dos controles e sem receber cliques. Cada reação nasce no canto inferior direito, sobe balançando para um lado sorteado e some em 2,8 s, como nas lives de rede social; ao fim da animação sai da lista. No máximo 30 na tela (`MAX_FLOATING_REACTIONS`). Com `prefers-reduced-motion`, só aparece e some, sem subir.

## Textos da interface (pt-BR)

| Onde | Texto |
| --- | --- |
| Início, título | Transmitir tela |
| Início, descrição | Crie uma sala, compartilhe a tela do computador e envie o link. Quem tiver o link assiste pelo navegador, sem cadastro. |
| Início, aviso | A transmissão é direta entre navegadores: o anfitrião e os espectadores podem ver o endereço IP uns dos outros. |
| Início, botão | Criar sala (durante: Criando sala…) |
| Início, erro geral | Não foi possível criar a sala. Tente novamente em instantes. |
| Início, erro 429 | Muitas tentativas. Aguarde um minuto. |
| Início, erro 503 | O servidor está lotado agora. Tente novamente mais tarde. |
| Anfitrião, título | Sua sala (só para leitores de tela) |
| Anfitrião, limite | Até {maxViewers} espectadores ao mesmo tempo. |
| Anfitrião, contador | N/{maxViewers}, lido como 0 espectadores / 1 espectador / N espectadores |
| Anfitrião, lista vazia | Ninguém assistindo ainda. Envie o link da sala. |
| Espectador, quadro ao lado | Anfitrião · {foto} {nome do anfitrião} · Espectadores |
| Espectador, reações | Reagir com coração · risada · uau · aplausos · fogo |
| Anfitrião, botões | Compartilhar tela · Parar transmissão · Compartilhar novamente · Encerrar sala |
| Anfitrião, sem acesso | Você não tem acesso de anfitrião a esta sala. |
| Anfitrião, outra aba | Esta sala foi aberta em outra aba. |
| Navegador sem suporte | Este navegador não permite compartilhar a tela. Use um navegador de computador atualizado. |
| Sala inexistente | Sala não encontrada ou já encerrada. |
| Espectador, conectando | Conectando à sala… |
| Espectador, aguardando | Aguardando o anfitrião iniciar a transmissão. |
| Espectador, sala cheia | A sala está cheia. Tente novamente mais tarde. |
| Espectador, reconectando | Conexão perdida. Reconectando… |
| Espectador, falha | Não foi possível receber o vídeo. Verifique sua rede e tente novamente. (botão: Tentar novamente) |
| Encerrada, `HOST_ENDED` | A transmissão foi encerrada pelo anfitrião. |
| Encerrada, `HOST_TIMEOUT` | O anfitrião saiu e a sala foi encerrada. |
| Encerrada, `EXPIRED` | A sala expirou. |

Os textos de estado ficam em uma região com `aria-live="polite"`.

## Estilo

Um arquivo `styles.css` com variáveis CSS, tema claro e escuro por `prefers-color-scheme`, contêiner centralizado, foco visível, layout que funciona a partir de 360 px de largura. O vídeo ocupa a largura disponível mantendo a proporção. Sem bibliotecas, sem imagens de marca, sem nome de produto.

## Proxy de desenvolvimento

`vite.config.ts` encaminha `/api` e `/socket.io` (com `ws: true`) para `http://localhost:3000`. Assim o front usa URLs relativas em desenvolvimento e produção, e não precisa de CORS no caminho normal.

## Testes

- **Vitest (jsdom):** `ice-candidate-queue`, mapeamento de erros de captura, formatação do contador, leitura e escrita do `hostToken`.
- **Playwright (pasta `e2e/`):** fluxo completo com captura de tela simulada, descrito nas Fases 2 e 4.
