import { Router, Request, Response } from 'express';
import { summarizeCallText } from '../services/ai.service';
import { authenticateToken, authorizeRole } from '../middlewares/auth.middleware';
import {
  deleteAIReport,
  generateStatusRequestReport,
  generateWeeklyDeliveriesReport,
  generateWeeklyReport,
  listStatusRequestReports,
  listWeeklyDeliveriesReports,
  listWeeklyReports,
} from '../controllers/aiReport.controller';

const router = Router();

router.post('/summarize', authenticateToken, async (req: Request, res: Response) => {
  const { text } = req.body;

  if (!text || text.length < 10) {
    return res.status(400).json({ message: 'El texto es demasiado corto para resumir.' });
  }

  try {
    const summary = await summarizeCallText(text);
    res.json({ summary });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/reports/weekly', authenticateToken, authorizeRole(['admin', 'operator', 'manager']), listWeeklyReports);
router.post('/reports/weekly/generate', authenticateToken, authorizeRole(['admin', 'operator', 'manager']), generateWeeklyReport);
router.get('/reports/deliveries-weekly', authenticateToken, authorizeRole(['admin', 'operator', 'manager']), listWeeklyDeliveriesReports);
router.post('/reports/deliveries-weekly/generate', authenticateToken, authorizeRole(['admin', 'operator', 'manager']), generateWeeklyDeliveriesReport);
router.get('/reports/status-request', authenticateToken, authorizeRole(['admin', 'operator', 'manager']), listStatusRequestReports);
router.post('/reports/status-request/generate', authenticateToken, authorizeRole(['admin', 'operator', 'manager']), generateStatusRequestReport);
router.delete('/reports/:id', authenticateToken, authorizeRole(['admin', 'operator', 'manager']), deleteAIReport);

export default router;
