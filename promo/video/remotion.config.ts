import { Config } from '@remotion/cli/config';
// Remotion's own browser download host is not reachable here, so use the pre-installed Chromium headless shell.
Config.setBrowserExecutable('/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell');
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(95);
Config.setCodec('h264');
Config.setCrf(15);
Config.setPixelFormat('yuv420p');
Config.setConcurrency(4);
Config.setDelayRenderTimeoutInMilliseconds(120000);
