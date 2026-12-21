/**
 * Re-export barrel for split lazy modal modules.
 * Prefer dynamic `import('./modals/...')` inside React.lazy() boundaries so
 * unused overlays stay out of the critical first-paint bundle.
 */
export { BadgeModal } from './modals/BadgeModal';
export { WellbeingModal } from './modals/WellbeingModal';
export { CreatePostModal } from './modals/CreatePostModal';
export { ProjectDetailModal } from './modals/ProjectDetailModal';
export { SettingsModal } from './modals/SettingsModal';
export { SavedLibraryModal } from './modals/SavedLibraryModal';
export { NotificationsModal } from './modals/NotificationsModal';
export { OnboardingModal } from './modals/OnboardingModal';
