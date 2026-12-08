import type { DetailedHTMLProps, HTMLAttributes, Ref } from 'react';

interface ModelViewerAttributes extends HTMLAttributes<HTMLElement> {
  src?: string;
  alt?: string;
  poster?: string;
  'camera-controls'?: boolean;
  'auto-rotate'?: boolean;
  ar?: boolean;
  'ar-modes'?: string;
  'shadow-intensity'?: string | number;
  'camera-orbit'?: string;
  'field-of-view'?: string;
  exposure?: string | number;
  'interaction-prompt'?: string;
  'touch-action'?: string;
  loading?: string;
  reveal?: string;
  ref?: Ref<ModelViewerElement>;
}

export interface ModelViewerElement extends HTMLElement {
  cameraOrbit?: string;
  cameraTarget?: string;
  fieldOfView?: string;
  getCameraOrbit?: () => { toString(): string };
  getCameraTarget?: () => { toString(): string };
  getFieldOfView?: () => number;
  jumpCameraToGoal?: () => void;
  positionAndNormalFromPoint(
    x: number,
    y: number,
  ): { position: { toString(): string }; normal: { toString(): string } } | null;
}

declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': DetailedHTMLProps<ModelViewerAttributes, ModelViewerElement>;
    }
  }
}
