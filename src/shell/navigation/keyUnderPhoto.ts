export const keyUnderPhoto = (routes: readonly { name: string; key: string }[]) =>
  (routes.at(-1)?.name === 'ProfilePhoto' ? routes.at(-2)?.key : undefined);
