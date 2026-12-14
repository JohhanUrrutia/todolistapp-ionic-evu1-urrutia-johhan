import { join } from 'node:path';

export const config: WebdriverIO.Config = {
  runner: 'local',
  hostname: '127.0.0.1',
  port: 4723,
  specs: ['./*.e2e.ts'],
  maxInstances: 1,
  capabilities: [
    {
      platformName: 'Android',
      'appium:automationName': 'UiAutomator2',
      'appium:deviceName': process.env['ANDROID_DEVICE'] ?? 'emulator-5554',
      'appium:app': join(process.cwd(), 'android/app/build/outputs/apk/debug/app-debug.apk'),
      'appium:autoGrantPermissions': true,
      'appium:newCommandTimeout': 240,
    },
  ],
  framework: 'mocha',
  reporters: ['spec'],
  mochaOpts: { ui: 'bdd', timeout: 180000 },
  waitforTimeout: 20000,
};
