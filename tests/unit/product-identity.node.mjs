import { test } from 'node:test';
import { productIdentityCases } from './product-identity-cases.ts';
for (const [name, run] of productIdentityCases) test(name, run);
