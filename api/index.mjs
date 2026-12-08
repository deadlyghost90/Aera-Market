// Vercel serverless entry — mounts the Express app for every /api/* request.
// The SPA is served statically from dist/ (vercel.json); the seeded product
// files ship inside this function's bundle via vercel.json includeFiles.
// `export default app` is Vercel's supported pattern for Express apps.
import app from '../server/index.mjs';

export default app;
