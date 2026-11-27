import React, { useEffect, useRef, useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import DownloadIcon from "@mui/icons-material/Download";
import PhotoCameraIcon from "@mui/icons-material/PhotoCamera";
import logo from "../../Assets/imgs/logo_pilulas.png";
import baixarCarteirinha from "./baixarCarteirinha";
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

export default function Carteirinha({ onClose, credenciais, cursos }) {
  const { email, password } = credenciais;
  const [usuario, setUsuario] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erroDados, setErroDados] = useState("");
  const [salvandoFoto, setSalvandoFoto] = useState(false);
  const [erroFoto, setErroFoto] = useState("");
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
  const temVariosCursos = cursos.length > 1;
  const curso = temVariosCursos ? `${cursos.length} vinculados` : cursos[0]?.nome;
  const frente = [
    ["Nome", nome],
    [temVariosCursos ? "Cursos" : "Curso", curso],
    ["Matrícula", usuario?.matricula]
  ].filter(([, valor]) => valor);
  const verso = [
    ["Nome", nome],
    ["CPF", usuario?.cpf],
    ["Matrícula", usuario?.matricula],
    ["Nascimento", formatarData(usuario?.data_nascimento)]
  ].filter(([, valor]) => valor);
  const validade = formatarData(usuario?.validade);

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
    if (!salvandoFoto) onClose();
  }

  async function handleDownload() {
    setBaixando(true);
    setErro(false);
    try {
      await baixarCarteirinha({ frente, verso, validade, email: usuario.email, logo, foto });
    } catch {
      setErro(true);
    } finally {
      setBaixando(false);
    }
  }

  return (
    <Dialog open onClose={fechar} fullWidth maxWidth="sm" aria-labelledby="carteirinha-titulo"
      PaperProps={{ className: "carteirinha-dialog" }}>
      <DialogTitle id="carteirinha-titulo">Carteirinha do aluno</DialogTitle>
      <DialogContent>
        {carregando && <p role="status">Carregando seus dados...</p>}
        {!carregando && !nome && (
          <p role="alert">{erroDados || "Não foi possível carregar os dados da carteirinha."}</p>
        )}
        {nome && (
          <div className="carteirinha-faces">
            <section aria-labelledby="carteirinha-frente">
              <h3 id="carteirinha-frente">Frente</h3>
              <div className="carteirinha-face carteirinha-frente">
                <button
                  type="button"
                  aria-label="Trocar foto da carteirinha"
                  title="Trocar foto"
                  className={`carteirinha-avatar${foto ? " carteirinha-avatar-com-foto" : ""}`}
                  onClick={() => seletorFoto.current.click()}
                  disabled={salvandoFoto}
                >
                  {foto && <img className="carteirinha-foto" src={foto} alt="" />}
                  <PhotoCameraIcon className="carteirinha-icone-foto" />
                </button>
                <input ref={seletorFoto} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={trocarFoto} />
                <div className="carteirinha-informacoes">
                  <img className="carteirinha-logo" src={logo} alt="Pílulas de Mentoria" />
                  <Campos campos={frente} />
                </div>
                <div className="carteirinha-rodape">
                  <strong>Identidade estudantil</strong>
                  {validade && <span className="carteirinha-validade">Validade<br /><b>{validade}</b></span>}
                </div>
              </div>
            </section>
            <section aria-labelledby="carteirinha-verso">
              <h3 id="carteirinha-verso">Verso</h3>
              <div className="carteirinha-face carteirinha-verso">
                <div className="carteirinha-informacoes">
                  <strong>Dados do estudante</strong>
                  <Campos campos={verso} />
                </div>
                <div className="carteirinha-marca-verso">
                  <img className="carteirinha-logo" src={logo} alt="" />
                </div>
                <div className="carteirinha-rodape carteirinha-contato">{usuario.email}</div>
              </div>
            </section>
          </div>
        )}
        {salvandoFoto && <p role="status">Salvando foto...</p>}
        {erroFoto && <p role="alert">{erroFoto}</p>}
        {erro && <p role="alert">Não foi possível baixar o PDF. Tente novamente.</p>}
      </DialogContent>
      <DialogActions className="carteirinha-acoes">
        <Button onClick={fechar} disabled={salvandoFoto}>Fechar</Button>
        <Button variant="contained" startIcon={<DownloadIcon />} disabled={!nome || baixando || salvandoFoto} onClick={handleDownload}>
          {baixando ? "Gerando PDF..." : "Baixar PDF"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
