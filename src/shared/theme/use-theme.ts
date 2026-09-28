import { StyleSheet } from 'react-native'

import { theme, type Theme } from './tokens'

/** Light theme only (see DECISIONS). Components still read tokens through this hook. */
export function useTheme(): Theme {
  return theme
}

/**
 * Builds a style sheet from tokens once per theme and returns a hook that reads it.
 * Declare at the bottom of a component file: `const useStyles = makeStyles((t) => ({ … }))`.
 */
export function makeStyles<T extends StyleSheet.NamedStyles<T>>(factory: (theme: Theme) => T): () => T {
  const cache = new WeakMap<Theme, T>()
  return function useStyles() {
    const current = useTheme()
    const cached = cache.get(current)
    if (cached) return cached
    const created = StyleSheet.create(factory(current))
    cache.set(current, created)
    return created
  }
}
