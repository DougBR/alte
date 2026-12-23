# Alte | Alte Schwede | Velha

O jogo da velha mais divertido do mundo: na web, no Android e no iPhone.

Começou como o [tutorial do React](http://react.dev/learn/tutorial-tic-tac-toe) e cresceu. É um projeto para diversão e evolução própria.

- **Dois modos:** Clássico, e Infinito, em que cada lado só tem três peças e a quarta apaga a mais antiga.
- **Bot em quatro níveis.** O Gênio usa busca minimax com poda [alfa-beta](https://en.m.wikipedia.org/wiki/Alpha–beta_pruning) e, no Clássico, não perde.
- **Com amigo no mesmo aparelho**, ou **online**: partida rápida valendo pontos ou sala com código, com revanche e reações.
- **Ranking geral e dos últimos 7 dias**, com pontos no sistema Elo.
- **Histórico** com replay de cada partida, estatísticas e conquistas.
- **Sete idiomas:** português, inglês, chinês, híndi, espanhol, árabe e francês, conforme o aparelho ou à escolha no Perfil.
- Sons, vibração, avisos, tema de dia e de noite, e funciona sem internet.

## Rodar

Precisa do Node 24.

```bash
npm install
npm run server  # ranking e online, em http://localhost:4100
npm run dev     # o jogo, em http://localhost:5173
npm test
```

O endereço do servidor é `VITE_API_URL`: em `.env.development` para desenvolver e em `.env.production` para o que é publicado. Sem ele o jogo funciona sozinho no aparelho: as telas de ranking e online avisam que não estão no ar, e os pontos ficam guardados até haver um servidor.

## Como é feito

| Pasta | O que tem |
|---|---|
| `shared/` | Regras, bot e pontuação, usados pelo jogo **e** pelo servidor |
| `src/` | O jogo (React + Vite) |
| `src/i18n/` | Os textos, um arquivo por idioma; um teste confere se nenhum ficou faltando |
| `server/` | Ranking, histórico e partidas online (Cloudflare Workers + Durable Object com SQLite) |
| `ios/`, `android/` | Os apps, gerados pelo Capacitor |

O servidor não acredita no resultado que o jogo manda. Partidas online são jogadas nele; partidas contra o bot são refeitas jogada a jogada, e cada jogada do bot precisa ser uma que aquele nível faria. Por isso, **mudar um nível em `shared/bot.js` faz o servidor recusar partidas de versões antigas do app**.

Não há senha nem e-mail: o perfil é um apelido e um código secreto, que também serve para entrar em outro aparelho.

## Publicar

**Servidor:** roda no plano grátis da Cloudflare, sem máquina para cuidar.

```bash
npx wrangler login      # só na primeira vez
npm run deploy:server
```

Tudo fica num único Durable Object: o banco SQLite, que é permanente, e as partidas em andamento, que ficam na memória e se perdem quando se publica uma versão nova. O plano grátis dá 100 mil pedidos por dia (20 mensagens de partida contam como um); se acabar, o ranking e o online param até a meia-noite UTC e o resto do jogo continua.

**Web:** `npm run deploy` publica no GitHub Pages, com o servidor de `.env.production`.

**Apps:**

```bash
npm run cap -- ios local        # simulador, com o servidor deste Mac
npm run cap -- android local    # emulador, idem
npm run cap -- android network  # celular na mesma rede
npm run cap -- ios              # com o servidor publicado
npx cap open ios                # Xcode, para assinar e enviar à loja
npx cap open android            # Android Studio, idem
```

O Android precisa de `ANDROID_HOME` e do Java que vem com o Android Studio em `JAVA_HOME`. O logo é `public/favicon.svg`. Ícones e telas de abertura dos apps saem de `assets/`, com `npx @capacitor/assets generate --ios --android`.
