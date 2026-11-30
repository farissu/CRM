import { Request, Response } from 'express';
import { contactService } from '../services/contact.service';
import { contactInsightsService, ContactNotFoundError } from '../services/contactInsights.service';

export const contactController = {
  /**
   * GET /api/contacts/export
   */
  async exportContacts(req: Request, res: Response) {
    try {
      const { labelId } = req.query as { labelId?: string };
      const buffer = await contactService.exportContacts({ labelId });

      const filename = `contacts_export_${new Date().toISOString().slice(0, 10)}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(buffer);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to export contacts';
      return res.status(500).json({ error: message });
    }
  },
  /**
   * GET /api/contacts/:id/insights
   * Everything the inbox "Info pelanggan" side panel shows for one contact.
   */
  async getInsights(req: Request, res: Response) {
    const companyId = req.user?.companyId;
    if (!companyId) return res.status(401).json({ error: 'Unauthorized' });

    try {
      const insights = await contactInsightsService.getInsights(req.params.id, companyId);
      return res.json(insights);
    } catch (error: unknown) {
      if (error instanceof ContactNotFoundError) {
        return res.status(404).json({ error: 'Contact not found' });
      }
      console.error('[contacts] failed to load insights', { contactId: req.params.id, error });
      return res.status(500).json({ error: 'Failed to load contact insights' });
    }
  },
};
