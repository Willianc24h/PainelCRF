import axios from "axios";

const REGION = process.env.GENESYS_REGION;

const LOGIN_URL =
    `https://login.${REGION}/oauth/token`;

const API_URL =
    `https://api.${REGION}`;

let accessToken = null;
let tokenExpiration = 0;

let tokenRequest = null;


/*
|--------------------------------------------------------------------------
| OBTER TOKEN
|--------------------------------------------------------------------------
*/

export async function getAccessToken() {

    const now = Date.now();


    /*
    |--------------------------------------------------------------------------
    | Reutiliza o token enquanto ainda estiver válido.
    |
    | Mantemos uma margem de 60 segundos antes da expiração.
    |--------------------------------------------------------------------------
    */

    if (
        accessToken &&
        now < tokenExpiration
    ) {

        return accessToken;

    }


    /*
    |--------------------------------------------------------------------------
    | Se outra requisição já estiver solicitando um token,
    | aguardamos a mesma requisição.
    |
    | Isso evita várias chamadas simultâneas ao OAuth.
    |--------------------------------------------------------------------------
    */

    if (tokenRequest) {

        return await tokenRequest;

    }


    tokenRequest = (async () => {

        const credentials = Buffer
            .from(
                `${process.env.GENESYS_CLIENT_ID}:${process.env.GENESYS_CLIENT_SECRET}`
            )
            .toString("base64");


        try {

            console.log(
                "[GENESYS] Solicitando novo token..."
            );


            const response = await axios.post(

                LOGIN_URL,

                "grant_type=client_credentials",

                {

                    headers: {

                        Authorization:
                            `Basic ${credentials}`,

                        "Content-Type":
                            "application/x-www-form-urlencoded"

                    }

                }

            );


            accessToken =
                response.data.access_token;


            const expiresIn =
                Number(
                    response.data.expires_in || 3600
                );


            /*
            |--------------------------------------------------------------------------
            | Renova 60 segundos antes de expirar.
            |--------------------------------------------------------------------------
            */

            tokenExpiration =
                Date.now() +
                ((expiresIn - 60) * 1000);


            console.log(
                "[GENESYS] Novo token obtido com sucesso."
            );


            console.log(
                `[GENESYS] Token válido por aproximadamente ${Math.floor(expiresIn / 60)} minutos.`
            );


            return accessToken;


        }
        catch (error) {

            console.error(
                "[GENESYS] Erro ao autenticar:",
                error.response?.data ||
                error.message
            );


            accessToken = null;

            tokenExpiration = 0;


            throw new Error(
                "Não foi possível autenticar na Genesys."
            );

        }

    })();


    try {

        return await tokenRequest;

    }
    finally {

        tokenRequest = null;

    }

}


/*
|--------------------------------------------------------------------------
| GET GENESYS
|--------------------------------------------------------------------------
*/

export async function genesysGet(endpoint) {

    let token =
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
    catch (error) {


        /*
        |--------------------------------------------------------------------------
        | TOKEN EXPIRADO
        |
        | Se a Genesys devolver 401, descartamos o token atual,
        | geramos outro e tentamos novamente uma única vez.
        |--------------------------------------------------------------------------
        */

        if (
            error.response?.status === 401
        ) {

            console.log(
                "[GENESYS] Token expirado. Gerando novo token..."
            );


            accessToken = null;

            tokenExpiration = 0;


            token =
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
            catch (retryError) {

                console.error(
                    `[GENESYS] Erro após renovar token em ${endpoint}:`,
                    retryError.response?.data ||
                    retryError.message
                );


                throw retryError;

            }

        }


        console.error(

            `[GENESYS] Erro GET ${endpoint}:`,

            error.response?.data ||
            error.message

        );


        throw error;

    }

}


/*
|--------------------------------------------------------------------------
| POST GENESYS
|--------------------------------------------------------------------------
*/

export async function genesysPost(
    endpoint,
    data
) {

    let token =
        await getAccessToken();


    try {

        const response =
            await axios.post(

                `${API_URL}${endpoint}`,

                data,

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
    catch (error) {


        /*
        |--------------------------------------------------------------------------
        | TOKEN EXPIRADO
        |--------------------------------------------------------------------------
        */

        if (
            error.response?.status === 401
        ) {

            console.log(
                "[GENESYS] Token expirado durante POST. Gerando novo token..."
            );


            accessToken = null;

            tokenExpiration = 0;


            token =
                await getAccessToken();


            try {

                const response =
                    await axios.post(

                        `${API_URL}${endpoint}`,

                        data,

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
            catch (retryError) {

                console.error(

                    `[GENESYS] Erro após renovar token em ${endpoint}:`,

                    retryError.response?.data ||
                    retryError.message

                );


                throw retryError;

            }

        }


        console.error(

            `[GENESYS] Erro POST ${endpoint}:`,

            error.response?.data ||
            error.message

        );


        throw error;

    }

}