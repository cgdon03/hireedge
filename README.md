# HireEdge

Cover letters, resume-match scoring and bullet rewrites. Static page plus one Vercel function.

## Run
Set `GROQ_API_KEY` in Vercel project settings (server side only), then `vercel dev` or deploy.

## Known limits
- The free-use counter and Pro flag live in the browser and can be edited by the user. Real paid access needs server-side payment verification.
- No rate limiting on `/api/generate`.
- The match score is a language model's opinion, not the result of any employer's screening system.
