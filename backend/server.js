import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import axios from "axios";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

/*
|--------------------------------------------------------------------------
| CONFIGURAÇÃO GENESYS
|--------------------------------------------------------------------------
*/

const GENESYS_REGION = process.env.GENESYS_REGION;
const GENESYS_CLIENT_ID = process.env.GENESYS_CLIENT_ID;
const GENESYS_CLIENT_SECRET = process.env.GENESYS_CLIENT_SECRET;

if (!GENESYS_REGION) {
    console.error(
        "ERRO: GENESYS_REGION não foi configurada no arquivo .env"
    );
}

if (!GENESYS_CLIENT_ID) {
    console.error(
        "ERRO: GENESYS_CLIENT_ID não foi configurado no arquivo .env"
    );
}

if (!GENESYS_CLIENT_SECRET) {
    console.error(
        "ERRO: GENESYS_CLIENT_SECRET não foi configurado no arquivo .env"
    );
}

const LOGIN_URL =
    `https://login.${GENESYS_REGION}/oauth/token`;

const API_URL =
    `https://api.${GENESYS_REGION}`;

/*
|--------------------------------------------------------------------------
| TOKEN
|--------------------------------------------------------------------------
|
| O token fica armazenado em memória.
|
| Quando estiver próximo de expirar, um novo token será solicitado
| automaticamente.
|
|--------------------------------------------------------------------------
*/

let accessToken = null;
let tokenExpiration = 0;

let tokenPromise = null;

/*
|--------------------------------------------------------------------------
| OBTER TOKEN
|--------------------------------------------------------------------------
*/

async function getAccessToken() {

    const agora = Date.now();

    /*
    |--------------------------------------------------------------------------
    | Reutiliza o token existente
    |
    | Mantemos uma margem de 60 segundos antes da expiração.
    |--------------------------------------------------------------------------
    */

    if (
        accessToken &&
        agora < tokenExpiration
    ) {
        return accessToken;
    }

    /*
    |--------------------------------------------------------------------------
    | Evita duas requisições simultâneas de token
    |--------------------------------------------------------------------------
    */

    if (tokenPromise) {
        return tokenPromise;
    }

    tokenPromise = (async () => {

        const credentials =
            Buffer
                .from(
                    `${GENESYS_CLIENT_ID}:${GENESYS_CLIENT_SECRET}`
                )
                .toString("base64");

 try {
    const response = await axios.post(
        LOGIN_URL,
        new URLSearchParams({
            grant_type: "client_credentials"
        }).toString(),
        {
            headers: {
                Authorization: `Basic ${credentials}`,
                "Content-Type":
                    "application/x-www-form-urlencoded"
            }
        }
    );

    accessToken =
        response.data.access_token;

    const expiresIn =
        Number(
            response.data.expires_in || 1800
        );

    tokenExpiration =
        Date.now() +
        Math.max(
            expiresIn - 60,
            60
        ) * 1000;

    return accessToken;

}
catch (erro) {

    accessToken = null;
    tokenExpiration = 0;

    console.error(
        "========================================"
    );

    console.error(
        "[GENESYS] FALHA NA AUTENTICAÇÃO"
    );

    console.error(
        "========================================"
    );

    console.error(
        "Status:",
        erro.response?.status
    );

    console.error(
        "Resposta Genesys:",
        erro.response?.data
    );

    console.error(
        "Mensagem:",
        erro.message
    );

    throw new Error(
        "Não foi possível autenticar na Genesys"
    );
}
finally {

    tokenPromise = null;

}

    })();

    return tokenPromise;
}

/*
|--------------------------------------------------------------------------
| GET GENESYS
|--------------------------------------------------------------------------
*/

async function genesysGet(endpoint) {

    const token =
        await getAccessToken();

    try {

        const response =
            await axios.get(
                `${API_URL}${endpoint}`,
                {
                    headers: {
                        Authorization:
                            `Bearer ${token}`,

                        "Content-Type":
                            "application/json"
                    }
                }
            );

        return response.data;

    }
    catch (erro) {

        /*
        |--------------------------------------------------------------------------
        | Token expirado
        |
        | Força nova autenticação e tenta novamente uma única vez.
        |--------------------------------------------------------------------------
        */

        if (
            erro.response?.status === 401
        ) {

            console.log(
                "[GENESYS] Token expirado. Solicitando novo token..."
            );

            accessToken = null;
            tokenExpiration = 0;

            const novoToken =
                await getAccessToken();

            const response =
                await axios.get(
                    `${API_URL}${endpoint}`,
                    {
                        headers: {
                            Authorization:
                                `Bearer ${novoToken}`,

                            "Content-Type":
                                "application/json"
                        }
                    }
                );

            return response.data;
        }

        console.error(
            `[GENESYS GET] ${endpoint}`
        );

        console.error(
            erro.response?.data ||
            erro.message
        );

        throw erro;
    }
}

