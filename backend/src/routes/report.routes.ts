import * as express from 'express';

const router = express.Router();

/** Node 18+ global `fetch` (Vercel). Avoid `node-fetch` v3 — it is ESM-only and breaks CommonJS `require` on serverless. */

// Proxy route for Formspree report submission
router.post('/submit', async (req, res) => {
  try {
    const { email, message } = req.body;

    if (!email || !message) {
      return res.status(400).json({ error: 'Email and message are required' });
    }

    // Submit to Formspree
    const formData = new URLSearchParams();
    formData.append('email', email);
    formData.append('message', message);

    const response = await fetch('https://formspree.io/f/xrbypzqd', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData,
    });

    if (response.ok) {
      return res.json({ success: true, message: 'Report submitted successfully' });
    } else {
      return res.status(500).json({ error: 'Failed to submit report to Formspree' });
    }
  } catch (error) {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

