// Single source of truth for the Meta Graph API version used by WhatsApp,
// Instagram, template and media calls. Meta supports each version for ~2 years;
// bump GRAPH_API_VERSION in the env file instead of editing every service.
export const GRAPH_API_VERSION = process.env.GRAPH_API_VERSION || 'v23.0';
export const GRAPH_API_URL = `https://graph.facebook.com/${GRAPH_API_VERSION}`;
