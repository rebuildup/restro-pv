import { Config } from "@remotion/cli/config";

// The bundled chrome-headless-shell wedges at startup on this host and
// the system Chrome stalls Remotion's DevTools handshake; the
// chrome-for-testing build (already in node_modules/.remotion) is the
// verified-working executable for both the frame-series renders and the
// full PV-Master render.
Config.setChromeMode("chrome-for-testing");

// Bun's bundle server accepts connections on ::1 but never responds there;
// Chrome resolves localhost to IPv6 first and the page load then hangs until
// the renderer times out. Forcing IPv4 makes the server bind 127.0.0.1 only,
// so Chrome falls back to the working address.
Config.setIPv4(true);