/*
|--------------------------------------------------------------------------
| POST GENESYS
|--------------------------------------------------------------------------
*/

async function genesysPost(
    endpoint,
    body
) {

    const token =
        await getAccessToken();

    try {

        const response =
            await axios.post(
                `${API_URL}${endpoint}`,
                body,
                {
                    headers: {
                        Authorization:
                            `Bearer ${token}`,

                        "Content-Type":
                            "application/json"
                    }
                }
            );

        return response.data;

    }
    catch (erro) {

        /*
        |--------------------------------------------------------------------------
        | Token expirado
        |--------------------------------------------------------------------------
        */

        if (
            erro.response?.status === 401
        ) {

            console.log(
                "[GENESYS] Token expirado. Renovando..."
            );

            accessToken = null;
            tokenExpiration = 0;

            const novoToken =
                await getAccessToken();

            const response =
                await axios.post(
                    `${API_URL}${endpoint}`,
                    body,
                    {
                        headers: {
                            Authorization:
                                `Bearer ${novoToken}`,

                            "Content-Type":
                                "application/json"
                        }
                    }
                );

            return response.data;
        }

        console.error(
            `[GENESYS POST] ${endpoint}`
        );

        console.error(
            erro.response?.data ||
            erro.message
        );

        throw erro;
    }
}

/*
|--------------------------------------------------------------------------
| FILAS
|--------------------------------------------------------------------------
*/

const filas = [

    {
        id:
            "f7b4c289-7fa2-48e0-b04c-1d7abe44244e",

        nome:
            "Atendimento VIP"
    },

    {
        id:
            "340960ce-fb2e-4609-a7e7-6981ac14354f",

        nome:
            "Atendimento Maraca 1 e Maraca 2.2"
    },

    {
        id:
            "974fe652-4536-4587-b54c-9c365ed40f89",

        nome:
            "Atendimento Maraca 2.1 e Maraca 3"
    },

    {
        id:
            "40e0d1fc-ca33-47a0-a237-1e0f69d71d2e",

        nome:
            "Atendimento Sem Fronteiras e Público Geral"
    }

];

/*
|--------------------------------------------------------------------------
| CONSULTAR OBSERVAÇÕES
|--------------------------------------------------------------------------
*/

async function consultarObservacoes() {

    return await genesysPost(
        "/api/v2/analytics/queues/observations/query",
        {
            filter: {
                type: "or",

                predicates:
                    filas.map(
                        fila => ({
                            type: "dimension",

                            dimension:
                                "queueId",

                            value:
                                fila.id
                        })
                    )
            },

            metrics: [
                "oOnQueueUsers",
                "oInteracting",
                "oWaiting",
                "oAlerting"
            ]
        }
    );
}

/*
|--------------------------------------------------------------------------
| CONSULTAR FILAS
|--------------------------------------------------------------------------
*/

async function consultarFilas() {

    const resultados = [];

    for (const fila of filas) {

        try {

            const dados =
                await genesysGet(
                    `/api/v2/routing/queues/${fila.id}`
                );

            resultados.push(dados);

        }
        catch (erro) {

            console.error(
                `Erro ao consultar fila ${fila.nome}:`
            );

            console.error(
                erro.response?.data ||
                erro.message
            );

            /*
            |--------------------------------------------------------------------------
            | Não derruba todas as filas se uma apresentar erro.
            |--------------------------------------------------------------------------
            */

            resultados.push({
                id: fila.id,
                name: fila.nome
            });
        }
    }

    return resultados;
}

/*
|--------------------------------------------------------------------------
| CONSULTAR ATENDIMENTOS
|--------------------------------------------------------------------------
*/

