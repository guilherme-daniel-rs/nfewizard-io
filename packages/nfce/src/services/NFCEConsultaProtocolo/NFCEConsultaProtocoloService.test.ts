import { NFCEConsultaProtocoloService } from './NFCEConsultaProtocoloService.js';

describe('NFCEConsultaProtocoloService', () => {
    it('consulta protocolo usando webservice NFC-e e metodo NFEConsultaProtocolo', async () => {
        const chave = '35260612345678000123650010000000011000000010';
        const environment = {
            config: {
                dfe: { UF: 'SP' },
                nfe: { ambiente: 2, versaoDF: '4.00' },
            },
            getConfig() {
                return this.config;
            },
            getHttpAgent() {
                return {};
            },
        };
        const utility = {};
        const xmlBuilder = {
            gerarXml: jest.fn((data: any, rootTag: string) => {
                return `<${rootTag}><tpAmb>${data.tpAmb}</tpAmb><xServ>${data.xServ}</xServ><chNFe>${data.chNFe}</chNFe></${rootTag}>`;
            }),
        };
        const gerarConsulta = {
            gerarConsulta: jest.fn(async () => ({
                xmlFormated: '<soap>consulta</soap>',
                webServiceUrl: 'https://homologacao.nfce.fazenda.sp.gov.br/ws/NFeConsultaProtocolo4.asmx',
                action: 'http://www.portalfiscal.inf.br/nfe/wsdl/NFeConsultaProtocolo4/nfeConsultaNF',
                agent: {},
            })),
        };
        const axios = {
            post: jest.fn(async () => ({
                data: `<?xml version="1.0" encoding="utf-8"?>
                    <soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope">
                      <soap:Body>
                        <nfeResultMsg>
                          <retConsSitNFe versao="4.00">
                            <tpAmb>2</tpAmb>
                            <verAplic>SP_NFCE_PL_009_V4</verAplic>
                            <cStat>100</cStat>
                            <xMotivo>Autorizado o uso da NF-e</xMotivo>
                            <chNFe>${chave}</chNFe>
                            <protNFe>
                              <infProt>
                                <chNFe>${chave}</chNFe>
                                <dhRecbto>2026-06-18T12:00:00-03:00</dhRecbto>
                                <nProt>13526000000000001</nProt>
                                <cStat>100</cStat>
                                <xMotivo>Autorizado o uso da NF-e</xMotivo>
                              </infProt>
                            </protNFe>
                          </retConsSitNFe>
                        </nfeResultMsg>
                      </soap:Body>
                    </soap:Envelope>`,
            })),
        };
        const saveFiles = {
            salvaArquivos: jest.fn(),
        };

        const service = new NFCEConsultaProtocoloService(
            environment as any,
            utility as any,
            xmlBuilder as any,
            axios as any,
            saveFiles as any,
            gerarConsulta as any,
        );

        const result = await (service as any).Exec(chave);

        expect(gerarConsulta.gerarConsulta).toHaveBeenCalledWith(
            expect.stringContaining(chave),
            'NFEConsultaProtocolo',
            undefined,
            undefined,
            'NFCe',
        );
        expect(axios.post).toHaveBeenCalledWith(
            'https://homologacao.nfce.fazenda.sp.gov.br/ws/NFeConsultaProtocolo4.asmx',
            '<soap>consulta</soap>',
            expect.objectContaining({
                headers: expect.objectContaining({ 'Content-Type': 'text/xml; charset=utf-8' }),
            }),
        );
        expect(result).toMatchObject({
            cStat: '100',
            xMotivo: 'Autorizado o uso da NF-e',
            chNFe: chave,
        });
    });
});
