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

import { NFeWizardProps } from '@nfewizard/types/shared';
import { Cancelamento } from '@nfewizard/types/nfe';
import { Environment, Utility, XmlBuilder, GerarConsulta, SaveFiles, logger } from '@nfewizard/shared';
import { AxiosInstance } from 'axios';
import { NFCEAutorizacaoService } from './services/NFCEAutorizacao/NFCEAutorizacaoService.js';
import { NFCECancelamentoService } from './services/NFCERecepcaoEvento/NFCECancelamentoService.js';
import { NFCERetornoAutorizacaoService } from './services/NFCERetornoAutorizacao/NFCERetornoAutorizacaoService.js';
import { NFCEConsultaProtocoloService } from './services/NFCEConsultaProtocolo/NFCEConsultaProtocoloService.js';
import { NFCEAutorizacao } from './operations/NFCEAutorizacao/NFCEAutorizacao.js';
import { NFCERetornoAutorizacao } from './operations/NFCERetornoAutorizacao/NFCERetornoAutorizacao.js';
import { NFCECancelamento } from './operations/NFCERecepcaoEvento/NFCECancelamento.js';
import {
    NFCENormalizedResult,
    normalizeNFCEResult,
    normalizeNFCETechnicalError,
} from './NFCEResultNormalizer.js';

export type NFCERetornoAutorizacaoInput = {
    tipoEmissao?: 0 | 1;
    nRec?: string;
    recibo?: string;
    protNFe?: any[];
    xmlNFe?: string[];
};

/**
 * Classe principal para operações NFCe
 * Fornece interface simplificada para autorização e consulta de NFCe
 * Segue o mesmo padrão de NFeWizard do pacote principal
 */
export class NFCEWizard {
    private config: NFeWizardProps = {} as NFeWizardProps;
    private environment: Environment = {} as Environment;
    private utility: Utility = {} as Utility;
    private xmlBuilder: XmlBuilder = {} as XmlBuilder;
    private axios: AxiosInstance = {} as AxiosInstance;
    private saveFiles: SaveFiles = {} as SaveFiles;
    private gerarConsulta: GerarConsulta = {} as GerarConsulta;

    constructor() {
        // Construtor vazio - environment será carregado via NFE_LoadEnvironment
    }

    /**
     * Carrega as configurações do ambiente NFCe
     * @param config - Configurações do NFeWizard (mesmo formato do pacote principal)
     */
    async NFE_LoadEnvironment({ config }: { config: NFeWizardProps }) {
        try {
            this.config = config;
            // Carrega Ambiente (mesmo padrão do NFeWizard)
            this.environment = new Environment(this.config);
            const { axios } = await this.environment.loadEnvironment();
            this.axios = axios;

            // Inicia método de Utilitários
            this.utility = new Utility(this.environment);
            this.saveFiles = new SaveFiles(this.environment, this.utility);

            // Inicia método de geração de XML
            this.xmlBuilder = new XmlBuilder(this.environment);
            this.gerarConsulta = new GerarConsulta(this.environment, this.utility, this.xmlBuilder);

        } catch (error) {
            logger.error(``, error, { context: 'NFE_LoadEnvironment' });
            throw new Error(`Erro ao inicializar a lib: ${error}`);
        }
    }

    /**
     * Autoriza uma NFCe
     * @param nfce - Dados da NFCe em JSON do padrão da lib (`NFe`) ou um XML
     *               de envio (`enviNFe` / `NFe` solo) em string. Quando string,
     *               o XML é convertido para JSON antes de seguir o fluxo normal.
     * @returns Resultado da autorização
     */
    async NFCE_Autorizacao(nfce?: any): Promise<any> {
        const result = await this.NFCE_AutorizacaoDetalhada(nfce);

        if (!result.success) {
            throw new Error(`NFCE_Autorizacao: ${result.error?.message ?? 'Falha ao autorizar NFC-e'}`);
        }

        return result.artifacts?.xmls;
    }

