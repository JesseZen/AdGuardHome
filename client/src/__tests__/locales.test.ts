import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const localesDir = path.resolve(__dirname, '../__locales');

const readLocale = (fileName: string): Record<string, string> =>
    JSON.parse(fs.readFileSync(path.join(localesDir, fileName), 'utf8'));

describe('locales', () => {
    it('defines operation-lock labels for every UI locale', () => {
        const en = readLocale('en.json');
        const operationLockKeys = Object.keys(en).filter((key) => key.startsWith('operation_lock_'));
        const localeFiles = fs.readdirSync(localesDir).filter((fileName) => fileName.endsWith('.json'));

        localeFiles.forEach((fileName) => {
            const locale = readLocale(fileName);
            operationLockKeys.forEach((key) => {
                expect(locale, `${fileName} is missing ${key}`).toHaveProperty(key);
            });
        });
    });
});
