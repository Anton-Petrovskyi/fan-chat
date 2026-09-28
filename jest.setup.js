// Only third-party native modules are mocked here. Our own code is never mocked (see testing rules).
jest.mock('react-native-worklets', () => require('react-native-worklets/lib/module/mock'))
jest.mock('react-native-keyboard-controller', () => require('react-native-keyboard-controller/jest'))

require('react-native-reanimated').setUpTests()
