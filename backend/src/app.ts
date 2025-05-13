import express from 'express';
import cors from 'cors';
import voteRoutes from './routes/vote.routes';
import newsRoutes from './routes/news.routes';

const app = express();

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/votes', voteRoutes);
app.use('/api/news', newsRoutes);

export default app; 