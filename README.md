# NewHanafuda.art

This project is a web-based card game that lets you play the Japanese card game Koi-Koi against an AI opponent or in a real-time multiplayer match. The game features artwork created by various artists, and the primary goal of the project is to share these designs by making them playable online.

**[Play now at https://newhanafuda.art!](https://newhanafuda.art)**

## How to Play

### Overview

Koi-Koi is played with a standard 48-card hanafuda deck. The objective is to score points by collecting sets of cards, called yaku. A match lasts 3, 6, or 12 rounds. It also ends early when a player's score hits 0. Each player starts with `10 × rounds` points; winners add the round score and losers subtract it.

### Gameplay

Click **Play now** on the homepage to start a single-player match against the AI. You and the opponent are each dealt a hand. Match cards in your hand with cards on the table that share the same month. When you complete a yaku, you choose to continue (koi-koi) or stop and score the round.

Signed-in players can also start or join a real-time multiplayer match from the start screen.

Coins earned in game unlock different hanafuda designs.

**[Try playing a round!](https://newhanafuda.art)**

### Rule variations

Optional scoring rules include viewing restrictions, doubling a round score of 7 or more, and treating the sake cup as a plain card. Match length is 3, 6, or 12 rounds. Scoring details for the rules package are in [packages/rules/README.md](./packages/rules/README.md).

## Artwork

The artwork featured on this site was created by various artists.

![Hanamaki hanafuda by Tsuruta](https://assets.fudapop.com/cards/v1/hanamaki/matsu-ni-tsuru.webp) ![Design by Parish Cherry](https://assets.fudapop.com/cards/v1/cherry-version/matsu-ni-tsuru.webp) ![Hana-awase design from Palmer, 1891](https://assets.fudapop.com/cards/v1/hana-awase/matsu-ni-tsuru.webp)

### Attributions

Designs currently in the game, from `packages/frontend/app/assets/designInfo.json`:

| Design | Artist |
| --- | --- |
| [Modern Hanafuda](https://www.modernhanafuda.net) | Sarah Thomas |
| Moon Rabbit Hanafuda | [Kelsey Cretcher](https://www.deviantart.com/kcretcher) |
| [Nishiki Fuda](https://nishikie.stores.jp/) | Estudio Artes |
| Pokemon Hanafuda | [Sabling](https://ko-fi.com/sabling/) |
| [Koinobori & Hanami Hanafuda](https://indianwolfstudios.com/shop/) | IndianWolf Studios |
| [Cherry Version](https://www.pulpograph.studio/parishcherry) | Parish Cherry |
| [Hanamaki Hanafuda](https://japanplayingcardmuseum.com/112-2-6-reproduction-localcards-kyotomakers/) | Tsuruta |
| Vaporwave Hanafuda | Heavenlysome |
| [Hana-awase](https://archive.org/details/hanaawase00palm/page/564/mode/2up) | Historical (Palmer, 1891) |
| [OpenCards Hanafuda](https://www.instagram.com/otwartekarty.pl/) | Lui |
| Shou Suisaiga | Vulume |
| Kin-botan | Historical replica (Windmill) |
| [Postcard](https://japanplayingcardmuseum.com/112-1-3-postcard-designed-hanacarta/) | Tanaka Sansho |
| [Flash Black](https://www.gamedesign.jp/sp/hanafuda) | Hanafuda Flash & gamedesign.jp |
| [Ramen Red](https://pelicapp.itch.io/hanafuda) | Hanafuda Koi-Koi Ramen |

The in-game attributions page has the same credits.

## Contribution

Whether you're an artist, developer, or fellow hanafuda enthusiast, contributions are welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md).

## Development

1. Clone the repository.
2. Use Node from `.nvmrc` (`24.13.1`; `engines` requires `>=22.16.0`).
3. Run `pnpm install` in the repository root.
4. Set `API_KEY` and `RECAPTCHA_KEY` in `packages/frontend/.env` (see `packages/frontend/nuxt.config.ts`).
5. Run `pnpm dev`.
6. Open http://localhost:8888.

Public game assets come from `https://assets.fudapop.com`. Supabase is fully removed from this repository. Known saved Supabase asset URLs are mapped to R2 locally, without contacting Supabase.

More setup detail is in [docs/development.md](./docs/development.md).

### Technologies

Nuxt 4, Vue 3, TypeScript, Tailwind CSS, Pinia, and Firebase.

## Credits

This project was created by its contributors. All artworks used in the game are attributed to and are property of the respective artists.