async function consultarAtendimentos() {

    const agora =
        new Date();

    const inicio =
        new Date();

    inicio.setUTCHours(
        0,
        0,
        0,
        0
    );

    const interval =
        `${inicio.toISOString()}/${agora.toISOString()}`;

    return await genesysPost(
        "/api/v2/analytics/conversations/aggregates/query",
        {
            interval,

            groupBy: [
                "queueId"
            ],

            metrics: [
                "tAnswered"
            ],

            filter: {
                type: "or",

                predicates:
                    filas.map(
                        fila => ({
                            type: "dimension",

                            dimension:
                                "queueId",

                            operator:
                                "matches",

                            value:
                                fila.id
                        })
                    )
            }
        }
    );
}
/*
|--------------------------------------------------------------------------
| CONSULTAR MEMBROS DA FILA
|--------------------------------------------------------------------------
|
| Usa paginação.
|--------------------------------------------------------------------------
*/

async function consultarMembrosFila(fila) {

    const membros = [];

    let pageNumber = 1;

    while (true) {

        const dados =
            await genesysGet(
                `/api/v2/routing/queues/${fila.id}/members?pageSize=100&pageNumber=${pageNumber}`
            );

        if (
            Array.isArray(
                dados.entities
            )
        ) {

            membros.push(
                ...dados.entities
            );
        }

        if (!dados.nextUri) {
            break;
        }

        pageNumber++;
    }

    return membros;
}

/*
|--------------------------------------------------------------------------
| CONSULTAR AGENTES ÚNICOS
|--------------------------------------------------------------------------
|
| Um mesmo agente pode estar em várias filas.
|
| Aqui ele aparece somente UMA vez.
|--------------------------------------------------------------------------
*/

async function consultarAgentesUnicos() {

    const resultados = [];

    /*
    |--------------------------------------------------------------------------
    | Fazemos uma fila por vez para reduzir o risco de 429.
    |--------------------------------------------------------------------------
    */

    for (const fila of filas) {

        try {

            const membros =
                await consultarMembrosFila(
                    fila
                );

            resultados.push(
                membros
            );

        }
        catch (erro) {

            console.error(
                `Erro ao consultar membros da fila ${fila.nome}:`
            );

            console.error(
                erro.response?.data ||
                erro.message
            );

            resultados.push([]);
        }
    }

    const agentes =
        new Map();

    for (const membros of resultados) {

        for (const membro of membros) {

            /*
            |--------------------------------------------------------------------------
            | Só considera quem está efetivamente na fila.
            |--------------------------------------------------------------------------
            */

            if (
                membro.joined !== true
            ) {
                continue;
            }

            const userId =
                membro.user?.id;

            if (
                !userId ||
                userId === "UNKNOWN-USER"
            ) {
                continue;
            }

            if (
                !agentes.has(userId)
            ) {

                agentes.set(
                    userId,
                    {
                        id:
                            userId,

                        nome:
                            membro.user?.name ||
                            membro.name ||
                            "Agente"
                    }
                );
            }
        }
    }

    const resultado =
        Array.from(
            agentes.values()
        );


    return resultado;
}

/*
|--------------------------------------------------------------------------
| CONSULTAR STATUS DO AGENTE
|--------------------------------------------------------------------------
*/

async function consultarStatusAgente(
    agente
) {

    try {

        const dados =
            await genesysGet(
                `/api/v2/users/${agente.id}/routingstatus`
            );

        return {
            ...agente,

            status:
                dados.status ||
                "UNKNOWN",

            startTime:
                dados.startTime ||
                null
        };

    }
    catch (erro) {

        console.error(
            `Erro ao consultar status de ${agente.nome}:`
        );

        console.error(
            erro.response?.data ||
            erro.message
        );

        return {
            ...agente,

            status:
                "UNKNOWN",

            startTime:
                null
        };
    }
}

/*
|--------------------------------------------------------------------------
| LIMITADOR DE CONCORRÊNCIA
|--------------------------------------------------------------------------
|
| Evita disparar dezenas de requisições simultaneamente.
|--------------------------------------------------------------------------
*/

async function executarComLimite(
    itens,
    limite,
    callback
) {

    const resultados =
        new Array(
            itens.length
        );

    let indice = 0;

    async function trabalhador() {

        while (true) {

            const atual =
                indice++;

            if (
                atual >= itens.length
            ) {
                return;
            }

            resultados[atual] =
                await callback(
                    itens[atual]
                );
        }
    }

    const trabalhadores = [];

    const quantidade =
        Math.min(
            limite,
            itens.length
        );

    for (
        let i = 0;
        i < quantidade;
        i++
    ) {

        trabalhadores.push(
            trabalhador()
        );
    }

    await Promise.all(
        trabalhadores
    );

    return resultados;
}

/*
|--------------------------------------------------------------------------
| CONSULTAR STATUS DOS AGENTES
|--------------------------------------------------------------------------
*/

