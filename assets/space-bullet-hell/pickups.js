import {collectPiece, hasPiece, upgradeProgressLabel} from './progress.js';

for (const button of document.querySelectorAll('[data-flight-pickup]')) {
  const piece = button.dataset.flightPickup;
  const status = button.nextElementSibling;
  const reward = button.dataset.kind === 'wingman' ? '+1 starting wingman' : 'Increased pickup range';
  const sync = (showStatus = false) => {
    const collected = hasPiece(piece);
    button.setAttribute('aria-pressed',String(collected));
    if (showStatus) {
      status.hidden = false;
      status.textContent = collected
        ? upgradeProgressLabel() + '. ' + reward + '.'
        : 'This browser could not save the upgrade.';
    }
  };
  button.addEventListener('click', () => {
    if (!hasPiece(piece)) collectPiece(piece);
    sync(true);
    document.dispatchEvent(new Event('marshy-flight-upgrade-collected'));
  });
  window.addEventListener('storage', () => sync(!status.hidden));
  sync();
  button.hidden = false;
}
