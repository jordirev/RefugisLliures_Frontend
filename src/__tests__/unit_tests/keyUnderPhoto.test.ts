import { keyUnderPhoto } from '../../shell/navigation/keyUnderPhoto';

const routes = (...names: string[]) => names.map((name) => ({ name, key: `${name}-1` }));

it.each([
  ['la pantalla de just a sota, i cap altra', routes('Tabs', 'Settings', 'EditProfile', 'ProfilePhoto'), 'EditProfile-1'],
  ['res si la foto no és oberta', routes('Tabs', 'Settings'), undefined],
  ['res si no hi ha res a sota', routes('ProfilePhoto'), undefined],
  ['res sense pantalles', [], undefined],
])('difumina %s', (_title, stack, expected) => expect(keyUnderPhoto(stack)).toBe(expected));
