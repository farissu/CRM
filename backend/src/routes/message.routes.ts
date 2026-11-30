import { Router } from 'express';
import multer from 'multer';
import { messageController } from '../controllers/message.controller';
import { authenticate } from '../middleware/auth.middleware';
import { apiKeyAuth } from '../middleware/apiKeyAuth';
import { verifyMetaSignature } from '../middleware/metaSignature';
import { validate } from '../middleware/validate.middleware';
import { sendMessageSchema, sendExternalMessageSchema, reactMessageSchema } from '../schemas';

const router = Router();

const MAX_UPLOAD_SIZE_BYTES = 100 * 1024 * 1024; // WhatsApp's document size limit
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_SIZE_BYTES },
});

// WhatsApp Cloud API webhook endpoints (no JWT — called by Meta)
router.get('/webhooks/whatsapp', (req, res) => messageController.verifyWebhook(req, res));
router.post('/webhooks/whatsapp', verifyMetaSignature, (req, res) => messageController.handleWebhook(req, res));

// Instagram Messaging API webhook endpoints (no JWT — called by Meta)
router.get('/webhooks/instagram', (req, res) => messageController.verifyInstagramWebhook(req, res));
router.post('/webhooks/instagram', verifyMetaSignature, (req, res) => messageController.handleInstagramWebhook(req, res));

// External integrations (n8n, scripts, etc.) — API key auth, not JWT.
// Sent messages are stored and appear in the dashboard like any other outbound message.
router.post('/send-external', apiKeyAuth, validate(sendExternalMessageSchema), (req, res) => messageController.sendExternalMessage(req, res));

// Media proxy — handles its own auth (accepts ?token= query param for <img src> compatibility)
router.get('/media/:mediaId', (req, res) => messageController.getMedia(req, res));
router.get('/gcs-media/:objectPath(*)', (req, res) => messageController.getGcsMedia(req, res));

// All other routes require authentication
router.use(authenticate);

// Whether each channel's Meta credentials are configured (used by Settings > API Integration)
router.get('/channels/status', (req, res) => messageController.getChannelsStatus(req, res));

// Upload an image/video/document/audio file to GCS, returns a mediaUrl to pass to POST /
router.post('/upload', upload.single('file'), (req, res) => messageController.uploadMedia(req, res));

// Send message
router.post('/', validate(sendMessageSchema), (req, res) => messageController.sendMessage(req, res));

// React to a message with an emoji (emoji: '' removes the agent's reaction)
router.post('/:id/react', validate(reactMessageSchema), (req, res) => messageController.reactToMessage(req, res));

export default router;
