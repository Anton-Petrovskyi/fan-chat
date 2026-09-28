// iconsax-react-nativejs ships one file per icon but types only for its root barrel.
// Deep imports keep the other ~1,000 icons out of the bundle.
declare module 'iconsax-react-nativejs/dist/esm/*' {
  import type { Icon } from 'iconsax-react-nativejs'

  const icon: Icon
  export default icon
}
