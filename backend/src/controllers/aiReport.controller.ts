import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import {
  deleteAIReportById,
  generateAndStoreStatusRequestReport,
  generateAndStoreWeeklyDeliveriesReport,
  generateAndStoreWeeklyReport,
  listStatusRequestReportsData,
  listWeeklyDeliveriesReportsData,
  listWeeklyReportsData,
} from '../services/aiReport.service';

export const generateWeeklyReport = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { report, created, dataset } = await generateAndStoreWeeklyReport(req.user?.id || null, true);

    res.status(created ? 201 : 200).json({
      ...report,
      dataset,
      alreadyExists: !created,
    });
  } catch (error) {
    next(error);
  }
};

export const listWeeklyReports = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const limit = Math.max(1, Math.min(20, Number(req.query.limit) || 10));

  try {
    const data = await listWeeklyReportsData(limit);
    res.json(data);
  } catch (error) {
    next(error);
  }
};

export const generateWeeklyDeliveriesReport = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { report, created, dataset } = await generateAndStoreWeeklyDeliveriesReport(req.user?.id || null, true);

    res.status(created ? 201 : 200).json({
      ...report,
      dataset,
      alreadyExists: !created,
    });
  } catch (error) {
    next(error);
  }
};

export const listWeeklyDeliveriesReports = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const limit = Math.max(1, Math.min(20, Number(req.query.limit) || 10));

  try {
    const data = await listWeeklyDeliveriesReportsData(limit);
    res.json(data);
  } catch (error) {
    next(error);
  }
};

export const generateStatusRequestReport = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { date_from, date_to } = req.body || {};

    if (!date_from || !date_to) {
      return res.status(400).json({ message: 'Debes indicar un rango de fechas para generar la solicitud de estatus' });
    }

    const { report, created, dataset } = await generateAndStoreStatusRequestReport(
      req.user?.id || null,
      true,
      date_from,
      date_to
    );

    res.status(created ? 201 : 200).json({
      ...report,
      dataset,
      alreadyExists: !created,
    });
  } catch (error) {
    next(error);
  }
};

export const listStatusRequestReports = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const limit = Math.max(1, Math.min(20, Number(req.query.limit) || 10));

  try {
    const data = await listStatusRequestReportsData(limit);
    res.json(data);
  } catch (error) {
    next(error);
  }
};

export const deleteAIReport = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const deleted = await deleteAIReportById(Number(req.params.id));

    if (!deleted) {
      return res.status(404).json({ message: 'Reporte no encontrado' });
    }

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
};