    /**
     * Autoriza uma NFCe e retorna contrato normalizado para decisões fiscais.
     * Mantém cStat/xMotivo/chave/protocolo disponíveis sem depender de console.
     */
    async NFCE_AutorizacaoDetalhada(nfce?: any): Promise<NFCENormalizedResult> {
        try {
            const nfceAutorizacaoService = new NFCEAutorizacaoService(
                this.environment,
                this.utility,
                this.xmlBuilder,
                this.axios,
                this.saveFiles,
                this.gerarConsulta
            );
            const nfceAutorizacao = new NFCEAutorizacao(nfceAutorizacaoService);
            const response = await nfceAutorizacao.Exec(nfce);

            return normalizeNFCEResult(response);
        } catch (error: any) {
            logger.error(``, error, { context: 'NFCE_Autorizacao' });
            return normalizeNFCETechnicalError(error);
        }
    }

    /**
     * Consulta o retorno da autorização de uma NFCe
     * @param data - Dados do retorno: recibo/nRec para assíncrono ou protNFe para síncrono
     * @returns Resultado da consulta
     */
    async NFCE_RetornoAutorizacao(data: NFCERetornoAutorizacaoInput | string): Promise<NFCENormalizedResult> {
        try {
            const nfceRetornoAutorizacaoService = new NFCERetornoAutorizacaoService(
                this.environment,
                this.utility,
                this.xmlBuilder,
                this.axios,
                this.saveFiles,
                this.gerarConsulta
            );
            const nfceRetornoAutorizacao = new NFCERetornoAutorizacao(nfceRetornoAutorizacaoService);
            const input = typeof data === 'string'
                ? { tipoEmissao: 0 as const, nRec: data, xmlNFe: [] }
                : {
                    tipoEmissao: data.tipoEmissao ?? (data.nRec || data.recibo ? 0 : 1),
                    nRec: data.nRec ?? data.recibo,
                    protNFe: data.protNFe,
                    xmlNFe: data.xmlNFe ?? [],
                };
            const response = await nfceRetornoAutorizacao.getXmlRetorno(input);
            return normalizeNFCEResult(response);
        } catch (error) {
            logger.error(``, error, { context: 'NFCE_RetornoAutorizacao' });
            return normalizeNFCETechnicalError(error);
        }
    }

    /**
     * Consulta a situação atual da NFCe por chave de acesso.
     * Deve ser usado antes de retry/fallback quando a emissão ficar incerta.
     */
    async NFCE_ConsultaProtocolo(chave: string): Promise<NFCENormalizedResult> {
        try {
            const nfceConsultaProtocoloService = new NFCEConsultaProtocoloService(
                this.environment,
                this.utility,
                this.xmlBuilder,
                this.axios,
                this.saveFiles,
                this.gerarConsulta
            );
            const response = await nfceConsultaProtocoloService.Exec(chave);
            return normalizeNFCEResult(response);
        } catch (error) {
            logger.error(``, error, { context: 'NFCE_ConsultaProtocolo' });
            return normalizeNFCETechnicalError(error);
        }
    }

    /**
     * Cancelamento de NFCe
     * @param evento - Dados do evento de cancelamento
     * @returns Resultado do cancelamento
     */
    async NFCE_Cancelamento(evento: Cancelamento): Promise<any> {
        try {
            // Adiciona automaticamente o modelo 65 para NFCe
            const eventoComModelo = {
                ...evento,
                modelo: '65'
            };

            const nfceCancelamentoService = new NFCECancelamentoService(
                this.environment,
                this.utility,
                this.xmlBuilder,
                this.axios,
                this.saveFiles,
                this.gerarConsulta
            );
            const nfceCancelamento = new NFCECancelamento(nfceCancelamentoService);
            const response = await nfceCancelamento.Exec(eventoComModelo);

            return response;
        } catch (error: any) {
            logger.error(``, error, { context: 'NFCE_Cancelamento' });
            throw new Error(`NFCE_Cancelamento: ${error.message}`);
        }
    }

    /**
     * Obtém a instância do Environment (para acesso avançado)
     */
    getEnvironment(): Environment {
        return this.environment;
    }
}
