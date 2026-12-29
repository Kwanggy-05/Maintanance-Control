import { CONFIG } from 'src/global-config';

import { _fullNames, _countryNames, _phoneNumbers } from './assets';

// ----------------------------------------------------------------------

export const _mock = {
  phoneNumber: (index: number) => _phoneNumbers[index],
  fullName: (index: number) => _fullNames[index],
  countryNames: (index: number) => _countryNames[index],
  image: {
    avatar: (index: number) =>
      `${CONFIG.assetsDir}/assets/images/mock/avatar/avatar-${index + 1}.webp`,
  },
};
