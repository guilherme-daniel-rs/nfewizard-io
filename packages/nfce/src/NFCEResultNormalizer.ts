export type NFCEErrorType = 'fiscal' | 'technical';

export type NFCENormalizedStatus =
    | 'authorized'
    | 'cancelled'
    | 'denied'
    | 'rejected'
    | 'pending'
    | 'contingency'
    | 'technical_error'
    | 'unknown';

export interface NFCEFiscalStatus {
    cStat?: string;
    xMotivo?: string;
    accessKey?: string;
    protocol?: string;
    authorizedAt?: string;
}

export interface NFCENormalizedResult {
    success: boolean;
    status: NFCENormalizedStatus;
    fiscalStatus: NFCEFiscalStatus;
    artifacts?: {
        xmls?: unknown;
        raw?: unknown;
    };
    error?: {
        type: NFCEErrorType;
        message: string;
    };
    raw: unknown;
}

const AUTHORIZED_CODES = new Set(['100', '150']);
const CANCELLED_CODES = new Set(['101', '151', '135', '136', '155']);
const DENIED_CODES = new Set(['110', '301', '302', '303']);
const PENDING_CODES = new Set(['103', '104', '105', '106']);
const SUCCESS_OR_PROCESSING_CODES = new Set([
    ...AUTHORIZED_CODES,
    ...CANCELLED_CODES,
    ...DENIED_CODES,
    ...PENDING_CODES,
    '102',
    '107',
    '108',
    '109',
    '111',
    '112',
    '124',
    '128',
    '137',
    '138',
    '139',
    '140',
    '142',
]);

function firstValue(value: unknown): unknown {
    if (Array.isArray(value)) {
        return firstValue(value[0]);
    }
    return value;
}

function toStringValue(value: unknown): string | undefined {
    const unwrapped = firstValue(value);
    if (unwrapped === undefined || unwrapped === null || unwrapped === '') {
        return undefined;
    }
    return String(unwrapped);
}

function findFirst(obj: unknown, key: string): unknown {
    if (!obj || typeof obj !== 'object') {
        return undefined;
    }

    if (Array.isArray(obj)) {
        for (const item of obj) {
            const found = findFirst(item, key);
            if (found !== undefined && found !== '') {
                return found;
            }
        }
        return undefined;
    }

    const record = obj as Record<string, unknown>;
    if (Object.prototype.hasOwnProperty.call(record, key)) {
        return record[key];
    }

    for (const value of Object.values(record)) {
        const found = findFirst(value, key);
        if (found !== undefined && found !== '') {
            return found;
        }
    }

    return undefined;
}

function pickFiscalStatus(raw: unknown): NFCEFiscalStatus {
    const xMotivoList = findFirst(raw, 'xMotivo');
    const firstXMotivoObject = Array.isArray(xMotivoList) && typeof xMotivoList[0] === 'object'
        ? xMotivoList[0]
        : undefined;

    return {
        cStat: toStringValue(findFirst(raw, 'cStat')),
        xMotivo: toStringValue(findFirst(raw, 'xMotivo')),
        accessKey: toStringValue(findFirst(raw, 'chNFe')),
        protocol: toStringValue(findFirst(raw, 'nProt')),
        authorizedAt: toStringValue(findFirst(raw, 'dhRecbto')),
        ...(
            firstXMotivoObject
                ? {
                    cStat: toStringValue(findFirst(firstXMotivoObject, 'cStat')) ?? toStringValue(findFirst(raw, 'cStat')),
                    xMotivo: toStringValue(findFirst(firstXMotivoObject, 'xMotivo')) ?? toStringValue(findFirst(raw, 'xMotivo')),
                    accessKey: toStringValue(findFirst(raw, 'chNFe')),
                }
                : {}
        ),
    };
}

function classifyFiscalStatus(raw: unknown, fiscalStatus: NFCEFiscalStatus): NFCENormalizedStatus {
    if ((raw as { emContingencia?: boolean } | undefined)?.emContingencia || fiscalStatus.cStat === '000') {
        return 'contingency';
    }

    const cStat = fiscalStatus.cStat;
    if (!cStat) {
        return 'unknown';
    }

    if (AUTHORIZED_CODES.has(cStat)) {
        return 'authorized';
    }

    if (CANCELLED_CODES.has(cStat)) {
        return 'cancelled';
    }

    if (DENIED_CODES.has(cStat)) {
        return 'denied';
    }

    if (PENDING_CODES.has(cStat)) {
        return 'pending';
    }

    if (SUCCESS_OR_PROCESSING_CODES.has(cStat)) {
        return 'unknown';
    }

    return 'rejected';
}

function isSuccessfulStatus(status: NFCENormalizedStatus): boolean {
    return status === 'authorized'
        || status === 'cancelled'
        || status === 'denied'
        || status === 'pending'
        || status === 'contingency';
}

export function normalizeNFCEResult(raw: unknown): NFCENormalizedResult {
    const fiscalStatus = pickFiscalStatus(raw);
    const status = classifyFiscalStatus(raw, fiscalStatus);
    const success = isSuccessfulStatus(status);
    const xMotivo = fiscalStatus.xMotivo ?? 'Retorno fiscal NFC-e não autorizado';

    return {
        success,
        status,
        fiscalStatus,
        artifacts: {
            xmls: (raw as { xmls?: unknown; data?: unknown } | undefined)?.xmls
                ?? (raw as { data?: unknown } | undefined)?.data,
            raw,
        },
        ...(success
            ? {}
            : {
                error: {
                    type: 'fiscal' as const,
                    message: xMotivo,
                },
            }),
        raw,
    };
}

export function normalizeNFCETechnicalError(error: unknown): NFCENormalizedResult {
    const message = error instanceof Error ? error.message : String(error);
    const isFiscalRejection = /rejei[cç][aã]o/i.test(message);

    return {
        success: false,
        status: isFiscalRejection ? 'rejected' : 'technical_error',
        fiscalStatus: isFiscalRejection ? { xMotivo: message } : {},
        error: {
            type: isFiscalRejection ? 'fiscal' : 'technical',
            message,
        },
        raw: error,
    };
}
