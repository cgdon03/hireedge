# HireEdge

Cover letters, resume-match scoring and bullet rewrites. Static page plus one Vercel function.

## Run
Set `GROQ_API_KEY` in Vercel project settings (server side only), then `vercel dev` or deploy.

`GROQ_MODEL` chooses another model; the default is `openai/gpt-oss-120b`.

## Known limits
- Paid plans and checkout are switched off until a server verifies payment.
- Rate limiting is per server instance only (10 a minute, 100 a day per address). No user accounts.
- The match score is a language model's opinion, not the result of any employer's screening system.

## Licence

MIT, see `LICENSE`.
