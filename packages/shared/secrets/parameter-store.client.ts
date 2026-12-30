/**
 * @DependsOnExternal aws-ssm
 */

import { describeThrownValue } from '../observability/thrown-value.core';
import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import { addWideEventFields, measureOutboundCall } from '../observability/wide-event.adapter';

const DEFAULT_REGION = 'eu-west-3';

const clients = new Map<string, SSMClient>();

function openClient(): SSMClient {
  const region = process.env.AWS_REGION ?? DEFAULT_REGION;
  const client = clients.get(region) ?? new SSMClient({ region });
  clients.set(region, client);
  return client;
}

export async function readSecureParameter(parameterName: string): Promise<string | undefined> {
  try {
    const answer = await measureOutboundCall(
      'parameter_store',
      async () =>
        await openClient().send(
          new GetParameterCommand({ Name: parameterName, WithDecryption: true }),
        ),
    );
    return answer.Parameter?.Value;
  } catch (error) {
    addWideEventFields({
      'parameter_store.failed_parameters': [parameterName],
      'parameter_store.failure_types': [describeThrownValue(error).type],
    });
    return undefined;
  }
}
