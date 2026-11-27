import React, { useEffect, useRef, useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import DownloadIcon from "@mui/icons-material/Download";
import PhotoCameraIcon from "@mui/icons-material/PhotoCamera";
import FlipIcon from "@mui/icons-material/Flip";
import logo from "../../Assets/imgs/logo_pilulas.png";
import logoAgrogestor from "../../Assets/imgs/instituto-agrogestor.png";
import brasaoSP from "../../Assets/imgs/brasao-sao-paulo.png";
import baixarCarteirinha from "./baixarCarteirinha";
import codigoBarrasCarteirinha from "./codigoBarrasCarteirinha";
import { CURSO_CARTEIRINHA, NOME_INSTITUCIONAL } from "./dadosCarteirinha";
import "./carteirinha.css";

const API_CARTEIRINHA = "https://backend-pilulas-mentoria.herokuapp.com/carteirinha";

function requisitarCarteirinha(caminho, metodo, dados, signal) {
  return fetch(`${API_CARTEIRINHA}${caminho}`, {
    method: metodo,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dados),
    signal
  }).then((resposta) => {
    if (resposta.status === 401) throw new Error("Entre novamente para acessar sua carteirinha.");
    if (resposta.status === 422) throw new Error("Confira o CPF informado.");
    if (!resposta.ok) throw new Error("Não foi possível concluir a solicitação.");
    return resposta;
  });
}

async function prepararFoto(arquivo) {
  const imagem = await createImageBitmap(arquivo);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 500;
    const contexto = canvas.getContext("2d", { alpha: false });
    const escala = Math.max(canvas.width / imagem.width, canvas.height / imagem.height);
    const largura = imagem.width * escala;
    const altura = imagem.height * escala;
    contexto.drawImage(imagem, (canvas.width - largura) / 2, (canvas.height - altura) / 2, largura, altura);
    return canvas.toDataURL("image/jpeg", 0.84).split(",")[1];
  } finally {
    imagem.close();
  }
}

function formatarData(valor) {
  if (!valor) return "";
  const data = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor);
  return data ? `${data[3]}/${data[2]}/${data[1]}` : valor;
}

function formatarCPF(valor) {
  return valor.replace(/\D/g, "").slice(0, 11)
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3}\.\d{3})(\d)/, "$1.$2")
    .replace(/(\.\d{3}\.\d{3})(\d)/, "$1-$2");
}

