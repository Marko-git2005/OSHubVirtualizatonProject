import { createApp } from './app.js';
import { loadConfig } from './config.js';

try {
  const { host, port } = loadConfig();

  createApp().listen(port, host, (error) => {
    if (error) {
      console.error(`Could not listen on ${host}:${port}: ${error.message}`);
      process.exitCode = 1;
      return;
    }

    console.log(`OSHub API listening at http://${host}:${port}`);
  });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
