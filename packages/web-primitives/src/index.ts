// @joistkit/web-primitives: the four web composition primitives (spec 004b): defineListPage,
// defineFormPage, defineDetailPage and slot. They are typed by the app's generated client, which
// registers its operations (`Register`). createWebApp and PagesProvider wire pages into the app.
export { defineListPage } from './list-page.js';
export type { ListPageDefinition, ListPageOptions } from './list-page.js';
export { defineFormPage } from './form-page.js';
export type { FormPageDefinition, FormPageOptions, FieldSpec, FormFields, FormNotApplicable } from './form-page.js';
export { defineDetailPage } from './detail-page.js';
export type { DetailPageDefinition, DetailPageOptions, DetailAction } from './detail-page.js';
export { slot } from './slot.js';
export type { SlotPoint, SlotProps, SlotFill } from './slot.js';
export { createWebApp } from './web-app.js';
export type { WebApp, UniquePagePaths } from './web-app.js';
export { PagesProvider } from './runtime.js';
export type { PagesClient } from './runtime.js';
export type { PageDefinition, PageId, NotApplicable } from './page.js';
export type { Register } from './register.js';
export type { Text, Language } from './text.js';
export type { Refusals, ValueTexts } from './states.js';
