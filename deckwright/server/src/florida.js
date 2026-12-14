'use strict';
function zipIsFlorida(zip) {
  const p = +String(zip).slice(0, 3);
  return (p >= 320 && p <= 339) || (p >= 341 && p <= 349);
}
function mentionsFlorida(text) {
  return /\bflorida\b|,\s*fl\b|\bfl\s+\d{5}\b/i.test(String(text || ''));
}
const validZip = (z) => /^\d{5}(-\d{4})?$/.test(String(z || '').trim());
function blocked({ design, zip, addr }) {
  return (design && design.state === 'FL') || zipIsFlorida(zip) || mentionsFlorida(addr);
}
module.exports = { zipIsFlorida, mentionsFlorida, validZip, blocked };
