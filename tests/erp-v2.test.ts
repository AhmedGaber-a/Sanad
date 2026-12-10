import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { CASE_STATES, nextCaseState } from '../src/lib/services/erpCases';
import { erpCorsHeaders, withErpCors } from '../src/lib/services/erpCors';

test('case workflow only moves one step forward', () => {
  assert.equal(nextCaseState('RECEIVED'), 'FILES_REVIEWED');
  assert.equal(nextCaseState('COMPANY_REVIEWED'), 'PUBLISHED');
  assert.equal(nextCaseState('PUBLISHED'), null);
  assert.equal(nextCaseState('NOT_A_STATE'), null);
  assert.equal(CASE_STATES.length, 6);
});

test('ERP CORS allows only listed origins', () => {
  process.env.ERP_ALLOWED_ORIGINS = 'https://erp.example.com, http://localhost:5000/';
  const ok = new NextRequest('https://site.test/api/erp/v2/tickets', { headers: { origin: 'http://localhost:5000' } });
  assert.equal(erpCorsHeaders(ok)?.['Access-Control-Allow-Origin'], 'http://localhost:5000');
  const bad = new NextRequest('https://site.test/api/erp/v2/tickets', { headers: { origin: 'https://evil.test' } });
  assert.equal(erpCorsHeaders(bad), null);
  const none = new NextRequest('https://site.test/api/erp/v2/tickets');
  assert.equal(erpCorsHeaders(none), null);
});

test('ERP CORS preflight: 204 for allowed origin, 403 otherwise', () => {
  process.env.ERP_ALLOWED_ORIGINS = 'https://erp.example.com';
  const good = new NextRequest('https://site.test/api/erp/students', { method: 'OPTIONS', headers: { origin: 'https://erp.example.com' } });
  const bad = new NextRequest('https://site.test/api/erp/students', { method: 'OPTIONS', headers: { origin: 'https://evil.test' } });
  assert.equal(withErpCors(good).status, 204);
  assert.equal(withErpCors(bad).status, 403);
});
