/*
 * This file is part of NFeWizard-io.
 * 
 * NFeWizard-io is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 * 
 * NFeWizard-io is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 * 
 * You should have received a copy of the GNU General Public License
 * along with NFeWizard-io. If not, see <https://www.gnu.org/licenses/>.
 */
import { AxiosInstance, AxiosResponse } from 'axios';
import { GerarConsultaImpl, SaveFilesImpl } from '@nfewizard/types/shared';
import { parseStringPromise } from 'xml2js';

type NFCEConsultaEnvironment = {
    config: {
        dfe: { UF: string };
        nfe: { ambiente: number; versaoDF: string };
    };
    getConfig(): {
        dfe: { UF: string };
        nfe: { ambiente: number; versaoDF: string };
    };
};

type NFCEConsultaXmlBuilder = {
    gerarXml(data: unknown, rootTag: string, metodo: string): string;
};

function findInObj(obj: unknown, key: string): unknown {
    if (!obj || typeof obj !== 'object') {
        return undefined;
    }

    if (Array.isArray(obj)) {
        for (const item of obj) {
            const found = findInObj(item, key);
            if (found !== undefined) {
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
        const found = findInObj(value, key);
        if (found !== undefined) {
            return found;
        }
    }

    return undefined;
}

function unwrapXml2jsValue(value: unknown): unknown {
    if (Array.isArray(value)) {
        if (value.length === 1) {
            return unwrapXml2jsValue(value[0]);
        }
        return value.map((item) => unwrapXml2jsValue(item));
    }

    if (!value || typeof value !== 'object') {
        return value;
    }

    const normalized: Record<string, unknown> = {};
    for (const [key, entryValue] of Object.entries(value as Record<string, unknown>)) {
        if (key === '$') {
            continue;
        }
        normalized[key] = unwrapXml2jsValue(entryValue);
    }

    return normalized;
}

export class NFCEConsultaProtocoloService {
    private readonly metodo = 'NFEConsultaProtocolo';

    constructor(
        private readonly environment: NFCEConsultaEnvironment,
        _utility: unknown,
        private readonly xmlBuilder: NFCEConsultaXmlBuilder,
        private readonly axios: AxiosInstance,
        private readonly saveFiles: SaveFilesImpl,
        private readonly gerarConsulta: GerarConsultaImpl,
    ) { }

    protected gerarXml(chave: string): string {

        if (!/^\d{44}$/.test(chave)) {
            throw new Error('Chave de acesso NFC-e inválida. Informe 44 dígitos.');
        }

        const { nfe: { ambiente, versaoDF } } = this.environment.getConfig();

        const xmlObject = {
            $: {
                versao: versaoDF,
                xmlns: 'http://www.portalfiscal.inf.br/nfe'
            },
            tpAmb: ambiente,
            xServ: 'CONSULTAR',
            chNFe: chave,
        };

        return this.xmlBuilder.gerarXml(xmlObject, 'consSitNFe', this.metodo);
    }

    private setContentType() {
        const UF = this.environment.config.dfe.UF;
        const ufsAppSoad = ['MG', 'GO', 'MT', 'MS', 'AM', 'DF'];

        if (ufsAppSoad.includes(UF)) {
            return 'application/soap+xml';
        }

        return 'text/xml; charset=utf-8';
    }

    private async parseConsultaProtocolo(xml: string): Promise<Record<string, unknown>> {
        const parsed = await parseStringPromise(xml);
        const body = findInObj(parsed, 'retConsSitNFe');

        if (!body) {
            throw new Error('Retorno de consulta de protocolo NFC-e inválido: retConsSitNFe não encontrado.');
        }

        const normalized = unwrapXml2jsValue(body);
        return {
            ...(normalized as Record<string, unknown>),
            xml,
        };
    }

    async Exec(chave: string): Promise<Record<string, unknown>> {
        let xmlConsulta = '';
        let xmlConsultaSoap = '';
        let responseInJson: Record<string, unknown> | undefined;
        let xmlRetorno: AxiosResponse<any, any> = {} as AxiosResponse<any, any>;
        const contentType = this.setContentType();

        try {
            xmlConsulta = this.gerarXml(chave);
            const { xmlFormated, agent, webServiceUrl, action } = await this.gerarConsulta.gerarConsulta(
                xmlConsulta,
                this.metodo,
                undefined,
                undefined,
                'NFCe',
            );

            xmlConsultaSoap = xmlFormated;
            xmlRetorno = await this.axios.post(webServiceUrl, xmlFormated, {
                headers: {
                    'Content-Type': contentType,
                    'SOAPAction': action,
                },
                httpsAgent: agent,
            });

            responseInJson = await this.parseConsultaProtocolo(xmlRetorno.data);
            return responseInJson;
        } finally {
            this.saveFiles.salvaArquivos(xmlConsulta, responseInJson, xmlRetorno, this.metodo, xmlConsultaSoap);
        }
    }
}
