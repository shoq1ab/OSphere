/**
 * Every Local Control route module. To add an area, create
 * `server/routes/<area>.mjs` exporting `default function register(route){...}`
 * and add it to this list. Exact paths never depend on list order; prefix and
 * pattern routes are tried in the order registered.
 */
import setup from './setup.mjs';
import preview from './preview.mjs';
import system from './system.mjs';
import developer from './developer.mjs';
import jellyfin from './jellyfin.mjs';
import design from './design.mjs';
import launcher from './launcher.mjs';
import devices from './devices.mjs';
import audits from './audits.mjs';
import staticAssets from './static.mjs';

export const routeModules=[setup,preview,system,developer,jellyfin,design,launcher,devices,audits,staticAssets];
