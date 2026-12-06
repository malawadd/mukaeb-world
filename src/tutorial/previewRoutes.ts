export const tutorialPreviewEnabled = import.meta.env.DEV && typeof window !== 'undefined' && window.location.port === '5220';

export const tutorialPreviewRoutes = {
  sword: '#/tutorial/sword',
  magic: '#/tutorial/magic',
} as const;
