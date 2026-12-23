import { findOutreachTemplateBody, upsertOutreachTemplateBody } from './outreach.repository';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export async function getOutreachTemplate(): Promise<{ body: string | null }> {
  const body = await findOutreachTemplateBody();
  addWideEventFields({ 'outreach.has_template': body !== null });
  return { body };
}

export async function saveOutreachTemplate(body: string): Promise<{ body: string }> {
  addWideEventFields({ 'outreach.template_length': body.length });
  return { body: await upsertOutreachTemplateBody(body) };
}
