// The help page: same look, header, footer and theme as the presenter page.

import '@fontsource/roboto-slab/400.css';
import '@fontsource/roboto-slab/500.css';
import './controller.css';
import './help.css';
import { mountFooter } from './footer';
import { initTheme } from './theme';

mountFooter();
initTheme();
