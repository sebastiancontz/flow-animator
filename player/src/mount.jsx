import React from 'react';
import { createRoot } from 'react-dom/client';
import { ScenePlayer } from './ScenePlayer.jsx';

export function mountPlayer(element, data) {
  const props = Array.isArray(data) ? { scenes: data } : data;
  if (!props || typeof props !== 'object') throw new Error('El JSON debe contener escenas.');
  const headingLevel = Number(element.dataset.heading ?? 1);
  const compact = element.dataset.compact === undefined ? props.compact : element.dataset.compact === 'true';
  const caption = element.dataset.caption === undefined ? props.caption : element.dataset.caption === 'true';
  createRoot(element).render(<ScenePlayer {...props} headingLevel={headingLevel} compact={compact} caption={caption} />);
}