function Campos({ campos }) {
  return (
    <dl className="carteirinha-campos">
      {campos.map(([rotulo, valor]) => (
        <div key={rotulo}>
          <dt>{rotulo}</dt>
          <dd>{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function Carteirinha({ onClose, credenciais }) {
  const { email, password } = credenciais;
  const [usuario, setUsuario] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erroDados, setErroDados] = useState("");
  const [cpfDigitado, setCpfDigitado] = useState("");
  const [salvandoCPF, setSalvandoCPF] = useState(false);
  const [erroCPF, setErroCPF] = useState("");
  const [salvandoFoto, setSalvandoFoto] = useState(false);
  const [erroFoto, setErroFoto] = useState("");
  const [mostrandoVerso, setMostrandoVerso] = useState(false);
  const [baixando, setBaixando] = useState(false);
  const [erro, setErro] = useState(false);
  const seletorFoto = useRef(null);

  useEffect(() => {
    const controle = new AbortController();
    requisitarCarteirinha("", "POST", { email, password }, controle.signal)
      .then((resposta) => resposta.json())
      .then(setUsuario)
      .catch((falha) => {
        if (!controle.signal.aborted) setErroDados(falha.message);
      })
      .finally(() => {
        if (!controle.signal.aborted) setCarregando(false);
      });
    return () => controle.abort();
  }, [email, password]);

  const nome = usuario?.nome?.trim();
  const foto = usuario?.foto ? `data:image/jpeg;base64,${usuario.foto}` : null;
  const precisaCPF = Boolean(nome && !usuario.cpf);
  const exibirCarteirinha = Boolean(nome && !precisaCPF && usuario.matricula);
  const codigoBarras = exibirCarteirinha ? codigoBarrasCarteirinha(usuario.matricula) : null;
  const dados = {
    nome,
    curso: CURSO_CARTEIRINHA,
    matricula: usuario?.matricula,
    cpf: usuario?.cpf && formatarCPF(usuario.cpf),
    nascimento: formatarData(usuario?.data_nascimento),
    validade: formatarData(usuario?.validade) || "Pendente",
    email: usuario?.email
  };
  const frente = [
    ["Nome", dados.nome],
    ["Curso", dados.curso],
    ["Matrícula", dados.matricula]
  ].filter(([, valor]) => valor);
  const verso = [
    ["Nome", dados.nome],
    ["CPF", dados.cpf],
    ["Matrícula", dados.matricula],
    ["Nascimento", dados.nascimento]
  ].filter(([, valor]) => valor);

  async function salvarCPF(evento) {
    evento.preventDefault();
    const cpf = cpfDigitado.replace(/\D/g, "");
    if (cpf.length !== 11) {
      setErroCPF("Informe os 11 dígitos do CPF.");
      return;
    }
    setErroCPF("");
    setSalvandoCPF(true);
    try {
      const resposta = await requisitarCarteirinha("/cpf", "PUT", { email, password, cpf });
      const dados = await resposta.json();
      setUsuario((atual) => ({ ...atual, cpf: dados.cpf, comprovante: dados.comprovante }));
      setCpfDigitado("");
    } catch (falha) {
      setErroCPF(falha.message);
    } finally {
      setSalvandoCPF(false);
    }
  }

  async function trocarFoto(evento) {
    const arquivo = evento.target.files[0];
    evento.target.value = "";
    if (!arquivo) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(arquivo.type) || arquivo.size > 12 * 1024 * 1024) {
      setErroFoto("Escolha uma imagem JPG, PNG ou WebP de até 12 MB.");
      return;
    }
    setErroFoto("");
    setSalvandoFoto(true);
    try {
      const fotoPreparada = await prepararFoto(arquivo);
      await requisitarCarteirinha("/foto", "PUT", { email, password, foto: fotoPreparada });
      setUsuario((atual) => ({ ...atual, foto: fotoPreparada }));
    } catch {
      setErroFoto("Não foi possível salvar a foto. Tente novamente.");
    } finally {
      setSalvandoFoto(false);
    }
  }

  function fechar() {
    if (!salvandoFoto && !salvandoCPF) onClose();
  }

  async function handleDownload() {
    setBaixando(true);
    setErro(false);
    try {
      await baixarCarteirinha({
        ...dados, nomeInstitucional: NOME_INSTITUCIONAL, logo, logoAgrogestor, brasaoSP, foto, codigoBarras,
        comprovante: usuario.comprovante
      });
    } catch {
      setErro(true);
    } finally {
      setBaixando(false);
    }
  }

  return (
    <Dialog open onClose={fechar} fullWidth maxWidth={false} aria-labelledby="carteirinha-titulo"
      PaperProps={{ className: `carteirinha-dialog${exibirCarteirinha ? " carteirinha-dialog-amplo" : ""}` }}>
      <DialogTitle component="div" className="carteirinha-cabecalho">
        <h2 id="carteirinha-titulo">Carteirinha do aluno</h2>
        {exibirCarteirinha && (
          <Button
            className="carteirinha-virar" variant="outlined" startIcon={<FlipIcon />}
            aria-controls="carteirinha-previa" onClick={() => setMostrandoVerso((atual) => !atual)}
          >
            {mostrandoVerso ? "Ver frente" : "Ver verso"}
          </Button>
        )}
      </DialogTitle>
      <DialogContent>
        {carregando && <p role="status">Carregando seus dados...</p>}
        {!carregando && !nome && (
          <p role="alert">{erroDados || "Não foi possível carregar os dados da carteirinha."}</p>
        )}
        {precisaCPF && (
          <form id="carteirinha-form-cpf" className="carteirinha-form-cpf" onSubmit={salvarCPF}>
            <p>Informe seu CPF para emitir a carteirinha.</p>
            <label htmlFor="carteirinha-cpf">CPF</label>
            <input
              id="carteirinha-cpf" type="text" inputMode="numeric" placeholder="000.000.000-00"
              value={cpfDigitado} disabled={salvandoCPF}
              onChange={(evento) => {
                setCpfDigitado(formatarCPF(evento.target.value));
                setErroCPF("");
              }}
              aria-invalid={Boolean(erroCPF)}
              aria-describedby={erroCPF ? "carteirinha-erro-cpf" : undefined}
            />
            {erroCPF && <p id="carteirinha-erro-cpf" role="alert">{erroCPF}</p>}
          </form>
        )}
        {exibirCarteirinha && (
          <div className="carteirinha-previa" id="carteirinha-previa">
            <div className="carteirinha-orientacao">
              <div className={`carteirinha-giro${mostrandoVerso ? " carteirinha-giro-verso" : ""}`}>
                <section className="carteirinha-face carteirinha-frente"
                  aria-label="Frente da carteirinha" aria-hidden={mostrandoVerso}>
                  <button
                    type="button"
                    aria-label="Trocar foto da carteirinha"
                    title="Trocar foto"
                    className={`carteirinha-avatar${foto ? " carteirinha-avatar-com-foto" : ""}`}
                    onClick={() => seletorFoto.current.click()}
                    disabled={salvandoFoto}
                    tabIndex={mostrandoVerso ? -1 : 0}
                  >
                    {foto && <img className="carteirinha-foto" src={foto} alt="" />}
                    {!mostrandoVerso && <PhotoCameraIcon className="carteirinha-icone-foto" />}
                  </button>
                  <input ref={seletorFoto} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={trocarFoto} />
                  <div className="carteirinha-informacoes">
                    <div className="carteirinha-identidade">
                      <div className="carteirinha-marcas">
                        <img className="carteirinha-logo" src={logo} alt="Pílulas de Mentoria" />
                        <img className="carteirinha-logo" src={logoAgrogestor} alt="Instituto Agrogestor" />
                      </div>
                      <p className="carteirinha-nome-institucional">{NOME_INSTITUCIONAL}</p>
                    </div>
                    <Campos campos={frente} />
                  </div>
                  <div className="carteirinha-rodape">
                    <strong>Identidade estudantil</strong>
                    <span className="carteirinha-validade">Validade<b>{dados.validade}</b></span>
                  </div>
                </section>
                <section className="carteirinha-face carteirinha-verso"
                  aria-label="Verso da carteirinha" aria-hidden={!mostrandoVerso}>
                  <div className="carteirinha-informacoes">
                    <strong>Dados do estudante</strong>
                    <Campos campos={verso} />
                  </div>
                  <div className="carteirinha-marca-verso">
                    <img className="carteirinha-logo" src={logoAgrogestor} alt="Instituto Agrogestor" />
                    {usuario.comprovante && (
                      <a className="carteirinha-qr" href={usuario.comprovante.url} target="_blank" rel="noreferrer">
                        <img src={usuario.comprovante.qr} alt="" />
                        <span>Ver comprovante</span>
                      </a>
                    )}
                  </div>
                  <div className="carteirinha-rodape carteirinha-contato">
                    <div className="carteirinha-codigo-contato">
                      <svg className="carteirinha-codigo-barras" role="img" aria-label="Código de barras da matrícula"
                        viewBox={`0 0 ${codigoBarras.largura} 42`} shapeRendering="crispEdges">
                        <rect width={codigoBarras.largura} height="42" fill="#fff" />
                        {codigoBarras.barras.map(({ x, largura }) => (
                          <rect key={x} x={x} y="4" width={largura} height="34" fill="#000" />
                        ))}
                      </svg>
                      <span>{dados.email}</span>
                    </div>
                    <div className="carteirinha-brasao">
                      <img src={brasaoSP} alt="Brasão do Estado de São Paulo" />
                      <small>Estado de São Paulo</small>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          </div>
        )}
        {salvandoFoto && <p role="status">Salvando foto...</p>}
        {erroFoto && <p role="alert">{erroFoto}</p>}
        {erro && <p role="alert">Não foi possível baixar o PDF. Tente novamente.</p>}
      </DialogContent>
      <DialogActions className="carteirinha-acoes">
        <Button onClick={fechar} disabled={salvandoFoto || salvandoCPF}>Fechar</Button>
        {precisaCPF ? (
          <Button variant="contained" type="submit" form="carteirinha-form-cpf" disabled={salvandoCPF}>
            {salvandoCPF ? "Salvando CPF..." : "Salvar CPF"}
          </Button>
        ) : (
          <Button variant="contained" startIcon={<DownloadIcon />} disabled={!exibirCarteirinha || baixando || salvandoFoto} onClick={handleDownload}>
            {baixando ? "Gerando PDF..." : "Baixar PDF"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
