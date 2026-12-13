// The app's generated client registers its operation types here (spec 004b research R3):
// `joist-gen` writes `declare module '@joistkit/web-primitives' { interface Register { paths: paths } }`
// into apps/web/src/generated/api.ts. Pages are then typed by the app's own operations.

/** Empty on purpose: the generated client fills it by module augmentation. */
export interface Register {}

/**
 * The registered `paths` type of the generated client. With no client registered it is an empty
 * object, so the package still builds and no page can be defined (every operation type is never).
 */
export type RegisteredPaths = Register extends { paths: infer P } ? P : Record<never, never>;
