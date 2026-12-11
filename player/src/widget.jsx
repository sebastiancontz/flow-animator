import { mountPlayer } from './mount.jsx';

function mountEmbeds() {
  for (const element of document.querySelectorAll('[data-flow-animator]:not([data-mounted])')) {
    element.dataset.mounted = '';
    try {
      const data = JSON.parse(element.querySelector('script[type="application/json"]').textContent);
      mountPlayer(element, data);
    } catch (error) {
      element.setAttribute('role', 'alert');
      element.textContent = 'Flow Animator: ' + error.message;
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountEmbeds, { once: true });
} else {
  mountEmbeds();
}
