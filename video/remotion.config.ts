import { Config } from "@remotion/cli/config";

// The bundled chrome-headless-shell wedges at startup on this host and
// the system Chrome stalls Remotion's DevTools handshake; the
// chrome-for-testing build (already in node_modules/.remotion) is the
// verified-working executable for both the frame-series renders and the
// full PV-Master render.
Config.setChromeMode("chrome-for-testing");
