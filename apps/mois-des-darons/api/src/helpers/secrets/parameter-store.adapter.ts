/**
 * @DependsOnExternal aws-ssm
 */

import { describeThrownValue } from '@borso/shared/observability/thrown-value';
import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import { addWideEventFields, measureOutboundCall } from '@borso/shared/observability/wide-event';

const DEFAULT_REGION = 'eu-west-3';

let cachedClient: SSMClient | null = null;

function openClient(): SSMClient {
  cachedClient ??= new SSMClient({ region: process.env.AWS_REGION ?? DEFAULT_REGION });
  return cachedClient;
}

// @FollowsBlueprint adapter-external-service
export async function findParameter(parameterName: string): Promise<string | null> {
  try {
    const answer = await measureOutboundCall(
      'parameter_store',
      async () => await openClient().send(new GetParameterCommand({ Name: parameterName })),
    );
    return answer.Parameter?.Value ?? null;
  } catch (error) {
    addWideEventFields({
      'parameter_store.failed_parameters': [parameterName],
      'parameter_store.failure_types': [describeThrownValue(error).type],
    });
    return null;
  }
}
