import { PHONE_SIZE } from '../../../../packages/shared/interface/screen-sizes.core';
import { describeEveryScreen } from './every-screen';

describeEveryScreen(PHONE_SIZE, ['empty', 'failed']);
