import { Config } from '@remotion/cli/config';

// CPU/software WebGL backend for GPU-less Linux CI runners (GitHub-hosted Ubuntu).
Config.setChromiumOpenGlRenderer('swangle');
Config.setVideoImageFormat('png');
Config.setPixelFormat('yuv420p');
Config.setCodec('h264');
Config.setCrf(14);
Config.setOverwriteOutput(true);
