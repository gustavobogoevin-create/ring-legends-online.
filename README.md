# Ring Legends — Online (Etapa 3 + visual/personalização)

Servidor + cliente na mesma pasta. **Sem dependências** (só Node 18+).

## Rodar local
    node server.js
Abra http://IP-DO-PC:3000 em dois celulares (mesma rede Wi-Fi).

## Publicar (precisa de HTTPS/WSS para funcionar no celular)
Render, Railway ou Fly.io: crie um serviço Node, comando `node server.js`.
Ele usa a variável PORT automaticamente e serve o jogo (index.html) na mesma URL.

## Variáveis opcionais
- FILL_BOTS=0 → não completa a fila com CPU após 20s
- HP=100 → vida inicial (útil para testes)
- PORT=3000

## Como funciona
- Servidor autoritativo a 30 Hz: o celular envia só joystick e botões; o servidor decide golpes, agarrões e queda do ringue.
- Modos: 1x1, 2x2, 4x4 e TODOS CONTRA TODOS (6 lutadores, vence o último de pé). Fila completa com CPU após 20s, salas com código/link (?room=CODE), ranking salvo em data.json.
- Queda de conexão: a CPU assume o lutador após 3s; ao reconectar (até 60s) você volta ao controle.

## Limitações conhecidas
- Sem predição local: o movimento tem o atraso do ping (ok em 4G/Wi-Fi bons).
- Identidade por token no aparelho (sem login). Ranking em arquivo: use disco persistente se hospedar.
- Testado aqui só localmente (Node); ainda não em celulares reais.

## Novidades
- Personalização: pele, camisa, shorts, 12 itens de cabeça, 7 de rosto, 6 de costas e 7 de cintura (cartola, viking, patinho, capa, asas, cauda de dino, tutu, boia de pato, fralda...). A aparência vai para os outros jogadores online.
- Botão ESQUIVA (rolamento com invulnerabilidade), movimento com inércia, avanço nos golpes, câmera automática (desligável em Config.).

## Evento de Natal, provocar, presentes e surpresa
- Natal: neve, árvores, luzes piscando e música no menu (liga/desliga em Config.). Visuais grátis: gorro, rena, árvore, elfo, barba, suéteres, saco de presentes, cachecol e guirlanda.
- PROVOCAR: dança que enche um pouco o especial (deixa você exposto). Presentes no ringue: +25 de vida, especial cheio ou velocidade por 8s (também no online).
- Surpresa de aniversário: no `index.html`, troque `const BDAY="2026-12-06"` pela data (AAAA-MM-DD). A tela só aparece nesse dia e some depois que a pessoa toca em "BORA LUTAR!". Para testar: abra o link com `?aniv=teste`.

## Arenas
Arena Principal, Praia ao Pôr do Sol, Vulcão, Espaço Sideral e Ártico Congelado (menu → Arenas). No online vale a arena do anfitrião da sala (ou do primeiro jogador da fila).

## Arenas e físico
- 8 arenas (Principal, Praia, Vulcão, Espaço, Ártico, Subsolo Clandestino, Coliseu de Areia, Dojo). Online vale a arena do anfitrião da sala (ou de quem entrou primeiro na fila).
- Todos os lutadores têm físico musculoso de anime de luta, com cabelos espetados/rabo/longo, cicatrizes, olhar assassino, calças de kimono e presets em Personalizar. São visuais originais: não há personagens de animes protegidos por direitos autorais.
