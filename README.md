# TEXT_TO_IMAGE

Users only type a prompt. The API key stays on the server.

## Setup (Vercel)
1. Project → Settings → Environment Variables → add `GEMINI_API_KEY`.
2. Redeploy.

Gemini image models have no free tier, so billing must be enabled for the key.
Without it the app falls back to Pollinations.

## Local
Put `GEMINI_API_KEY=your_key` in `.env.local`, then run `vercel dev`.
Never commit that file or write the key in code.
