// The page misuse catalog (spec 004b FR-016): 004's harness and suite, run on this folder.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describeCatalog } from '../../../primitives/tests/misuse/suites.ts';

describeCatalog(path.dirname(fileURLToPath(import.meta.url)));
