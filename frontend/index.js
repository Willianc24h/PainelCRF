(function () {
  "use strict";

  // ============================================================
  // CONFIGURAÇÃO
  // ============================================================

  var BACKEND_API = "http://localhost:3000";

  var INTERVALO_MS = 10 * 1000; // 10 segundos

  // ============================================================
  // FUNÇÕES AUXILIARES
  // ============================================================

  function byId(id) {
    return document.getElementById(id);
  }

  function setText(id, valor) {
    var elemento = byId(id);

    if (!elemento) {
      console.warn("Elemento não encontrado no HTML:", id);

      return;
    }

    elemento.textContent = valor === undefined || valor === null ? "0" : valor;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")

      .replace(/</g, "&lt;")

      .replace(/>/g, "&gt;")

      .replace(/"/g, "&quot;")

      .replace(/'/g, "&#039;");
  }

  // ============================================================
  // CONSULTAR BACKEND
  // ============================================================

  async function consultarPainel() {
    var url = BACKEND_API + "/api/painel";

    console.log(
      "Consultando backend:",

      url,
    );

    var response = await fetch(
      url,

      {
        method: "GET",

        headers: {
          Accept: "application/json",
        },

        cache: "no-store",
      },
    );

    if (!response.ok) {
      var texto = await response.text();

      throw new Error("Backend HTTP " + response.status + ": " + texto);
    }

    return await response.json();
  }

  // ============================================================
  // ATUALIZAR RESUMO GERAL DOS AGENTES
  // ============================================================
  //
  // IMPORTANTE:
  //
  // Estes números NÃO são calculados pelo frontend.
  //
  // Eles vêm do backend já calculados utilizando:
  //
  // agentes únicos + routingStatus
  //
  // Portanto:
  //
  // resumo.disponivel
  // = agentes únicos com status IDLE
  //
  // ============================================================

  function atualizarResumo(resumo) {
    /*
        ------------------------------------------------------------
        Caso o backend ainda não tenha enviado o resumo
        ------------------------------------------------------------
        */

    if (!resumo) {
      console.warn("Resumo dos agentes não encontrado na resposta.");

      setText("total_disponivel", 0);

      setText("total_atendimento", 0);

      setText("total_pausa", 0);

      return;
    }

    /*
        ------------------------------------------------------------
        DISPONÍVEIS
        ------------------------------------------------------------
        */

    setText(
      "total_disponivel",

      Number(resumo.disponivel || 0),
    );

    /*
        ------------------------------------------------------------
        EM ATENDIMENTO
        ------------------------------------------------------------
        */

    setText(
      "total_atendimento",

      Number(resumo.emAtendimento || 0),
    );

    /*
        ------------------------------------------------------------
        FORA DA FILA / PAUSA
        ------------------------------------------------------------
        */

    setText(
      "total_pausa",

      Number(resumo.emPausa || 0),
    );

    /*
        ------------------------------------------------------------
        LOG
        ------------------------------------------------------------
        */

    console.log("Resumo geral dos agentes:", {
      total: Number(resumo.total || 0),

      disponivel: Number(resumo.disponivel || 0),

      emAtendimento: Number(resumo.emAtendimento || 0),

      emPausa: Number(resumo.emPausa || 0),

      naoRespondendo: Number(resumo.naoRespondendo || 0),

      desconhecido: Number(resumo.desconhecido || 0),
    });
  }

  // ============================================================
  // ATUALIZAR TOTAIS DAS FILAS
  // ============================================================

  function atualizarTotais(filas) {
    var totalAguardando = 0;

    var totalInteragindo = 0;

    var totalAlertando = 0;

    var totalAtendimentos = 0;

    /*
        ------------------------------------------------------------
        Segurança
        ------------------------------------------------------------
        */

    if (!Array.isArray(filas)) {
      console.warn("Lista de filas inválida.");

      return;
    }

    /*
        ------------------------------------------------------------
        Percorre as filas
        ------------------------------------------------------------
        */

    filas.forEach(function (fila) {
      var voz = fila.voz || {};

      /*
                ----------------------------------------------------
                AGUARDANDO
                ----------------------------------------------------
                */

      totalAguardando += Number(voz.aguardando || 0);

      /*
                ----------------------------------------------------
                INTERAGINDO
                ----------------------------------------------------
                */

      totalInteragindo += Number(voz.interagindo || 0);

      /*
                ----------------------------------------------------
                ALERTANDO
                ----------------------------------------------------
                */

      totalAlertando += Number(voz.alertando || 0);

      /*
                ----------------------------------------------------
                ATENDIMENTOS
                ----------------------------------------------------
                */

      if (fila.atendimentos) {
        totalAtendimentos += Number(fila.atendimentos.total || 0);
      }
    });

    /*
        ------------------------------------------------------------
        Atualiza HTML
        ------------------------------------------------------------
        */

    setText(
      "total_fila",

      totalAguardando,
    );

    setText(
      "total_interagindo",

      totalInteragindo,
    );

    setText(
      "total_alertando",

      totalAlertando,
    );

    setText(
      "total_atendimentos",

      totalAtendimentos,
    );

    /*
        ------------------------------------------------------------
        Log
        ------------------------------------------------------------
        */

    console.log(
      "Totais das filas:",

      {
        aguardando: totalAguardando,

        interagindo: totalInteragindo,

        alertando: totalAlertando,

        atendimentos: totalAtendimentos,
      },
    );
  }

  // ============================================================
  // MONTAR TABELA DAS FILAS
  // ============================================================

  function montarTabela(filas) {
    var tbody = byId("genesys_filas");

    /*
        ------------------------------------------------------------
        Verifica se existe tabela
        ------------------------------------------------------------
        */

    if (!tbody) {
      console.warn("Elemento #genesys_filas não encontrado.");

      return;
    }

    /*
        ------------------------------------------------------------
        Limpa tabela anterior
        ------------------------------------------------------------
        */

    tbody.innerHTML = "";

    /*
        ------------------------------------------------------------
        Verifica filas
        ------------------------------------------------------------
        */

    if (!Array.isArray(filas)) {
      return;
    }

    /*
        ------------------------------------------------------------
        Cria cada linha
        ------------------------------------------------------------
        */

    filas.forEach(function (fila) {
      var tr = document.createElement("tr");

      tr.className = "border-light";

      /*
                ----------------------------------------------------
                Dados de voz
                ----------------------------------------------------
                */

      var voz = fila.voz || {
        aguardando: 0,

        interagindo: 0,

        alertando: 0,
      };

      /*
                ----------------------------------------------------
                Atendimentos
                ----------------------------------------------------
                */

      var atendimentos = fila.atendimentos || {
        total: 0,
      };

      /*
                ----------------------------------------------------
                HTML
                ----------------------------------------------------
                */

      tr.innerHTML =
        /*
                    ------------------------------------------------
                    NOME DA FILA
                    ------------------------------------------------
                    */

        '<td colspan="4" class="bg-preto text-white nome-fila">' +
        escapeHtml(fila.nome || "Fila") +
        "</td>" +
        /*
                    ------------------------------------------------
                    AGUARDANDO
                    ------------------------------------------------
                    */

        '<td class="numero-grande bg-preto text-light">' +
        Number(voz.aguardando || 0) +
        "</td>" +
        /*
                    ------------------------------------------------
                    INTERAGINDO
                    ------------------------------------------------
                    */

        '<td class="numero-grande bg-preto text-light">' +
        Number(voz.interagindo || 0) +
        "</td>" +
        /*
                    ------------------------------------------------
                    ALERTANDO
                    ------------------------------------------------
                    */

        '<td class="numero-grande bg-preto text-light">' +
        Number(voz.alertando || 0) +
        "</td>" +
        /*
                    ------------------------------------------------
                    ATENDIMENTOS
                    ------------------------------------------------
                    */

        '<td class="numero-grande bg-preto text-light">' +
        Number(atendimentos.total || 0) +
        "</td>";

      /*
                ----------------------------------------------------
                Adiciona linha
                ----------------------------------------------------
                */

      tbody.appendChild(tr);
    });
  }

  // ============================================================
  // ATUALIZAR PAINEL
  // ============================================================

  async function atualizarPainel() {
    try {
      console.log("========================================");

      console.log("Atualizando painel...");

      console.log("========================================");

      /*
            --------------------------------------------------------
            Consulta backend
            --------------------------------------------------------
            */

      var dados = await consultarPainel();

      /*
            --------------------------------------------------------
            Exibe resposta completa no console
            --------------------------------------------------------
            */

      console.log(
        "Dados recebidos:",

        dados,
      );

      /*
            --------------------------------------------------------
            Validação da resposta
            --------------------------------------------------------
            */

      if (
        !dados ||
        !dados.sucesso ||
        !dados.filas ||
        !Array.isArray(dados.filas)
      ) {
        throw new Error("Resposta do backend não possui o formato esperado.");
      }

      /*
            --------------------------------------------------------
            Lista de filas
            --------------------------------------------------------
            */

      var filas = dados.filas;

      /*
            --------------------------------------------------------
            RESUMO GERAL DOS AGENTES
            --------------------------------------------------------
            */

      atualizarResumo(dados.resumo);

      /*
            --------------------------------------------------------
            TOTAIS DAS FILAS
            --------------------------------------------------------
            */

      atualizarTotais(filas);

      /*
            --------------------------------------------------------
            LINHAS DAS FILAS
            --------------------------------------------------------
            */

      montarTabela(filas);

      /*
            --------------------------------------------------------
            Informação de atualização
            --------------------------------------------------------
            */

      console.log(
        "Painel atualizado:",

        dados.atualizadoEm,
      );
    } catch (erro) {
      console.error(
        "Erro ao atualizar painel:",

        erro,
      );
    }
  }

  // ============================================================
  // INICIAR
  // ============================================================

  function iniciar() {
    console.log("========================================");

    console.log("Painel Flamengo iniciado");

    console.log(
      "Backend:",

      BACKEND_API,
    );

    console.log(
      "Intervalo:",

      INTERVALO_MS + "ms",
    );

    console.log("========================================");

    /*
        ------------------------------------------------------------
        Primeira consulta
        ------------------------------------------------------------
        */

    atualizarPainel();

    /*
        ------------------------------------------------------------
        Atualização automática
        ------------------------------------------------------------
        */

    setInterval(
      atualizarPainel,

      INTERVALO_MS,
    );
  }

  // ============================================================
  // EXECUTAR
  // ============================================================

  iniciar();
})();
