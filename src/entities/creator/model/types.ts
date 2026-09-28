/** A bundled image: the module id Metro returns for `require('….png')`. */
export type ImageAsset = number

export type Creator = {
  id: string
  name: string
  handle: string
  avatar: ImageAsset
}
