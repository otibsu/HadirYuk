import {withBase} from './deployment-path.mjs';
export const appPath=(relative='')=>withBase(import.meta.env.BASE_URL,relative);
