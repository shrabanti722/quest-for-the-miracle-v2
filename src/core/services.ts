/** App-wide singletons shared by all scenes. */
import type { Overlay } from '../ui/Overlay';
import type { TouchControls } from '../ui/TouchControls';

export const services = {
  overlay: null as unknown as Overlay,
  touch: null as unknown as TouchControls,
};
