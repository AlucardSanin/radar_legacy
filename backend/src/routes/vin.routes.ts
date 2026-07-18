import { Router, Request, Response } from 'express';
import { decodeVIN, getAllMakes, getModelsForMakeYear } from '../services/vin.service';
import { authenticateToken } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticateToken);

router.get('/decode/:vin', async (req: Request, res: Response) => {
  const { vin } = req.params;
  const result = await decodeVIN(vin);
  
  if (!result) {
    return res.status(404).json({ message: 'No se pudo decodificar el VIN' });
  }
  
  res.json(result);
});

router.get('/makes', async (req: Request, res: Response) => {
  const makes = await getAllMakes();
  res.json(makes);
});

router.get('/models/:make/:year', async (req: Request, res: Response) => {
  const { make, year } = req.params;
  const models = await getModelsForMakeYear(make, year);
  res.json(models);
});

export default router;
