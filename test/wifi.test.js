import test from 'node:test';
import assert from 'node:assert/strict';
import { ssidUit, wifi, wifiCode } from '../server/wifi.js';

test('netwerknaam uit de uitvoer van Mac en Windows', () => {
  assert.equal(ssidUit('  BSSID : aa:bb\n  SSID : Thuis: boven\n'), 'Thuis: boven');
  assert.equal(ssidUit('    SSID                   : Ons Huis\r\n    BSSID                  : aa:bb\r\n'), 'Ons Huis');
  assert.equal(ssidUit('  BSSID : <redacted>\n  SSID : <redacted>\n'), '');
  assert.equal(ssidUit(''), '');
});

test('wifi komt alleen op de tv als hij is ingesteld', async () => {
  const zoek = async () => 'Gevonden';
  assert.equal(await wifi({}, zoek), null);
  assert.deepEqual(await wifi({ WIFI_PASSWORD: 'x' }, zoek), { name: 'Gevonden', password: 'x' });
  assert.deepEqual(await wifi({ WIFI_NAME: 'Eigen', WIFI_PASSWORD: 'x' }, zoek), { name: 'Eigen', password: 'x' });
  assert.deepEqual(await wifi({ WIFI_NAME: 'Open' }, zoek), { name: 'Open', password: '' });
  assert.equal(await wifi({ WIFI_PASSWORD: 'x' }, async () => ''), null);
});

test('de wifi-code kan tegen leestekens en een open netwerk', () => {
  assert.equal(wifiCode({ name: 'Ons huis', password: 'geheim#123' }), 'WIFI:T:WPA;S:Ons huis;P:geheim#123;;');
  assert.equal(wifiCode({ name: 'a;b', password: 'c:d\\e"f,' }), 'WIFI:T:WPA;S:a\\;b;P:c\\:d\\\\e\\"f\\,;;');
  assert.equal(wifiCode({ name: 'Open', password: '' }), 'WIFI:T:nopass;S:Open;;');
});
