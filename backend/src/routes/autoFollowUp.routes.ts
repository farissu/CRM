import { Router } from 'express';
import * as autoFollowUpController from '../controllers/autoFollowUp.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { updateAutoFollowUpSettingsSchema } from '../schemas';

const router = Router();

router.use(authenticate);

router.get('/settings', autoFollowUpController.getSettings);
router.put('/settings', validate(updateAutoFollowUpSettingsSchema), autoFollowUpController.updateSettings);

export default router;
