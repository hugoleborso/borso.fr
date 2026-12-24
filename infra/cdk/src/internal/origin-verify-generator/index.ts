import { randomBytes } from 'node:crypto';
import { runInWideEvent } from '../wide-event/wide-event.js';
import { selectResponseData } from './origin-verify-response.utils.js';

const ORIGIN_VERIFY_BYTES = 32;
const PHYSICAL_RESOURCE_ID = 'origin-verify-value';
const SUCCESS_STATUS = 'SUCCESS';
const SERVICE_NAME = 'origin-verify-generator';

export interface CustomResourceEvent {
  readonly RequestType: 'Create' | 'Update' | 'Delete';
  readonly ResponseURL: string;
  readonly StackId: string;
  readonly RequestId: string;
  readonly LogicalResourceId: string;
}

function generateOriginVerifyValue(): string {
  return randomBytes(ORIGIN_VERIFY_BYTES).toString('hex');
}

async function answerCloudFormation(event: CustomResourceEvent): Promise<number> {
  const response = {
    Status: SUCCESS_STATUS,
    PhysicalResourceId: PHYSICAL_RESOURCE_ID,
    StackId: event.StackId,
    RequestId: event.RequestId,
    LogicalResourceId: event.LogicalResourceId,
    NoEcho: true,
    Data: selectResponseData(event.RequestType, generateOriginVerifyValue),
  };
  const answer = await fetch(event.ResponseURL, {
    method: 'PUT',
    headers: { 'content-type': '' },
    body: JSON.stringify(response),
  });
  return answer.status;
}

export async function handler(event: CustomResourceEvent): Promise<void> {
  await runInWideEvent(SERVICE_NAME, async (addWideEventFields) => {
    addWideEventFields({
      'cloudformation.request_type': event.RequestType,
      'cloudformation.stack_id': event.StackId,
    });
    addWideEventFields({ 'cloudformation.status_code': await answerCloudFormation(event) });
  });
}