async function consultarStatusAgentes(
    agentes
) {

    /*
    |--------------------------------------------------------------------------
    | No máximo 5 consultas simultâneas.
    |--------------------------------------------------------------------------
    */

    const resultados =
        await executarComLimite(
            agentes,
            5,
            agente =>
                consultarStatusAgente(
                    agente
                )
        );

    return resultados;
}

/*
|--------------------------------------------------------------------------
| RESUMO GERAL DOS AGENTES
|--------------------------------------------------------------------------
|
| IMPORTANTE:
|
| NÃO SOMAMOS AGENTES DAS FILAS.
|
| O agente já foi deduplicado pelo user.id.
|--------------------------------------------------------------------------
*/

function organizarResumoAgentes(
    agentes
) {

    const resumo = {

        total:
            0,

        disponivel:
            0,

        emAtendimento:
            0,

        emPausa:
            0,

        naoRespondendo:
            0,

        desconhecido:
            0
    };

    for (
        const agente of agentes
    ) {

        resumo.total++;

        switch (
            agente.status
        ) {

            case "IDLE":

                resumo.disponivel++;

                break;

            case "INTERACTING":

                resumo.emAtendimento++;

                break;

            case "OFF_QUEUE":

                resumo.emPausa++;

                break;

            case "NOT_RESPONDING":

                resumo.naoRespondendo++;

                break;

            default:

                resumo.desconhecido++;

                break;
        }
    }

    return resumo;
}

/*
|--------------------------------------------------------------------------
| ORGANIZAR ATENDIMENTOS
|--------------------------------------------------------------------------
*/

function organizarAtendimentos(
    dados
) {

    const resultado = {};

    /*
    |--------------------------------------------------------------------------
    | Inicializa todas as filas
    |--------------------------------------------------------------------------
    */

    for (const fila of filas) {

        resultado[fila.id] = 0;
    }

    /*
    |--------------------------------------------------------------------------
    | Processa os resultados da Genesys
    |--------------------------------------------------------------------------
    */

    for (
        const grupo of
        dados.results || []
    ) {

        const queueId =
            grupo.group?.queueId;

        if (!queueId) {
            continue;
        }

        /*
        |--------------------------------------------------------------------------
        | Verifica se a fila pertence às filas configuradas
        |--------------------------------------------------------------------------
        */

        if (
            !Object.prototype.hasOwnProperty.call(
                resultado,
                queueId
            )
        ) {
            continue;
        }

        /*
        |--------------------------------------------------------------------------
        | Percorre os intervalos
        |--------------------------------------------------------------------------
        */

        for (
            const dado of
            grupo.data || []
        ) {

            /*
            |--------------------------------------------------------------------------
            | Métricas retornadas pela Genesys
            |--------------------------------------------------------------------------
            */

            for (
                const metric of
                dado.metrics || []
            ) {

                /*
                |--------------------------------------------------------------------------
                | tAnswered
                |
                | stats.count = quantidade de chamadas atendidas
                |--------------------------------------------------------------------------
                */

                if (
                    metric.metric ===
                    "tAnswered"
                ) {

                    resultado[queueId] +=
                        Number(
                            metric.stats?.count ||
                            0
                        );
                }
            }
        }
    }

    return resultado;
}

/*
|--------------------------------------------------------------------------
| ORGANIZAR DADOS DAS FILAS
|--------------------------------------------------------------------------
*/

