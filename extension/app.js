import { mount } from './src/ui.js';
import { localBackend } from './src/local.js';
import { driver, live } from './driver.js';

mount(localBackend(driver, {
  about: 'Eight bad conditions. A small window opens for about 20 seconds while it works. The results stay in this browser.',
  url: new URLSearchParams(location.search).get('url') || '',
  focus: true,
  live,
  savePicture(png) {
    const a = document.createElement('a');
    a.href = png;
    a.download = 'bad-day.png';
    a.click();
  },
}));
