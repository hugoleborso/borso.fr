import { DESKTOP_SIZE } from '../../../../packages/shared/interface/screen-sizes.core';
import { describeEveryScreen } from './every-screen';

describeEveryScreen(DESKTOP_SIZE, ['empty', 'failed']);
