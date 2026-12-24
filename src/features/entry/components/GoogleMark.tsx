import React from 'react';
import Svg, { Path } from 'react-native-svg';

/** Logotip oficial de Google: els colors són de la marca i no surten dels tokens. */
export function GoogleMark() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path fill="#4285F4" d="M22 12.2c0-.7-.06-1.4-.2-2H12v3.9h5.6a4.8 4.8 0 0 1-2.1 3.1v2.6h3.4c2-1.8 3.1-4.5 3.1-7.6z" />
      <Path fill="#34A853" d="M12 22.3c2.8 0 5.2-.9 6.9-2.5l-3.4-2.6c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.7v2.7A10.4 10.4 0 0 0 12 22.3z" />
      <Path fill="#FBBC05" d="M6.2 13.9a6.2 6.2 0 0 1 0-4V7.2H2.7a10.4 10.4 0 0 0 0 9.4z" />
      <Path fill="#EA4335" d="M12 5.7c1.5 0 2.9.5 4 1.6l3-3A10.4 10.4 0 0 0 2.7 7.2l3.5 2.7C7 7.5 9.3 5.7 12 5.7z" />
    </Svg>
  );
}
