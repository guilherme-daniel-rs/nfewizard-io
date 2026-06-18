import {
    normalizeNFCEResult,
    normalizeNFCETechnicalError,
} from './NFCEResultNormalizer.js';

describe('normalizeNFCEResult', () => {
    it('normaliza autorizacao NFC-e autorizada com chave, protocolo e data', () => {
        const result = normalizeNFCEResult({
            success: true,
            xMotivo: [{
                chNFe: '35260612345678000123650010000000011000000010',
                cStat: '100',
                xMotivo: 'Autorizado o uso da NF-e',
            }],
            xmls: [{
                protNFe: {
                    infProt: {
                        chNFe: '35260612345678000123650010000000011000000010',
                        cStat: '100',
                        xMotivo: 'Autorizado o uso da NF-e',
                        nProt: '13526000000000001',
                        dhRecbto: '2026-06-18T12:00:00-03:00',
                    },
                },
            }],
        });

        expect(result).toMatchObject({
            success: true,
            status: 'authorized',
            fiscalStatus: {
                cStat: '100',
                xMotivo: 'Autorizado o uso da NF-e',
                accessKey: '35260612345678000123650010000000011000000010',
                protocol: '13526000000000001',
                authorizedAt: '2026-06-18T12:00:00-03:00',
            },
        });
    });

    it('classifica rejeicao fiscal sem tratar como erro tecnico', () => {
        const result = normalizeNFCEResult({
            cStat: '539',
            xMotivo: 'Rejeicao: Duplicidade de NF-e',
            chNFe: '35260612345678000123650010000000011000000010',
        });

        expect(result).toMatchObject({
            success: false,
            status: 'rejected',
            error: {
                type: 'fiscal',
                message: 'Rejeicao: Duplicidade de NF-e',
            },
            fiscalStatus: {
                cStat: '539',
                xMotivo: 'Rejeicao: Duplicidade de NF-e',
                accessKey: '35260612345678000123650010000000011000000010',
            },
        });
    });

    it('normaliza contingencia como estado proprio', () => {
        const result = normalizeNFCEResult({
            success: true,
            emContingencia: true,
            xMotivo: [{
                cStat: '000',
                xMotivo: 'NFC-e gerada em Contingência Off-line (tpEmis=9)',
            }],
        });

        expect(result).toMatchObject({
            success: true,
            status: 'contingency',
            fiscalStatus: {
                cStat: '000',
                xMotivo: 'NFC-e gerada em Contingência Off-line (tpEmis=9)',
            },
        });
    });
});

describe('normalizeNFCETechnicalError', () => {
    it('classifica falha de rede como erro tecnico', () => {
        const result = normalizeNFCETechnicalError(new Error('socket hang up'));

        expect(result).toMatchObject({
            success: false,
            status: 'technical_error',
            error: {
                type: 'technical',
                message: 'socket hang up',
            },
        });
    });
});
