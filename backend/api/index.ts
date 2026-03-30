import './env-bootstrap';
import app from '../src/app';

/**
 * Vercel: default export of the Express app (no async wrapper).
 * `env-bootstrap` runs first so local `.env` is loaded before `../src/app` initializes.
 * @see https://vercel.com/docs/frameworks/backend/express
 */
export default app;
