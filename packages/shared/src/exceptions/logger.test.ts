import { sanitizeLogMeta } from './logger.js';

describe('sanitizeLogMeta', () => {
    it('mascara segredos fiscais em objetos aninhados', () => {
        const sanitized = sanitizeLogMeta({
            config: {
                dfe: {
                    pathCertificado: '/tmp/certificado.pfx',
                    senhaCertificado: 'senha-real',
                },
                nfe: {
                    tokenCSC: 'csc-real',
                    CSRT: 'csrt-real',
                },
            },
            headers: {
                CSC: 'header-csc-real',
                SOAPAction: 'action-ok',
            },
        });

        expect(sanitized).toEqual({
            config: {
                dfe: {
                    pathCertificado: '[REDACTED]',
                    senhaCertificado: '[REDACTED]',
                },
                nfe: {
                    tokenCSC: '[REDACTED]',
                    CSRT: '[REDACTED]',
                },
            },
            headers: {
                CSC: '[REDACTED]',
                SOAPAction: 'action-ok',
            },
        });
    });
});
