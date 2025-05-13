import { Router } from 'express';
import { getPresidentialNews } from '../controllers/news.controller';

const router = Router();

router.get('/', getPresidentialNews);

export default router; 