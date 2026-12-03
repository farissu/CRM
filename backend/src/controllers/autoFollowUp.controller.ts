import { Request, Response } from 'express';
import { autoFollowUpService, AutoFollowUpSettingsError } from '../services/autoFollowUp.service';

export const getSettings = async (_req: Request, res: Response) => {
  try {
    const settings = await autoFollowUpService.getSettings();
    return res.json({ settings });
  } catch (err: unknown) {
    console.error('[AutoFollowUp] Failed to get settings:', err);
    return res.status(500).json({ error: 'Failed to get auto follow-up settings' });
  }
};

export const updateSettings = async (req: Request, res: Response) => {
  try {
    const { isEnabled, templateId } = req.body;
    const settings = await autoFollowUpService.updateSettings({ isEnabled, templateId }, req.user!.companyId);
    return res.json({ settings });
  } catch (err: unknown) {
    if (err instanceof AutoFollowUpSettingsError) return res.status(400).json({ error: err.message });
    console.error('[AutoFollowUp] Failed to update settings:', err);
    return res.status(500).json({ error: 'Failed to update auto follow-up settings' });
  }
};
