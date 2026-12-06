import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const projectId = createHash('sha256').update(projectRoot.toLowerCase()).digest('hex').slice(0, 16);
export const labAccessFile = process.env.MUKAEB_LAB_ACCESS_FILE || join(tmpdir(), `mukaeb-world-lab-${projectId}.json`);