function organizarDados(
    dadosObservacoes,
    dadosFilas,
    dadosAtendimentos
) {

    const resultado = {};

    /*
    |--------------------------------------------------------------------------
    | Inicializa todas as filas
    |--------------------------------------------------------------------------
    */

    for (const fila of filas) {

        resultado[fila.id] = {

            id:
                fila.id,

            nome:
                fila.nome,

            agentes: {

                disponivel:
                    0,

                emAtendimento:
                    0
            },

            voz: {

                aguardando:
                    0,

                interagindo:
                    0,

                alertando:
                    0
            },

            atendimentos: {

                total:
                    Number(
                        dadosAtendimentos[
                            fila.id
                        ] || 0
                    )
            }
        };
    }

    /*
    |--------------------------------------------------------------------------
    | Processa observações
    |--------------------------------------------------------------------------
    */

    for (
        const grupo of
        dadosObservacoes.results || []
    ) {

        const queueId =
            grupo.group?.queueId;

        if (!queueId) {
            continue;
        }

        if (!resultado[queueId]) {
            continue;
        }

        /*
        |--------------------------------------------------------------------------
        | AGENTES POR FILA
        |
        | Esses valores continuam sendo os valores específicos da fila.
        |
        | O resumo geral NÃO utiliza esses números.
        |--------------------------------------------------------------------------
        */

        if (
            !grupo.group.mediaType
        ) {

            for (
                const item of
                grupo.data || []
            ) {

                const metric =
                    item.metric;

                const qualifier =
                    item.qualifier;

                const count =
                    Number(
                        item.stats?.count ||
                        0
                    );

                if (
                    metric ===
                        "oOnQueueUsers" &&
                    qualifier ===
                        "IDLE"
                ) {

                    resultado[queueId]
                        .agentes
                        .disponivel =
                            count;
                }

                if (
                    metric ===
                        "oOnQueueUsers" &&
                    qualifier ===
                        "INTERACTING"
                ) {

                    resultado[queueId]
                        .agentes
                        .emAtendimento =
                            count;
                }
            }
        }

        /*
        |--------------------------------------------------------------------------
        | VOZ
        |--------------------------------------------------------------------------
        */

        if (
            grupo.group.mediaType ===
            "voice"
        ) {

            for (
                const item of
                grupo.data || []
            ) {

                const count =
                    Number(
                        item.stats?.count ||
                        0
                    );

                if (
                    item.metric ===
                    "oWaiting"
                ) {

                    resultado[queueId]
                        .voz
                        .aguardando =
                            count;
                }

                if (
                    item.metric ===
                    "oInteracting"
                ) {

                    resultado[queueId]
                        .voz
                        .interagindo =
                            count;
                }

                if (
                    item.metric ===
                    "oAlerting"
                ) {

                    resultado[queueId]
                        .voz
                        .alertando =
                            count;
                }
            }
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Segurança
    |--------------------------------------------------------------------------
    */

    for (
        const queueId of
        Object.keys(resultado)
    ) {

        resultado[queueId]
            .agentes
            .disponivel =
            Math.max(
                0,
                Number(
                    resultado[queueId]
                        .agentes
                        .disponivel ||
                    0
                )
            );

        resultado[queueId]
            .agentes
            .emAtendimento =
            Math.max(
                0,
                Number(
                    resultado[queueId]
                        .agentes
                        .emAtendimento ||
                    0
                )
            );
    }

    return Object.values(
        resultado
    );
}

/*
|--------------------------------------------------------------------------
| CACHE DO PAINEL
|--------------------------------------------------------------------------
|
| O frontend pode consultar a cada 5 segundos.
|
| Entretanto não precisamos consultar a Genesys a cada 5 segundos.
|
| O cache dura 10 segundos.
|
| Isso reduz bastante o risco de HTTP 429.
|--------------------------------------------------------------------------
*/

let cachePainel = null;

let cachePainelTimestamp = 0;

let atualizacaoEmAndamento = null;

const CACHE_TTL =
    10 * 1000;

/*
|--------------------------------------------------------------------------
| GERAR PAINEL
|--------------------------------------------------------------------------
*/

async function gerarPainel() {

    /*
    |--------------------------------------------------------------------------
    | Se já existe uma atualização em andamento,
    | outros usuários esperam a mesma requisição.
    |--------------------------------------------------------------------------
    */

    if (
        atualizacaoEmAndamento
    ) {

        return await atualizacaoEmAndamento;
    }

    atualizacaoEmAndamento =
        (async () => {

            console.log(
                `[${new Date().toLocaleTimeString()}] Atualizando painel...`
            );

            /*
            |--------------------------------------------------------------------------
            | Consultas principais
            |--------------------------------------------------------------------------
            */

            const [
                dadosObservacoes,
                dadosFilas,
                dadosAtendimentos,
                agentesUnicos
            ] =
                await Promise.all([
                    consultarObservacoes(),

                    consultarFilas(),

                    consultarAtendimentos(),

                    consultarAgentesUnicos()
                ]);

                console.log(
    "========================================"
);

console.log(
    "RESPOSTA ORIGINAL DE ATENDIMENTOS"
);

console.dir(
    dadosAtendimentos,
    {
        depth: null
    }
);

console.log(
    "========================================"
);

            /*
            |--------------------------------------------------------------------------
            | Status dos agentes
            |--------------------------------------------------------------------------
            */

            const agentesComStatus =
                await consultarStatusAgentes(
                    agentesUnicos
                );

            /*
            |--------------------------------------------------------------------------
            | Atendimentos
            |--------------------------------------------------------------------------
            */

            const atendimentos =
                organizarAtendimentos(
                    dadosAtendimentos
                );

            /*
            |--------------------------------------------------------------------------
            | Filas
            |--------------------------------------------------------------------------
            */

            const resultado =
                organizarDados(
                    dadosObservacoes,

                    dadosFilas,

                    atendimentos
                );

            /*
            |--------------------------------------------------------------------------
            | RESUMO GERAL
            |--------------------------------------------------------------------------
            |
            | Aqui estão os números reais de agentes únicos.
            |--------------------------------------------------------------------------
            */

            const resumo =
                organizarResumoAgentes(
                    agentesComStatus
                );

            

            const painel = {

                sucesso:
                    true,

                atualizadoEm:
                    new Date().toISOString(),

                resumo: {

                    total:
                        resumo.total,

                    disponivel:
                        resumo.disponivel,

                    emAtendimento:
                        resumo.emAtendimento,

                    emPausa:
                        resumo.emPausa,

                    naoRespondendo:
                        resumo.naoRespondendo,

                    desconhecido:
                        resumo.desconhecido
                },

                filas:
                    resultado
            };

            /*
            |--------------------------------------------------------------------------
            | Salva no cache
            |--------------------------------------------------------------------------
            */

            cachePainel =
                painel;

            cachePainelTimestamp =
                Date.now();

            return painel;

        })();

    try {

        return await atualizacaoEmAndamento;

    }
    finally {

        atualizacaoEmAndamento =
            null;
    }
}

/*
|--------------------------------------------------------------------------
| ENDPOINT PRINCIPAL
|--------------------------------------------------------------------------
*/

app.get(
    "/api/painel",
    async (req, res) => {

        try {

            const agora =
                Date.now();

            /*
            |--------------------------------------------------------------------------
            | Retorna cache se ainda estiver válido
            |--------------------------------------------------------------------------
            */

            if (
                cachePainel &&
                (
                    agora -
                    cachePainelTimestamp
                ) < CACHE_TTL
            ) {

                return res.json(
                    cachePainel
                );
            }

            /*
            |--------------------------------------------------------------------------
            | Caso contrário, atualiza.
            |--------------------------------------------------------------------------
            */

            const painel =
                await gerarPainel();

            return res.json(
                painel
            );

        }
        catch (erro) {

            console.error(
                "========================================"
            );

            console.error(
                "ERRO NO ENDPOINT /api/painel"
            );

            console.error(
                "========================================"
            );

            console.error(
                erro.response?.data ||
                erro.message ||
                erro
            );

            /*
            |--------------------------------------------------------------------------
            | Se existir cache anterior, ainda podemos entregar os dados antigos
            | em vez de derrubar o painel inteiro.
            |--------------------------------------------------------------------------
            */

            if (cachePainel) {

                return res.json({

                    ...cachePainel,

                    cache:
                        true,

                    erroAtualizacao:
                        erro.message
                });
            }

            return res.status(500).json({

                sucesso:
                    false,

                erro:
                    "Erro ao consultar a Genesys",

                detalhes:
                    erro.message
            });
        }
    }
);

/*
|--------------------------------------------------------------------------
| TESTE DO BACKEND
|--------------------------------------------------------------------------
*/

app.get(
    "/",
    (req, res) => {

        res.json({

            mensagem:
                "Backend do painel Genesys funcionando",

            endpoint:
                "/api/painel",

            genesys:
                GENESYS_REGION
                    ? "Configurada"
                    : "Não configurada"
        });
    }
);

/*
|--------------------------------------------------------------------------
| TESTE DE AUTENTICAÇÃO
|--------------------------------------------------------------------------
|
| Pode acessar:
|
| http://localhost:3000/api/teste-token
|
|--------------------------------------------------------------------------
*/

app.get(
    "/api/teste-token",
    async (req, res) => {

        try {

            const token =
                await getAccessToken();

            return res.json({

                sucesso:
                    true,

                mensagem:
                    "Autenticação com a Genesys funcionando",

                tokenConfigurado:
                    Boolean(token),

                regiao:
                    GENESYS_REGION
            });

        }
        catch (erro) {

            return res.status(500).json({

                sucesso:
                    false,

                erro:
                    erro.message
            });
        }
    }
);

/*
|--------------------------------------------------------------------------
| INICIAR SERVIDOR
|--------------------------------------------------------------------------
*/

app.listen(
    PORT,
    () => {
        console.log(
            `Servidor backend rodando em http://localhost:${PORT}`
        );
    }
);