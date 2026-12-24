import {
  buildFailureFields,
  serializeInvocation,
  type WideEventFields,
} from './wide-event.utils.js';

export type AddWideEventFields = (fields: WideEventFields) => void;

// @FollowsBlueprint adapter-external-service
export async function runInWideEvent<Answer>(
  serviceName: string,
  work: (addWideEventFields: AddWideEventFields) => Promise<Answer>,
): Promise<Answer> {
  const startedAt = performance.now();
  let fields: WideEventFields = {};
  const addWideEventFields: AddWideEventFields = (added) => {
    fields = { ...fields, ...added };
  };
  try {
    return await work(addWideEventFields);
  } catch (error) {
    addWideEventFields(buildFailureFields(error));
    throw error;
  } finally {
    process.stdout.write(
      serializeInvocation({
        serviceName,
        functionName: process.env.AWS_LAMBDA_FUNCTION_NAME,
        durationMilliseconds: Math.round(performance.now() - startedAt),
        fields,
      }),
    );
  }
}
