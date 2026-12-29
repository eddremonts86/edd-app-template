import { expect, it } from 'vite-plus/test'
import { describeDevice } from '@/modules/users/model/device'

it.each([
  [
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0 Safari/537.36',
    'Chrome · macOS',
  ],
  [
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1',
    'Safari · iPhone',
  ],
  ['curl/8.7.1', null],
  [null, null],
])('names the device of %s', (userAgent, name) => expect(describeDevice(userAgent)).toBe(name))
