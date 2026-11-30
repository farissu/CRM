import { Router } from 'express';
import { contactController } from '../controllers/contact.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { contactIdParamsSchema } from '../schemas';

const router = Router();

router.use(authenticate);

router.get('/export', contactController.exportContacts);
router.get('/:id/insights', validate(contactIdParamsSchema, 'params'), contactController.getInsights);

export default router;
