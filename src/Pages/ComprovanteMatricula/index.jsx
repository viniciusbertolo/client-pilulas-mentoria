import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import agrogestor from "../../Assets/imgs/instituto-agrogestor.png";
import pilulas from "../../Assets/imgs/logo_pilulas.png";
import assinatura from "../../Assets/imgs/assinatura_branco.png";
import { CURSO_CARTEIRINHA, NOME_INSTITUCIONAL } from "../Dashboard/dadosCarteirinha";
import "./index.css";

const API = "https://backend-pilulas-mentoria.herokuapp.com/matricula/verificacao";

function formatarData(valor) {
  const data = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor);
  return data ? `${data[3]}/${data[2]}/${data[1]}` : valor || "Não registrada";
}

function lerSessao(sessao) {
  try {
    return JSON.parse(sessao);
  } catch {
    return null;
  }
}

export default function ComprovanteMatricula({ codigo, sessao }) {
  const [consulta, setConsulta] = useState(null);
  const resultado = consulta?.codigo === codigo ? consulta : null;
  const dados = resultado?.dados;

  useEffect(() => {
    const titulo = document.title;
    document.title = "Declaração de matrícula | Pílulas de Mentoria";
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex, nofollow";
    document.head.append(robots);
    return () => {
      document.title = titulo;
      robots.remove();
    };
  }, []);

  useEffect(() => {
    const controle = new AbortController();
    const url = `${API}/${codigo}`;

    async function consultar() {
      if (!/^[a-f0-9]{32}$/.test(codigo)) {
        setConsulta({ codigo, erro: "Código de matrícula inválido." });
        return;
      }
      try {
        const resposta = await fetch(url, { signal: controle.signal });
        if (resposta.status === 404) {
          setConsulta({ codigo, erro: "Comprovante indisponível para este código." });
          return;
        }
        if (!resposta.ok) throw new Error();
        const publico = await resposta.json();
        if (controle.signal.aborted) return;
        setConsulta({ codigo, dados: publico });
      } catch {
        if (!controle.signal.aborted) setConsulta({ codigo, erro: "Não foi possível consultar a matrícula. Tente novamente." });
        return;
      }

      const conta = lerSessao(sessao);
      if (!conta?.email || !conta.password) return;
      try {
        const resposta = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: conta.email, password: conta.password }),
          signal: controle.signal
        });
        if (!resposta.ok) return;
        const privado = await resposta.json();
        if (!controle.signal.aborted) setConsulta({ codigo, dados: privado });
      } catch {
        // A consulta pública permanece disponível se a sessão expirar.
      }
    }

    consultar();
    return () => controle.abort();
  }, [codigo, sessao]);

  const dataConsulta = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long",
    timeZone: "America/Sao_Paulo"
  }).format(new Date());

  return (
    <main className="comprovante-matricula">
      <article className="comprovante-folha" aria-labelledby="comprovante-titulo">
        <div className="comprovante-cabecalho">
          <div className="comprovante-marcas">
            <img src={agrogestor} alt="Instituto Agrogestor" />
            <img src={pilulas} alt="Pílulas de Mentoria" />
          </div>
          <p>Instituto Agrogestor<br />Pílulas de Mentoria</p>
        </div>
        <h1 id="comprovante-titulo">Declaração de matrícula</h1>
        {!resultado && <p role="status">Consultando matrícula...</p>}
        {resultado?.erro && <p role="alert">{resultado.erro}</p>}
        {dados && (
          <>
            <p className="comprovante-declaracao">
              Declaramos que <strong>{dados.nome}</strong>, matrícula <strong>{dados.matricula}</strong>,
              possui vínculo de matrícula registrado na {NOME_INSTITUCIONAL}.
            </p>
            <dl className="comprovante-dados">
              <div><dt>Curso informado na carteirinha</dt><dd>{CURSO_CARTEIRINHA}</dd></div>
              <div><dt>Matrícula</dt><dd>{dados.matricula}</dd></div>
              <div><dt>CPF</dt><dd>{dados.cpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4")}</dd></div>
              <div><dt>Validade da carteirinha</dt><dd>{formatarData(dados.validade)}</dd></div>
              {dados.email && (
                <>
                  <div><dt>Nascimento</dt><dd>{formatarData(dados.data_nascimento)}</dd></div>
                  <div><dt>E-mail</dt><dd>{dados.email}</dd></div>
                </>
              )}
            </dl>
            <p className="comprovante-data">Consulta realizada em {dataConsulta}.</p>
            <figure className="comprovante-assinatura">
              <img src={assinatura} alt="Assinatura de Alex Born" />
              <figcaption><strong>Alex Born</strong><br />Responsável pela declaração</figcaption>
            </figure>
            <footer className="comprovante-validacao">
              <strong>Código de validação</strong>
              <code>{codigo}</code>
              {!dados.email && (
                sessao
                  ? <p>Os dados completos são exibidos na conta do titular.</p>
                  : <Link to="/login" onClick={() => localStorage.setItem("redirectAfterLogin", `/#comprovante=${codigo}`)}>
                      Entrar para ver meus dados completos
                    </Link>
              )}
            </footer>
          </>
        )}
      </article>
    </main>
  );
}
