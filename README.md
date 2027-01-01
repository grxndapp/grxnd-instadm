# Grxnd Auto DMs

Sends an Instagram DM with the Grxnd link to anyone who comments your word. It runs on its own: no Grxnd code, no Grxnd database.

- Setup guide: https://claude.ai/artifact/2CZdprS9acQepDLQPVN1er
- Settings: see `.env.example`. The tables make themselves the first time it runs.
- Where the link goes: `lib/config.ts`
- Run it here: copy `.env.example` to `.env.local`, fill it in, then `npm install` and `npm run dev`
- Tests: `npm test`
